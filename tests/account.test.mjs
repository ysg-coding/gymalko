import test from 'node:test';
import assert from 'node:assert/strict';
import { isMobileNumber, isAccountIdentifier, loginPage, registerPage } from '../dist/account.js';
import { contactPage } from '../dist/pages.js';

test('mobile numbers accept international and formatted national numbers', () => {
  for (const value of ['+1 (512) 555-0186', '5125550186', '+86 138 0013 8000']) assert.equal(isMobileNumber(value), true);
  for (const value of ['', '123', 'call me 5125550186', '12+34567890', '+1234567890123456']) assert.equal(isMobileNumber(value), false);
});

test('login accepts an email or a phone number, rejecting malformed identifiers', () => {
  for (const value of ['alex@email.com', ' alex@email.com ', '+1 512 555 0186']) assert.equal(isAccountIdentifier(value), true);
  for (const value of ['alex', 'alex@', 'alex @email.com', '123']) assert.equal(isAccountIdentifier(value), false);
});

test('account forms use customer-facing copy throughout', () => {
  const login = loginPage();
  const registration = registerPage();
  assert.match(login, /Log in to view your orders, manage your details and check out faster/);
  assert.match(registration, /Create an account to track orders, save your details and enjoy a faster checkout/);
  assert.doesNotMatch(`${login}\n${registration}`, /sample|example|illustrative|preview|not sent|not created|not verified/i);
});

test('contact offers a direct email address and explains who sends the prepared inquiry', () => {
  const contact = contactPage().split('<form')[0];
  assert.match(contact, /href="mailto:info@gymalko\.com"/);
  assert.match(contact, /open it in your email app to review and send/);
});
