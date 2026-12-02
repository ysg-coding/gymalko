import assert from 'node:assert/strict';
import test from 'node:test';
import { productCard, stars } from '../dist/components.js';
import { money, products } from '../dist/data.js';
import { productPage } from '../dist/pages.js';
import { getProductHistory } from '../dist/product-history.js';
import { renderAdminProducts } from '../dist/admin-products.js';
import { amazonComparisons, amazonComparison, checkedOn } from '../dist/amazon-ratings.js';

test('Amazon references identify the compared listing and stay separate from store feedback', () => {
  const ids = new Set(products.map(product => product.id));
  const asins = new Set();
  for (const [id, item] of Object.entries(amazonComparisons)) {
    assert.ok(ids.has(id));
    assert.match(item.asin, /^[A-Z0-9]{10}$/);
    assert.ok(!asins.has(item.asin));
    asins.add(item.asin);
    assert.ok(Number.isInteger(item.count) && item.count > 0 && item.stars >= 1 && item.stars <= 5);
    const comparison = amazonComparison(id);
    assert.ok(comparison.includes('https://www.amazon.com/dp/' + item.asin));
    assert.ok(comparison.includes(item.brand) && comparison.includes(checkedOn));
    assert.ok(comparison.includes(item.stars.toFixed(1)) && comparison.includes(item.count.toLocaleString('en-US')));
    assert.ok(productPage(products.find(p => p.id === id)).includes(comparison));
  }
  assert.equal(amazonComparison('free-weight-kit'), '');
});

test('cards and detail pages show the same archive rating and review count', () => {
  for (const product of products) {
    const history = getProductHistory(product.id);
    const summary = stars(history, product.id);
    const detail = productPage(product);
    assert.ok(productCard(product).includes(summary));
    assert.ok(detail.includes(summary));
    assert.ok(summary.includes(history.ratings.length + ' sample rating'));
    assert.ok(detail.includes(history.ratings.length + ' ratings · ' + history.reviews.length + ' written reviews'));
    const admin = renderAdminProducts(new URLSearchParams({ product: product.id, tab: 'ratings' }));
    assert.ok(admin.includes('Ratings (' + history.ratings.length + ')'));
    assert.ok(admin.includes('Written reviews (' + history.reviews.length + ')'));
    assert.ok(admin.includes(history.ratings[0].orderId));
    assert.ok(summary.includes('href="#/product/' + product.id + '?section=reviews"'));
    assert.ok(summary.includes('title="Illustrative order history and reviews"'));
    assert.ok(!summary.includes('demo review'));
    assert.ok(detail.includes('id="activity-source">Illustrative order history and reviews.'));
    if (history.reviews.length) assert.ok(summary.includes(history.rating.toFixed(1)));
  }
});

test('product history renders the first page with the historical price and order reference', () => {
  const product = products.find(({id}) => {
    const history = getProductHistory(id);
    return history.purchases.length > 3 && history.reviews.length > 3;
  });
  assert.ok(product);
  const history = getProductHistory(product.id);
  const html = productPage(product);
  const admin = renderAdminProducts(new URLSearchParams({ product: product.id }));
  const purchaseRows = html.match(/<table class="purchase-records">([\s\S]*?)<\/table>/)[1];
  const reviews = html.match(/<ul class="review-records">([\s\S]*?)<\/ul>/)[1];
  assert.equal((purchaseRows.match(/class="record-ref"/g) || []).length, 3);
  assert.equal((reviews.match(/class="review-byline"/g) || []).length, 3);
  for (const item of history.purchases.slice(0, 3)) {
    assert.ok(purchaseRows.includes(item.orderId));
    assert.ok(purchaseRows.includes(money(item.unitPrice)));
    assert.ok(purchaseRows.includes('datetime="' + item.date + '"'));
    assert.ok(purchaseRows.includes('class="record-status">' + item.status));
    const adminRow = admin.match(new RegExp('<tr><td>' + item.date + '</td><td><button[^>]*data-order="' + item.orderId + '"[\\s\\S]*?</tr>'))[0];
    assert.ok(adminRow.includes('<td>' + item.status + '</td>'));
    assert.ok(adminRow.includes('<td>' + item.quantity + '</td><td>' + money(item.unitPrice) + '</td>'));
  }
  assert.ok(!purchaseRows.includes(history.purchases[3].orderId));
  assert.ok(reviews.includes(history.reviews[0].orderId));
  assert.ok(reviews.includes('datetime="' + history.reviews[0].deliveryDate + '"'));
  assert.ok(!reviews.includes(history.reviews[3].orderId));
  assert.ok(html.includes('aria-label="Next purchases"'));
  assert.ok(html.includes('aria-label="Next reviews"'));
  assert.ok(html.includes(history.purchases.length + ' orders · ' + history.units + ' units'));
  assert.ok(admin.includes(history.units + ' net units'));
});
