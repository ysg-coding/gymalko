import test from 'node:test';
import assert from 'node:assert/strict';
import { isMobileNumber, isAccountIdentifier, loginPage, registerPage } from '../dist/account.js';
import { contactPage } from '../dist/pages.js';

test('mobile numbers accept international and formatted national numbers', () => {
  for (const value of ['+1 (512) 555-0186', '5125550186', '+86 138 0013 8000']) assert.equal(isMobileNumber(value), true);
  for (const value of ['', '123', 'call me 5125550186', '12+34567890', '+1234567890123456']) assert.equal(isMobileNumber(value), false);
});

test('login accepts an email or a phone number, rejecting malformed identifiers', () => {
  for (const value of ['alex@example.com', ' alex@example.com ', '+1 512 555 0186']) assert.equal(isAccountIdentifier(value), true);
  for (const value of ['alex', 'alex@', 'alex @example.com', '123']) assert.equal(isAccountIdentifier(value), false);
});

test('account forms disclose simulated access and verification before requesting credentials', () => {
  const login = loginPage().split('<form')[0];
  const registration = registerPage().split('<form')[0];
  assert.match(login, /Account sign-in is in preview/);
  assert.match(registration, /Verification emails are not sent and accounts are not created/);
});

test('contact offers a direct email address and explains who sends the prepared inquiry', () => {
  const contact = contactPage().split('<form')[0];
  assert.match(contact, /href="mailto:info@gymalko\.com"/);
  assert.match(contact, /open it in your email app to review and send/);
});
