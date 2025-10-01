const express = require('express');
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const OTP = require('../models/OTP');
const twilioService = require('../services/twilioService');
const auth = require('../middleware/auth');

const router = express.Router();

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId }, 
    process.env.JWT_SECRET, 
    { expiresIn: '7d' }
  );
};

// Test endpoint to check environment variables
router.get('/test-env', (req, res) => {
  res.json({
    hasTwilioSid: !!process.env.TWILIO_ACCOUNT_SID,
    hasTwilioToken: !!process.env.TWILIO_AUTH_TOKEN,
    hasTwilioPhone: !!process.env.TWILIO_PHONE_NUMBER,
    hasMongoUri: !!process.env.MONGODB_URI,
    hasJwtSecret: !!process.env.JWT_SECRET,
    nodeEnv: process.env.NODE_ENV,
    vercel: process.env.VERCEL,
    twilioSidFormat: process.env.TWILIO_ACCOUNT_SID?.startsWith('AC') ? 'correct' : 'incorrect',
    phoneFormat: process.env.TWILIO_PHONE_NUMBER?.startsWith('+') ? 'correct' : 'incorrect'
  });
});

// Send OTP
router.post('/send-otp', [
  body('phoneNumber')
    .notEmpty()
    .withMessage('Phone number is required')
    .custom((value) => {
      const validation = twilioService.validatePhoneNumber(value);
      if (!validation.isValid) {
        throw new Error(validation.message);
      }
      return true;
    })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phoneNumber } = req.body;
    const validation = twilioService.validatePhoneNumber(phoneNumber);
    const cleanedPhoneNumber = validation.cleaned;

    // Clean up expired OTPs
    await OTP.cleanupExpired();

    // Check if there's a recent OTP request (rate limiting)
    const recentOTP = await OTP.findOne({
      phoneNumber: cleanedPhoneNumber,
      createdAt: { $gte: new Date(Date.now() - 60000) }, // 1 minute ago
      isUsed: false
    });

    if (recentOTP) {
      return res.status(429).json({
        message: 'Please wait before requesting another OTP'
      });
    }

    // Generate new OTP
    const otpCode = OTP.generateOTP();

    // Save OTP to database
    const otpRecord = new OTP({
      phoneNumber: cleanedPhoneNumber,
      otp: otpCode
    });

    await otpRecord.save();

    // Send OTP via Twilio
    const result = await twilioService.sendOTP(cleanedPhoneNumber, otpCode);

    if (!result.success) {
      // Remove the OTP record if sending failed
      await OTP.findByIdAndDelete(otpRecord._id);
      return res.status(400).json({
        message: result.message
      });
    }

    res.json({
      message: 'OTP sent successfully',
      phoneNumber: cleanedPhoneNumber
    });

  } catch (error) {
    console.error('Send OTP error:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      stack: error.stack
    });
    
    // Return more detailed error for debugging
    const errorResponse = {
      message: 'Failed to send OTP. Please try again.',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      code: error.code || 'UNKNOWN_ERROR'
    };
    
    res.status(500).json(errorResponse);
  }
});

