#!/usr/bin/env node

const twilio = require('twilio');

// Load environment variables
require('dotenv').config();

console.log('🧪 Testing Direct SMS...\n');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function sendDirectSMS() {
  try {
    console.log('📱 Sending SMS to your number...');
    
    const message = await client.messages.create({
      body: '🎉 SUCCESS! Your Punith OTP Auth is working! OTP: 123456',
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
    
    if (error.code === 21608) {
      console.log('\n🚨 SOLUTION: Verify your phone number first!');
      console.log('1. Go to: https://console.twilio.com/us1/develop/phone-numbers/manage/verified');
      console.log('2. Add +919390631438');
      console.log('3. Complete verification');
      console.log('4. Try again!');
    }
  }
}

sendDirectSMS();



