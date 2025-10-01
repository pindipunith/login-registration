#!/usr/bin/env node

const twilio = require('twilio');

// Load environment variables
require('dotenv').config();

console.log('🔧 Fixing Twilio SMS Configuration...\n');

const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);

async function checkAndFixTwilio() {
  try {
    console.log('📱 Checking your Twilio phone numbers...\n');
    
    // Get all phone numbers
    const phoneNumbers = await client.incomingPhoneNumbers.list();
    
    if (phoneNumbers.length === 0) {
      console.log('❌ No phone numbers found in your Twilio account!');
      console.log('\n🚀 Solution: Buy a phone number with SMS capability');
      console.log('1. Go to: https://console.twilio.com/us1/develop/phone-numbers/manage/incoming');
      console.log('2. Click "Buy a number"');
      console.log('3. Choose a number with SMS capability');
      console.log('4. Complete the purchase');
      return;
    }
    
    console.log('✅ Found phone numbers in your account:');
    phoneNumbers.forEach((number, index) => {
      console.log(`${index + 1}. ${number.phoneNumber} - ${number.capabilities.sms ? '✅ SMS Enabled' : '❌ SMS Disabled'}`);
    });
    
    // Find a number with SMS capability
    const smsNumber = phoneNumbers.find(num => num.capabilities.sms);
    
    if (!smsNumber) {
      console.log('\n❌ No phone numbers with SMS capability found!');
      console.log('🚀 Solution: Enable SMS on your existing number or buy a new one');
      return;
    }
    
    console.log(`\n✅ Found working SMS number: ${smsNumber.phoneNumber}`);
    
    // Update .env file
    const fs = require('fs');
    const path = require('path');
    
    const envPath = path.join(__dirname, 'server', '.env');
    let envContent = fs.readFileSync(envPath, 'utf8');
    
    // Update the phone number
    envContent = envContent.replace(
      /TWILIO_PHONE_NUMBER=.*/,
      `TWILIO_PHONE_NUMBER=${smsNumber.phoneNumber}`
    );
    
    fs.writeFileSync(envPath, envContent);
    
    console.log(`\n✅ Updated .env file with working number: ${smsNumber.phoneNumber}`);
    console.log('\n🧪 Testing SMS send...');
    
    // Test sending SMS to a different number
    const testNumber = '+919390631438'; // Your number from the browser
    
    try {
      const message = await client.messages.create({
        body: `Test OTP: 123456 - Your Punith OTP Auth is working!`,
        from: smsNumber.phoneNumber,
        to: testNumber
      });
      
      console.log(`✅ SMS sent successfully! SID: ${message.sid}`);
      console.log(`📱 Check your phone ${testNumber} for the test message!`);
      
    } catch (error) {
      if (error.code === 21211) {
        console.log('❌ Invalid phone number format');
      } else if (error.code === 21408) {
        console.log('❌ SMS not enabled for this region');
        console.log('💡 Try with a US number: +1234567890');
      } else if (error.code === 21614) {
        console.log('❌ Not a valid mobile number');
      } else {
        console.log(`❌ SMS failed: ${error.message}`);
      }
    }
    
  } catch (error) {
    console.log('❌ Error checking Twilio account:', error.message);
  }
}

checkAndFixTwilio();
