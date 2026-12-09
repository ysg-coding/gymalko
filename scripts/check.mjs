import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { products, defaultVariant } from '../dist/data.js';
import {
  homePage, shopPage, productPage, aboutPage, contactPage, cartPage,
  checkoutPage, confirmationPage, notFoundPage
} from '../dist/pages.js';
import { addItem, createOrder } from '../dist/store.js';
import { orders, reportingPeriod, orderMetrics } from '../dist/admin-data.js';
import { loginPage, registerPage } from '../dist/account.js';
import { renderAdminProducts } from '../dist/admin-products.js';
import { renderAdminSection } from '../dist/admin-sections.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const files = await readdir(dist);
for (const name of files.filter(file => file.endsWith('.js'))) {
  execFileSync(process.execPath, ['--check', resolve(dist, name)]);
}
execFileSync(process.execPath, ['--check', resolve(root, 'server.mjs')]);

const first = products[0];
const cart = addItem([], first.id, defaultVariant(first), 1);
const receipt = createOrder(cart);
const pages = [
  homePage(), shopPage(), ...products.map(productPage), aboutPage(), contactPage(),
  cartPage([]), cartPage(cart), checkoutPage([]), checkoutPage(cart),
  confirmationPage(null), confirmationPage(receipt), loginPage(), registerPage(), notFoundPage()
];
for (const page of pages) assert.match(page, /<h1\b/, 'Missing page heading');
assert.match(receipt.id, /^GA-[A-Z0-9]+-[A-Z0-9]{4}$/);
assert.ok(confirmationPage(receipt).includes(receipt.id));

const entry = await readFile(resolve(dist, 'index.html'), 'utf8');
const admin = await readFile(resolve(dist, 'admin.html'), 'utf8');
for (const document of [entry, admin]) assert.match(document, /<title>[^<]*GYMALKO[^<]*<\/title>/);
const sidebar = admin.match(/<nav aria-label="Administration">([\s\S]*?)<\/nav>/)?.[1] ?? '';
const menu = [...sidebar.matchAll(/<a\b([^>]*)>[\s\S]*?<\/svg>([^<]+)/g)];
assert.deepEqual(menu.map(([, , label]) => label), [
  'Overview', 'Orders', 'Products', 'Customers', 'Marketing', 'Discounts', 'Analytics', 'Blog', 'Finances'
]);
for (const [, attributes] of menu) {
  const target = attributes.match(/href="([^"]+)"/)?.[1];
  assert.ok(target?.startsWith('#') && !attributes.includes('aria-disabled'), 'Every sidebar entry must be an enabled destination');
  const section = target.slice(1);
  if (admin.includes(`id="${section}"`)) continue;
  const params = new URLSearchParams();
  const panel = section === 'products' ? renderAdminProducts(params) : renderAdminSection(section, params);
  assert.match(panel, /<h1\b/, `Missing admin section: ${section}`);
}
const contact = contactPage();
assert.match(contact, /href="mailto:info@gymalko\.com"/);
assert.doesNotMatch(contact, /hello@gymalko\.com|Strength Avenue|555-0186/);
for (const id of ['metrics', 'activity-chart', 'order-rows', 'date-range-form', 'module-view']) {
  assert.ok(admin.includes(`id="${id}"`), `Order dashboard is missing ${id}`);
}
assert.equal(reportingPeriod.start, '2026-06-10');
assert.equal(reportingPeriod.end, '2026-12-08');
assert.equal(orderMetrics(orders).count, orders.length);
const markup = [entry, admin, ...pages].join('\n');
assert.doesNotMatch(markup, /omigym/i);
assert.doesNotMatch(markup, /sample|example|illustrative|demonstration|simulated|fictional/i);
const visibleText = markup.replace(/<[^>]*>/g, ' ');
for (const [brand] of visibleText.matchAll(/(?<![\w@.])gymalko(?![\w.])/gi)) {
  assert.equal(brand, 'GYMALKO', 'Visible brand names use uppercase lettering');
}

const resources = new Set();
function addResource(reference) {
  if (/^(?:[a-z]+:|#|\/\/)/i.test(reference)) return;
  const [localPath] = reference.split(/[?#]/);
  if (localPath) resources.add(localPath.replace(/^\//, ''));
}
for (const [, reference] of markup.matchAll(/(?:src|href)="([^"]+)"/g)) addResource(reference);
for (const name of files.filter(file => file.endsWith('.css'))) {
  const css = await readFile(resolve(dist, name), 'utf8');
  for (const [, reference] of css.matchAll(/url\(\s*["']?([^"'\s)]+)["']?\s*\)/g)) addResource(reference);
}
for (const product of products) {
  for (const image of product.images) addResource(`assets/${image}`);
}
for (const order of orders) {
  for (const item of order.items) addResource(`assets/${item.image}`);
}
const missing = [];
for (const reference of resources) {
  const info = await stat(resolve(dist, reference)).catch(() => null);
  if (!info?.isFile() || !info.size) missing.push(reference);
}
assert.deepEqual(missing, [], 'Missing or empty public resources');
console.log(`Verified ${pages.length} page renderings, the order dashboard, ${products.length} products, ${orders.length} orders and ${resources.size} local resources.`);
