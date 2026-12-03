import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem, setQuantity, sanitizeCart, totals, createOrder, restoreOrder } from '../dist/store.js';
import { productById, money } from '../dist/data.js';
import { confirmationPage } from '../dist/pages.js';

const dumbbell = 'hex-dumbbell';
const single = '5 lb · Single';

test('matching variants merge and different weights remain separate', () => {
  let cart = addItem([], 'cast-kettlebell', '8 kg', 1);
  cart = addItem(cart, 'cast-kettlebell', '8 kg', 2);
  cart = addItem(cart, 'cast-kettlebell', '12 kg', 1);
  assert.equal(cart.length, 2);
  assert.equal(cart[0].quantity, 3);
});

test('quantity limits, removal and rejected catalog choices', () => {
  const cart = addItem([], dumbbell, single, 99);
  assert.equal(cart[0].quantity, 20);
  assert.deepEqual(setQuantity(cart, cart[0].key, 0.5), cart);
  assert.equal(setQuantity(cart, cart[0].key, 0).length, 0);
  assert.throws(() => addItem([], 'missing', single, 1));
  assert.throws(() => addItem([], dumbbell, 'unknown', 1));
});

test('restored carts discard unknown products and invalid quantities', () => {
  for (const input of [
    null, { length: 1 },
    [{ id: 'missing', variant: single, quantity: 5 }],
    [{ id: dumbbell, variant: single, quantity: -1 }],
    [{ id: dumbbell, variant: single, quantity: 'bad' }]
  ]) assert.deepEqual(sanitizeCart(input), []);
});

test('totals apply the catalog price and $7 flat shipping to each nonempty order', () => {
  const cart = addItem([], dumbbell, single, 1);
  const price = productById(dumbbell).variants.find(v => v.name === single).price;
  assert.deepEqual(totals(cart), { count: 1, subtotal: price, shipping: 700, total: price + 700 });
  assert.equal(totals(addItem(cart, dumbbell, single, 1)).shipping, 700);
  assert.deepEqual(totals([]), { count: 0, subtotal: 0, shipping: 0, total: 0 });
});

test('checkout takes a cart snapshot and encodes the purchase time in the reference', () => {
  assert.throws(() => createOrder([], 'Avery'));
  const cart = addItem([], dumbbell, single, 1);
  const order = createOrder(cart);
  assert.match(order.id, /^GA-[A-Z0-9]+-[A-Z0-9]{4}$/);
  assert.equal(parseInt(order.id.split('-')[1], 36), Date.parse(order.date));
  assert.equal(order.total, totals(cart).total);
  cart[0].quantity = 10;
  assert.equal(order.items[0].quantity, 1);
  assert.deepEqual(Object.keys(order).sort(), ['count', 'date', 'id', 'items', 'shipping', 'subtotal', 'total', 'version']);
});

test('legacy multi-line receipts migrate at the original prices and drop saved contact details', () => {
  const saved = { id: 'GA-OLD1-ABCD', date: '2026-12-02T06:00:00Z', customer: 'Example customer',
    items: [{ id: dumbbell, variant: single, quantity: 2 }, { id: 'cast-kettlebell', variant: '12 kg', quantity: 1 }],
    count: 3, subtotal: 17700, shipping: 700, total: 18400 };
  const receipt = restoreOrder(saved);
  assert.equal(receipt.version, 2);
  assert.equal(receipt.total, saved.total);
  assert.deepEqual(receipt.items.map(line => line.unitPrice), [4900, 7900]);
  assert.deepEqual(receipt.items.map(line => line.name), ['GYMALKO Rubber Hex Dumbbell', 'GYMALKO Core Cast-Iron Kettlebell']);
  assert.equal(Object.hasOwn(receipt, 'customer'), false);
  assert.deepEqual(restoreOrder(JSON.parse(JSON.stringify(receipt))), receipt);
  assert.match(confirmationPage(receipt), /\$98\.00/);
  assert.match(confirmationPage(receipt), /\$184\.00/);
  assert.equal(restoreOrder({ ...saved, subtotal: 17701 }), null);
});

test('saved titles gain one brand prefix while retired model names and third-party items remain identifiable', () => {
  const receipt = createOrder(addItem([], dumbbell, single, 2));
  assert.equal(receipt.items[0].name, 'GYMALKO Rubber Hex Dumbbell');
  for (const title of ['Archived Hex Edition', 'Gymalko Archived Hex Edition', 'GYMALKO GYMALKO Archived Hex Edition']) {
    const line = { ...receipt.items[0], name: title };
    const restored = restoreOrder({ ...receipt, items: [line] });
    assert.equal(restored.items[0].name, 'GYMALKO Archived Hex Edition');
    assert.equal(restored.items[0].unitPrice, line.unitPrice);
    assert.deepEqual(restoreOrder(restored), restored);
  }
  const external = { ...receipt.items[0], id: 'external-archived-item', name: 'HANDBODE Hex Dumbbell' };
  assert.deepEqual(restoreOrder({ ...receipt, items: [external] }).items[0], external);
});

test('catalog changes update the bag while the purchased prices, item name and receipt stay fixed', () => {
  const product = productById(dumbbell);
  const option = product.variants.find(v => v.name === single);
  const price = option.price;
  const cart = addItem([], dumbbell, single, 2);
  const receipt = createOrder(cart);
  try {
    option.price = price + 1000;
    assert.equal(totals(cart).subtotal, (price + 1000) * 2);
    assert.equal(createOrder(cart).total, (price + 1000) * 2 + 700);
    product.id = 'unlisted-test-sku';
    const restored = restoreOrder(JSON.parse(JSON.stringify(receipt)));
    assert.deepEqual(restored, receipt);
    assert.ok(confirmationPage(restored).includes(money(price * 2)));
    assert.ok(confirmationPage(restored).includes(product.name));
    assert.equal(restoreOrder({ ...receipt, total: receipt.total + 1 }), null);
  } finally {
    product.id = dumbbell;
    option.price = price;
  }
});
