#!/usr/bin/env node

const twilio = require('twilio');

// Load environment variables
require('dotenv').config();

console.log('🧪 Testing SMS with your Twilio number...\n');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function testSMS() {
  try {
    console.log('📱 Twilio Configuration:');
    console.log('Account SID:', process.env.TWILIO_ACCOUNT_SID);
    console.log('Phone Number:', process.env.TWILIO_PHONE_NUMBER);
    console.log('');

    // Test phone number validation
    const testNumbers = [
      '+919390631438',  // Your number
      '+15551234567',   // US test number
      '+1234567890'     // Another US number
    ];

    console.log('📱 Testing phone number validation:');
    testNumbers.forEach(phone => {
      const cleaned = phone.replace(/[^\d+]/g, '');
      const phoneRegex = /^\+[1-9]\d{1,14}$/;
      const isValid = phoneRegex.test(cleaned);
      console.log(`${phone} -> ${isValid ? '✅ Valid' : '❌ Invalid'}`);
    });

    console.log('\n🔧 Testing SMS send to your number...');
    
    // Try to send SMS to your number
    const message = await client.messages.create({
      body: 'Test OTP: 123456 - Your Punith OTP Auth is working!',
      from: process.env.TWILIO_PHONE_NUMBER,
      to: '+919390631438'
    });
    
    console.log('✅ SMS sent successfully!');
    console.log('Message SID:', message.sid);
    console.log('Status:', message.status);
    console.log('📱 Check your phone +919390631438 for the message!');
    
  } catch (error) {
    console.log('❌ SMS failed:', error.message);
    console.log('Error code:', error.code);
    console.log('More info:', error.moreInfo);
    
    if (error.code === 21211) {
      console.log('💡 Invalid phone number format');
    } else if (error.code === 21408) {
      console.log('💡 SMS not enabled for this region');
    } else if (error.code === 21614) {
      console.log('💡 Not a valid mobile number');
    } else if (error.code === 21266) {
      console.log('💡 Cannot send to same number');
    }
  }
}

testSMS();
