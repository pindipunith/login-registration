#!/usr/bin/env node

// Debug script to check environment variables
require('dotenv').config();

console.log('🔍 Environment Variables Debug\n');

const requiredVars = [
  'TWILIO_ACCOUNT_SID',
  'TWILIO_AUTH_TOKEN', 
  'TWILIO_PHONE_NUMBER',
  'MONGODB_URI',
  'JWT_SECRET',
  'NODE_ENV'
];

console.log('📋 Checking required environment variables:');
console.log('=====================================');

let allPresent = true;

requiredVars.forEach(varName => {
  const value = process.env[varName];
  const isPresent = !!value;
  const displayValue = varName.includes('TOKEN') || varName.includes('SECRET') 
    ? (value ? `${value.substring(0, 8)}...` : 'NOT SET')
    : (value || 'NOT SET');
  
  console.log(`${isPresent ? '✅' : '❌'} ${varName}: ${displayValue}`);
  
  if (!isPresent) {
    allPresent = false;
  }
});

console.log('\n🔧 Environment Details:');
console.log('======================');
console.log('NODE_ENV:', process.env.NODE_ENV || 'undefined');
console.log('VERCEL:', process.env.VERCEL || 'undefined');
console.log('Platform:', process.platform);
console.log('Node Version:', process.version);

if (process.env.TWILIO_ACCOUNT_SID) {
  console.log('\n📱 Twilio Configuration Check:');
  console.log('==============================');
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const phoneNumber = process.env.TWILIO_PHONE_NUMBER;
  
  console.log('Account SID format:', accountSid.startsWith('AC') ? '✅ Correct' : '❌ Should start with AC');
  console.log('Phone number format:', phoneNumber && phoneNumber.startsWith('+') ? '✅ Has + prefix' : '❌ Missing + prefix');
}

console.log('\n📊 Summary:');
console.log('===========');
if (allPresent) {
  console.log('✅ All required environment variables are present');
} else {
  console.log('❌ Some environment variables are missing');
  console.log('💡 Make sure to set them in your Vercel dashboard:');
  console.log('   Settings → Environment Variables');
}
