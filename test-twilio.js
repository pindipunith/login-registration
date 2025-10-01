#!/usr/bin/env node

const twilio = require('twilio');

// Load environment variables
require('dotenv').config();

console.log('🧪 Testing Twilio Configuration...\n');

console.log('Account SID:', process.env.TWILIO_ACCOUNT_SID);
console.log('Auth Token:', process.env.TWILIO_AUTH_TOKEN ? '***' + process.env.TWILIO_AUTH_TOKEN.slice(-4) : 'Not set');
console.log('Phone Number:', process.env.TWILIO_PHONE_NUMBER);
console.log('');

// Test Twilio client initialization
try {
  const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  console.log('✅ Twilio client initialized successfully');
  
  // Test phone number validation
  const testNumbers = [
    '+919876543210',
    '+15551234567', 
    '+1234567890',
    '+918309815563'
  ];
  
  console.log('\n📱 Testing phone number validation:');
  testNumbers.forEach(phone => {
    const cleaned = phone.replace(/[^\d+]/g, '');
    const phoneRegex = /^\+[1-9]\d{1,14}$/;
    const isValid = phoneRegex.test(cleaned);
    console.log(`${phone} -> ${isValid ? '✅ Valid' : '❌ Invalid'}`);
  });
  
  console.log('\n🔧 Testing SMS send (this will fail if number is not verified):');
  
  // Try to send a test SMS
  client.messages.create({
    body: 'Test OTP: 123456',
    from: process.env.TWILIO_PHONE_NUMBER,
    to: '+919876543210'  // Use a different number than your Twilio number
  })
  .then(message => {
    console.log('✅ SMS sent successfully! SID:', message.sid);
  })
  .catch(error => {
    console.log('❌ SMS failed:', error.message);
    console.log('Error code:', error.code);
    console.log('More info:', error.moreInfo);
  });
  
} catch (error) {
  console.log('❌ Twilio client initialization failed:', error.message);
}
