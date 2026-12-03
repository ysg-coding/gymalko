import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { products, categories, defaultVariant } from '../dist/data.js';
import { historicalProducts } from '../dist/historical-catalog.js';
import { amazonComparisons, amazonComparison } from '../dist/amazon-ratings.js';
import { addItem, createOrder, totals } from '../dist/store.js';

test('catalog contains the photographed range and each category has equipment', () => {
  assert.equal(products.length, 21);
  assert.equal(new Set(products.map(product => product.id)).size, products.length);
  assert.deepEqual(products.slice(0, 4).map(product => product.id), [
    'hex-dumbbell', 'pull-up-bar', 'barbell-holder', 'bumper-plate'
  ]);
  for (const category of categories.slice(1)) {
    assert.ok(products.some(product => product.category === category), category);
  }
  for (const product of products) {
    assert.ok(categories.includes(product.category));
    assert.ok(product.description && product.subtitle);
    assert.ok(product.features.length >= 3 && product.specs.length >= 3);
    assert.equal(product.images[0], product.image);
    assert.equal(product.variants.find(variant => variant.name === defaultVariant(product)).price, product.price);
  }
});

test('each store and archive title has one leading brand, independent of marketplace comparisons', () => {
  for (const list of [products, historicalProducts]) {
    assert.equal(list.length, 21);
    for (const product of list) {
      assert.match(product.name, /^GYMALKO \S/);
      assert.equal(product.name.match(/\bGYMALKO\b/gi).length, 1);
    }
  }
  for (const [id, comparison] of Object.entries(amazonComparisons)) {
    assert.ok(amazonComparison(id).includes(comparison.brand + ' · '));
    assert.ok(!amazonComparison(id).includes('GYMALKO '));
  }
});

test('every product gallery resolves to local images and includes the photographed details', async () => {
  const expectedViews = {
    'hex-dumbbell': [1, 2, 3],
    'pull-up-bar': [2, 3],
    'barbell-holder': [1, 3],
    'bumper-plate': [1, 2, 3]
  };
  for (const product of products.slice(0, 4)) {
    assert.deepEqual(product.images, [
      `${product.id}.webp`, `${product.id}-in-use.webp`, ...expectedViews[product.id].map(view => `${product.id}-${view}.webp`)
    ]);
  }
  const images = new Set(products.flatMap(product => product.images));
  await Promise.all([...images].map(image => access(new URL(`../dist/assets/${image}`, import.meta.url))));
});

test('each option can be checked out at its catalog price and flat shipping rate', () => {
  for (const product of products) {
    for (const variant of product.variants) {
      assert.ok(Number.isInteger(variant.price) && variant.price > 0);
      const cart = addItem([], product.id, variant.name, 2);
      assert.equal(totals(cart).total, variant.price * 2 + 700);
      const order = createOrder(cart, 'Preview');
      assert.equal(order.items[0].id, product.id);
      assert.equal(order.items[0].variant, variant.name);
      assert.equal(order.total, variant.price * 2 + 700);
    }
  }
});
