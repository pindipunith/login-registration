#!/usr/bin/env node

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: ['http://localhost:3000'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// In-memory storage for demo
const users = new Map();
const otps = new Map();

// Generate JWT token (simplified for demo)
const generateToken = (userId) => {
  return 'demo-token-' + userId + '-' + Date.now();
};

// Generate OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Punith OTP Auth Server is running (DEMO MODE)',
    timestamp: new Date().toISOString()
  });
});

// Send OTP
app.post('/api/auth/send-otp', (req, res) => {
  const { phoneNumber } = req.body;
  
  if (!phoneNumber) {
    return res.status(400).json({
      message: 'Phone number is required'
    });
  }

  // Generate OTP
  const otp = generateOTP();
  otps.set(phoneNumber, {
    otp,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
    attempts: 0
  });

  console.log(`🔧 DEMO MODE: OTP for ${phoneNumber} is: ${otp}`);
  
  res.json({
    message: 'OTP sent successfully (Demo Mode)',
    phoneNumber: phoneNumber
  });
});

// Verify OTP
app.post('/api/auth/verify-otp', (req, res) => {
  const { phoneNumber, otp } = req.body;
  
  if (!phoneNumber || !otp) {
    return res.status(400).json({
      message: 'Phone number and OTP are required'
    });
  }

  const otpData = otps.get(phoneNumber);
  
  if (!otpData || otpData.otp !== otp || new Date() > otpData.expiresAt) {
    return res.status(400).json({
      message: 'Invalid or expired OTP'
    });
  }

  // Remove OTP after successful verification
  otps.delete(phoneNumber);

  // Check if user exists
  const existingUser = users.get(phoneNumber);
  
  if (existingUser) {
    // User exists - login
    const token = generateToken(phoneNumber);
    res.json({
      message: 'Login successful',
      token,
      user: existingUser,
      isNewUser: false
    });
  } else {
    // User doesn't exist - need registration
    res.json({
      message: 'OTP verified. Please complete registration.',
      phoneNumber: phoneNumber,
      isNewUser: true
    });
  }
});

// Register new user
app.post('/api/auth/register', (req, res) => {
  const { phoneNumber, name, email } = req.body;
  
  if (!phoneNumber || !name || !email) {
    return res.status(400).json({
      message: 'Phone number, name, and email are required'
    });
  }

  // Check if user already exists
  if (users.has(phoneNumber)) {
    return res.status(400).json({
      message: 'User already exists with this phone number'
    });
  }

  // Create new user
  const user = {
    id: phoneNumber,
    phoneNumber,
    name,
    email,
    isVerified: true,
    lastLogin: new Date(),
    createdAt: new Date()
  };

  users.set(phoneNumber, user);
  const token = generateToken(phoneNumber);

  res.status(201).json({
    message: 'Registration successful',
    token,
    user: user
  });
});

// Get current user profile
app.get('/api/auth/profile', (req, res) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token || !token.startsWith('demo-token-')) {
    return res.status(401).json({
      message: 'Access denied. No valid token provided.'
    });
  }

  // Extract phone number from demo token
  const phoneNumber = token.split('-')[2];
  const user = users.get(phoneNumber);
  
  if (!user) {
    return res.status(401).json({
      message: 'User not found.'
    });
  }

  res.json({
    user: user
  });
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  res.json({
    message: 'Logout successful'
  });
});

// Update user profile
app.put('/api/user/profile', (req, res) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  
  if (!token || !token.startsWith('demo-token-')) {
    return res.status(401).json({
      message: 'Access denied. No valid token provided.'
    });
  }

  const phoneNumber = token.split('-')[2];
  const user = users.get(phoneNumber);
  
  if (!user) {
    return res.status(401).json({
      message: 'User not found.'
    });
  }

  const { name, email } = req.body;
  
  if (name) user.name = name;
  if (email) user.email = email;
  
  users.set(phoneNumber, user);

  res.json({
    message: 'Profile updated successfully',
    user: user
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`🚀 Demo server running on port ${PORT}`);
  console.log(`📱 Environment: DEMO MODE (No MongoDB required)`);
  console.log(`🌐 Frontend: http://localhost:3000`);
  console.log(`🔧 Backend: http://localhost:${PORT}`);
});
