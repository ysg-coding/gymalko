import test from 'node:test';
import assert from 'node:assert/strict';
import { orders, reportingPeriod, shopperLabel } from '../dist/admin-data.js';
import { getProductHistory } from '../dist/product-history.js';

const productIds = new Set(orders.flatMap(order => order.items.map(item => item.id)));
const ordersById = new Map(orders.map(order => [order.id, order]));

test('product purchases account for every archived line and unit at its original price', () => {
  const indexed = new Set();
  let units = 0;
  for (const id of productIds) {
    const history = getProductHistory(id);
    assert.equal(history.units, history.purchases.reduce((n, item) => n + item.quantity, 0));
    units += history.units;
    for (const [index, purchase] of history.purchases.entries()) {
      const order = ordersById.get(purchase.orderId);
      const item = order.items.find(item => item.id === id && item.variant === purchase.variant);
      assert.ok(item);
      assert.equal(purchase.quantity, item.quantity);
      assert.equal(purchase.unitPrice, item.unitPrice);
      assert.equal(purchase.date, order.placedAt.slice(0, 10));
      assert.equal(purchase.placedAt, order.placedAt);
      assert.equal(purchase.buyer, shopperLabel(order.email));
      assert.match(purchase.buyer, /^Shopper \d+$/);
      assert.deepEqual(Object.keys(purchase).sort(), ['buyer', 'date', 'orderId', 'placedAt', 'quantity', 'unitPrice', 'variant']);
      if (index) assert.ok(history.purchases[index - 1].date >= purchase.date);
      const key = [id, order.id, item.variant].join('/');
      assert.ok(!indexed.has(key));
      indexed.add(key);
    }
  }
  assert.equal(indexed.size, orders.reduce((n, order) => n + order.items.length, 0));
  assert.equal(units, orders.flatMap(order => order.items).reduce((n, item) => n + item.quantity, 0));
});

test('every sample review belongs to its purchase, follows delivery, and counts once in the mean', () => {
  const allStars = new Set();
  for (const id of productIds) {
    const { purchases, reviews, rating } = getProductHistory(id);
    assert.ok(reviews.length > 0 && reviews.length < purchases.length, id);
    assert.equal(new Set(reviews.map(review => review.orderId)).size, reviews.length);
    assert.equal(new Set(reviews.map(review => review.body)).size, reviews.length);
    assert.equal(rating, Number((reviews.reduce((n, review) => n + review.rating, 0) / reviews.length).toFixed(1)));
    for (const [index, review] of reviews.entries()) {
      const purchase = purchases.find(p => p.orderId === review.orderId && p.variant === review.variant);
      assert.ok(purchase);
      assert.equal(ordersById.get(review.orderId).status, 'Delivered');
      assert.equal(review.purchaseDate, purchase.date);
      assert.equal(review.quantity, purchase.quantity);
      assert.equal(review.unitPrice, purchase.unitPrice);
      assert.equal(review.buyer, purchase.buyer);
      assert.ok(review.purchaseDate < review.deliveryDate && review.deliveryDate < review.date);
      assert.ok(review.date <= reportingPeriod.end);
      assert.ok(Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5);
      assert.match(review.body, /[A-Za-z]{3}/);
      allStars.add(review.rating);
      if (index) assert.ok(reviews[index - 1].date >= review.date);
    }
  }
  assert.deepEqual([...allStars].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(getProductHistory('no-history'), { purchases: [], reviews: [], units: 0, rating: null });
});
