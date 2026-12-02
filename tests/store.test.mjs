import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem, setQuantity, sanitizeCart, totals, createOrder } from '../dist/store.js';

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
  assert.deepEqual(totals(cart), { count: 1, subtotal: 4900, shipping: 700, total: 5600 });
  assert.equal(totals(addItem(cart, dumbbell, single, 1)).shipping, 700);
  assert.deepEqual(totals([]), { count: 0, subtotal: 0, shipping: 0, total: 0 });
});

test('checkout takes a cart snapshot and encodes the purchase time in the reference', () => {
  assert.throws(() => createOrder([], 'Avery'));
  const cart = addItem([], dumbbell, single, 1);
  const order = createOrder(cart);
  assert.match(order.id, /^GA-[A-Z0-9]+-[A-Z0-9]{4}$/);
  assert.equal(parseInt(order.id.split('-')[1], 36), Date.parse(order.date));
  assert.equal(order.total, 5600);
  cart[0].quantity = 10;
  assert.equal(order.items[0].quantity, 1);
  assert.deepEqual(Object.keys(order).sort(), ['count', 'date', 'id', 'items', 'shipping', 'subtotal', 'total']);
});
