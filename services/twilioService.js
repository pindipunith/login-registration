const twilio = require('twilio');

class TwilioService {
  constructor() {
    this.client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
    this.phoneNumber = process.env.TWILIO_PHONE_NUMBER;
  }

  async sendOTP(phoneNumber, otp) {
    try {
      const message = await this.client.messages.create({
        body: `Your Punith OTP verification code is: ${otp}. This code will expire in 5 minutes.`,
        from: this.phoneNumber,
        to: phoneNumber
      });

      console.log(`✅ OTP sent to ${phoneNumber}, SID: ${message.sid}`);
      return {
        success: true,
        messageId: message.sid,
        message: 'OTP sent successfully'
      };
    } catch (error) {
      console.error('❌ Twilio error:', error);
      
      // Handle specific Twilio errors
      if (error.code === 21211) {
        return {
          success: false,
          message: 'Invalid phone number format'
        };
      } else if (error.code === 21614) {
        return {
          success: false,
          message: 'Phone number is not a valid mobile number'
        };
      } else if (error.code === 21408) {
        return {
          success: false,
          message: 'Permission to send SMS to this number has not been granted'
        };
      } else {
        return {
          success: false,
          message: 'Failed to send OTP. Please try again later.'
        };
      }
    }
  }

  // Validate phone number format
  validatePhoneNumber(phoneNumber) {
    // Remove all non-digit characters except +
    const cleaned = phoneNumber.replace(/[^\d+]/g, '');
    
    // Check if it starts with + and has 10-15 digits
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    
    if (!phoneRegex.test(cleaned)) {
      return {
        isValid: false,
        message: 'Please enter a valid phone number with country code (e.g., +1234567890)'
      };
    }

    return {
      isValid: true,
      cleaned: cleaned
    };
  }
}

module.exports = new TwilioService();
