import test from 'node:test';
import assert from 'node:assert/strict';
import { orders, reportingPeriod } from '../dist/admin-data.js';
import { getProductHistory } from '../dist/product-history.js';

const productIds = new Set(orders.flatMap(order => order.items.map(item => item.id)));
const ordersById = new Map(orders.map(order => [order.id, order]));
const netOrders = orders.filter(order => !['Cancelled', 'Returned'].includes(order.status));

test('product purchases reconcile to all active and delivered lines at their archived prices', () => {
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
      assert.equal(purchase.customer, order.customer);
      const [firstName, ...surnames] = order.customer.split(' ');
      assert.equal(purchase.buyer, `${firstName} ${surnames.map(name => name[0] + '.').join(' ')}`);
      assert.equal(purchase.status, order.status);
      assert.equal(purchase.deliveryDate, order.deliveryDate);
      assert.ok(!['Cancelled', 'Returned'].includes(purchase.status));
      assert.match(purchase.buyer, /^[A-Z][a-z]+ (?:[A-Z]\. ?)+$/);
      assert.deepEqual(Object.keys(purchase).sort(), ['buyer', 'customer', 'date', 'deliveryDate', 'orderId', 'placedAt', 'quantity', 'status', 'unitPrice', 'variant']);
      if (index) assert.ok(history.purchases[index - 1].date >= purchase.date);
      const key = [id, order.id, item.variant].join('/');
      assert.ok(!indexed.has(key));
      indexed.add(key);
    }
  }
  assert.equal(indexed.size, netOrders.reduce((n, order) => n + order.items.length, 0));
  assert.equal(units, netOrders.flatMap(order => order.items).reduce((n, item) => n + item.quantity, 0));
  const amounts = [...productIds].flatMap(id => getProductHistory(id).purchases)
    .reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  assert.equal(amounts, netOrders.reduce((sum, order) => sum + order.subtotal, 0));
  assert.deepEqual([...new Set(netOrders.map(order => order.status))].sort(), ['Delivered', 'Packed', 'Processing', 'Shipped']);
});

test('every review belongs to its purchase, follows delivery, and counts once in the mean', () => {
  const allStars = new Set();
  for (const id of productIds) {
    const { purchases, reviews, ratings, rating } = getProductHistory(id);
    assert.ok(reviews.length > 0 && reviews.length < purchases.length, id);
    assert.equal(new Set(reviews.map(review => review.orderId)).size, reviews.length);
    assert.equal(new Set(reviews.map(review => review.body)).size, reviews.length);
    assert.deepEqual(reviews, ratings.filter(entry => entry.body));
    assert.equal(getProductHistory(id).ratingCount, ratings.length);
    assert.equal(new Set(ratings.map(entry => entry.orderId)).size, ratings.length);
    assert.equal(rating, Number((ratings.reduce((n, entry) => n + entry.rating, 0) / ratings.length).toFixed(1)));
    for (const [index, review] of ratings.entries()) {
      const purchase = purchases.find(p => p.orderId === review.orderId && p.variant === review.variant);
      assert.ok(purchase);
      assert.equal(ordersById.get(review.orderId).status, 'Delivered');
      assert.equal(review.deliveryDate, ordersById.get(review.orderId).deliveryDate);
      assert.equal(review.purchaseDate, purchase.date);
      assert.equal(review.quantity, purchase.quantity);
      assert.equal(review.unitPrice, purchase.unitPrice);
      assert.equal(review.buyer, purchase.buyer);
      assert.equal(review.customer, purchase.customer);
      assert.ok(review.purchaseDate < review.deliveryDate && review.deliveryDate < review.date);
      assert.ok(review.date <= reportingPeriod.end);
      assert.ok(Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5);
      if ('body' in review) assert.match(review.body, /[A-Za-z]{3}/);
      allStars.add(review.rating);
      if (index) assert.ok(ratings[index - 1].date >= review.date);
    }
  }
  assert.deepEqual([...allStars].sort(), [1, 2, 3, 4, 5]);
  assert.deepEqual(getProductHistory('no-history'), { purchases: [], reviews: [], ratings: [], ratingCount: 0, units: 0, rating: null });
});