// Verify OTP
router.post('/verify-otp', [
  body('phoneNumber')
    .notEmpty()
    .withMessage('Phone number is required'),
  body('otp')
    .isLength({ min: 6, max: 6 })
    .withMessage('OTP must be 6 digits')
    .isNumeric()
    .withMessage('OTP must contain only numbers')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phoneNumber, otp } = req.body;
    const validation = twilioService.validatePhoneNumber(phoneNumber);
    const cleanedPhoneNumber = validation.cleaned;

    // Find valid OTP
    const otpRecord = await OTP.findOne({
      phoneNumber: cleanedPhoneNumber,
      otp: otp,
      isUsed: false,
      expiresAt: { $gt: new Date() }
    });

    if (!otpRecord) {
      // Increment attempts for this phone number
      await OTP.updateMany(
        { phoneNumber: cleanedPhoneNumber, isUsed: false },
        { $inc: { attempts: 1 } }
      );

      return res.status(400).json({
        message: 'Invalid or expired OTP'
      });
    }

    // Check attempt limit
    if (otpRecord.attempts >= 3) {
      return res.status(400).json({
        message: 'Too many failed attempts. Please request a new OTP.'
      });
    }

    // Mark OTP as used
    otpRecord.isUsed = true;
    await otpRecord.save();

    // Check if user exists
    const existingUser = await User.findOne({ phoneNumber: cleanedPhoneNumber });

    if (existingUser) {
      // User exists - login
      existingUser.lastLogin = new Date();
      await existingUser.save();

      const token = generateToken(existingUser._id);

      res.json({
        message: 'Login successful',
        token,
        user: {
          id: existingUser._id,
          phoneNumber: existingUser.phoneNumber,
          name: existingUser.name,
          email: existingUser.email,
          isVerified: existingUser.isVerified
        },
        isNewUser: false
      });
    } else {
      // User doesn't exist - need registration
      res.json({
        message: 'OTP verified. Please complete registration.',
        phoneNumber: cleanedPhoneNumber,
        isNewUser: true
      });
    }

  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      message: 'Failed to verify OTP. Please try again.'
    });
  }
});

// Register new user
router.post('/register', [
  body('phoneNumber')
    .notEmpty()
    .withMessage('Phone number is required'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phoneNumber, name, email } = req.body;
    const validation = twilioService.validatePhoneNumber(phoneNumber);
    const cleanedPhoneNumber = validation.cleaned;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { phoneNumber: cleanedPhoneNumber },
        { email: email.toLowerCase() }
      ]
    });

    if (existingUser) {
      return res.status(400).json({
        message: 'User already exists with this phone number or email'
      });
    }

    // Create new user
    const user = new User({
      phoneNumber: cleanedPhoneNumber,
      name: name.trim(),
      email: email.toLowerCase(),
      isVerified: true
    });

    await user.save();

    const token = generateToken(user._id);

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        phoneNumber: user.phoneNumber,
        name: user.name,
        email: user.email,
        isVerified: user.isVerified
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        message: 'User already exists with this phone number or email'
      });
    }

    res.status(500).json({
      message: 'Failed to register user. Please try again.'
    });
  }
});

// Get current user profile
router.get('/profile', auth, async (req, res) => {
  try {
    res.json({
      user: {
        id: req.user._id,
        phoneNumber: req.user.phoneNumber,
        name: req.user.name,
        email: req.user.email,
        isVerified: req.user.isVerified,
        lastLogin: req.user.lastLogin,
        createdAt: req.user.createdAt
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      message: 'Failed to fetch profile'
    });
  }
});

// Logout (client-side token removal)
router.post('/logout', auth, async (req, res) => {
  try {
    res.json({
      message: 'Logout successful'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      message: 'Failed to logout'
    });
  }
});

// Debug endpoint for production troubleshooting
router.get('/debug', async (req, res) => {
  try {
    const envCheck = {
      hasTwilioSid: !!process.env.TWILIO_ACCOUNT_SID,
      hasTwilioToken: !!process.env.TWILIO_AUTH_TOKEN,
      hasTwilioPhone: !!process.env.TWILIO_PHONE_NUMBER,
      hasMongoUri: !!process.env.MONGODB_URI,
      hasJwtSecret: !!process.env.JWT_SECRET,
      nodeEnv: process.env.NODE_ENV,
      vercel: process.env.VERCEL,
      twilioSidFormat: process.env.TWILIO_ACCOUNT_SID?.startsWith('AC') ? 'correct' : 'incorrect',
      phoneFormat: process.env.TWILIO_PHONE_NUMBER?.startsWith('+') ? 'correct' : 'incorrect'
    };

    res.json({
      message: 'Debug information',
      environment: envCheck,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      message: 'Debug failed',
      error: error.message
    });
  }
});

module.exports = router;
