import test from 'node:test';
import assert from 'node:assert/strict';
import { orders, reportingPeriod, ordersInPeriod, validatePeriod, generateOrders, pageNumbers, filterOrders, orderMetrics, weeklyActivity, localOrderTime } from '../dist/admin-data.js';
import { historicalProducts } from '../dist/historical-catalog.js';
import { createHash } from 'node:crypto';
import { renderAdminSection } from '../dist/admin-sections.js';
import { money, productById } from '../dist/data.js';

test('185 consecutive local days each have 3–6 orders with all four counts represented', () => {
  const days = new Map();
  for (const order of orders) days.set(order.placedAt.slice(0, 10), (days.get(order.placedAt.slice(0, 10)) || 0) + 1);
  assert.equal(days.size, 185);
  for (let day = 0; day < 185; day++) {
    const date = new Date(Date.UTC(2026, 5, 1 + day)).toISOString().slice(0, 10);
    assert.ok(days.get(date) >= 3 && days.get(date) <= 6, date);
  }
  assert.deepEqual([...new Set(days.values())].sort(), [3, 4, 5, 6]);
});
test('references and paid prices match the published archive', () => {
  assert.equal(orders.length, 814);
  assert.equal(orderMetrics(orders).revenue, 15815700);
  const ledger = orders.map(o => [o.id, o.subtotal, o.shipping, o.total, o.items.map(i => [i.id, i.variant, i.quantity, i.unitPrice])]);
  assert.equal(createHash('sha256').update(JSON.stringify(ledger)).digest('hex'),
    'fba8047a16a391d0f9628bca4a568531bc35f5fae9fd7a54aa1189ef526d449d');
  assert.equal(new Set(orders.map(o => o.id)).size, orders.length);
  for (const order of orders) {
    assert.match(order.id, /^GA-[A-Z0-9]+-[A-Z0-9]{4}$/);
    assert.equal(parseInt(order.id.split('-')[1], 36), Date.parse(order.placedAt));
    assert.equal(order.shipping, 700);
    assert.equal(order.total, order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) + 700);
    for (const item of order.items) {
      const sold = historicalProducts.find(product => product.id === item.id);
      assert.equal(item.unitPrice, sold.variants.find(v => v.name === item.variant).price);
      assert.ok(item.quantity >= 1 && item.quantity <= 3);
    }
  }
});
test('combined filters, June filtering, reference search and chronological sorting work', () => {
  assert.deepEqual(filterOrders(orders, { search: orders[0].id }), [orders[0]]);
  assert.equal(filterOrders(orders, { search: 'boston', month: '2026-11', status: 'Delivered' }).length,
    orders.filter(o => o.city === 'Boston' && o.placedAt.startsWith('2026-11') && o.status === 'Delivered').length);
  assert.equal(filterOrders(orders, { search: 'nonexistent-customer' }).length, 0);
  assert.ok(filterOrders(orders, { month: '2026-06' }).length >= 18);
  const ascending = filterOrders(orders, { sort: 'oldest' });
  assert.ok(ascending.every((o, i) => i === 0 || Date.parse(o.placedAt) >= Date.parse(ascending[i - 1].placedAt)));
});
test('weekly chart includes both partial boundary weeks and conserves all orders', () => {
  const weeks = weeklyActivity(orders);
  assert.equal(weeks[0].label, 'Jun 1');
  assert.equal(weeks.at(-1).label, 'Nov 30');
  assert.equal(weeks.reduce((sum, week) => sum + week.count, 0), orders.length);
  assert.ok(new Set(weeks.slice(1, -1).map(w => w.count)).size > 3);
});
test('partial weeks use local dates through the U.S. autumn clock change', () => {
  const source = [
    { placedAt: '2026-11-01T23:55:00-08:00' },
    { placedAt: '2026-11-02T00:05:00-05:00' },
    { placedAt: '2026-11-03T10:20:00-05:00' }
  ];
  const buckets = weeklyActivity(source, { start: '2026-11-01', end: '2026-11-02' });
  assert.deepEqual(buckets.map(({ label, range, count }) => [label, range, count]), [
    ['Nov 1', 'Nov 1', 1], ['Nov 2', 'Nov 2', 1]
  ]);
  const timeZone = 'America/New_York';
  assert.match(localOrderTime({ timeZone, placedAt: '2026-11-01T01:30:00-04:00' }), /1:30 AM.*EDT/);
  assert.match(localOrderTime({ timeZone, placedAt: '2026-11-01T01:30:00-05:00' }), /1:30 AM.*EST/);
});

test('the final local day uses only time windows already open at the fixed snapshot', () => {
  const lastDay = orders.filter(order => order.placedAt.startsWith(reportingPeriod.end));
  const cutoff = Date.parse('2026-12-02T16:30:00+08:00');
  assert.ok(lastDay.length >= 3 && lastDay.length <= 6);
  for (const order of lastDay) {
    assert.ok(order.placedAt.slice(11, 19) > '00:00:00');
    assert.ok(Date.parse(order.placedAt) < cutoff);
  }
  assert.equal(new Set(lastDay.map(order => Date.parse(order.placedAt))).size, lastDay.length);
});
test('repeat customers keep their identity and address with a minimum two-week interval', () => {
  const history = new Map();
  for (const order of filterOrders(orders, { sort: 'oldest' })) {
    const prior = history.get(order.email);
    if (prior) {
      assert.equal(order.customer, prior.customer);
      assert.equal(order.street, prior.street);
      assert.ok(Date.parse(order.placedAt.slice(0, 10)) - Date.parse(prior.placedAt.slice(0, 10)) >= 14 * 86400000);
    }
    history.set(order.email, order);
  }
  assert.ok(history.size > 150);
  assert.ok(history.size < orders.length * 0.9);
  assert.equal(new Set(orders.map(o => o.street)).size, 16);
});
test('US local dates and evening bias hold and historical orders are all delivered', () => {
  assert.match(localOrderTime({ placedAt: '2026-06-01T21:07:00-04:00', timeZone: 'America/New_York' }), /9:07 PM.*EDT/);
  assert.match(localOrderTime({ placedAt: '2026-11-19T21:07:00-05:00', timeZone: 'America/New_York' }), /9:07 PM.*EST/);
  let evening = 0;
  for (const order of orders) {
    const local = new Intl.DateTimeFormat('en-CA', { timeZone: order.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(order.placedAt));
    assert.equal(local, order.placedAt.slice(0, 10));
    const displayedTime = new Intl.DateTimeFormat('en-GB', { timeZone: order.timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(order.placedAt));
    assert.equal(displayedTime, order.placedAt.slice(11, 19));
    const hour = Number(order.placedAt.slice(11, 13));
    if (hour >= 18 && hour <= 22) evening++;
    assert.equal(order.status, 'Delivered');
    assert.ok(order.placedAt.slice(0, 10) >= '2026-06-01' && order.placedAt.slice(0, 10) <= '2026-12-02');
    assert.ok(Date.parse(order.placedAt) <= Date.parse('2026-12-02T16:30:00+08:00'));
  }
  assert.ok(evening > orders.length * 0.4);
});
test('summary metrics are correct for full and empty results', () => {
  const metrics = orderMetrics(orders);
  assert.equal(metrics.revenue, orders.reduce((sum, order) => sum + order.total, 0));
  assert.equal(metrics.count, orders.length);
  assert.equal(metrics.processing, orders.filter(o => o.status === 'Processing').length);
  assert.equal(metrics.delivered, orders.filter(o => o.status === 'Delivered').length);
  assert.deepEqual(orderMetrics([]), { count: 0, revenue: 0, average: 0, processing: 0, delivered: 0 });
});

test('reloading keeps the same dataset and changing the seed changes generated orders', () => {
  assert.deepEqual(generateOrders(), orders);
  assert.notDeepEqual(generateOrders(72).map(o => o.id), orders.map(o => o.id));
});

test('pagination stays compact and includes current page, neighbours and boundaries', () => {
  assert.deepEqual(pageNumbers(1, 1), [1]);
  assert.deepEqual(pageNumbers(1, 50), [1, 2, '…', 50]);
  assert.deepEqual(pageNumbers(25, 50), [1, '…', 24, 25, 26, '…', 50]);
  assert.deepEqual(pageNumbers(50, 50), [1, '…', 49, 50]);
});


test('date selection validates archive boundaries and includes both local endpoint dates', () => {
  assert.equal(validatePeriod('2026-06-01', '2026-12-02'), '');
  assert.equal(validatePeriod('2026-10-31', '2026-10-31'), '');
  for (const [start, end] of [['2026-05-31','2026-06-01'], ['2026-11-01','2026-12-03'], ['2026-11-02','2026-11-01'], ['', '2026-11-01'], ['2026-11-31','2026-11-01']]) assert.ok(validatePeriod(start, end));
  const period = { start: '2026-10-31', end: '2026-11-01' };
  const selected = ordersInPeriod(orders, period);
  assert.deepEqual(new Set(selected.map(o => o.placedAt.slice(0,10))), new Set([period.start, period.end]));
  assert.equal(orderMetrics(selected).count, selected.length);
  assert.equal(weeklyActivity(orders, period).reduce((sum,w)=>sum+w.count,0), selected.length);
  assert.deepEqual(ordersInPeriod(orders, reportingPeriod), orders);
  assert.equal(weeklyActivity([], period).reduce((sum,w)=>sum+w.count,0), 0);
});

test('customer pagination covers every simulated account once and finance totals reconcile', () => {
  const count = new Set(orders.map(order => order.email)).size;
  const labels = [];
  for (let p = 1; p <= Math.ceil(count / 20); p++) {
    const page = renderAdminSection('customers', new URLSearchParams({ page: p }));
    labels.push(...page.match(/Shopper \d{4}/g));
    assert.doesNotMatch(page, /@example\.com/);
  }
  assert.equal(labels.length, count);
  assert.equal(new Set(labels).size, count);
  const finance = renderAdminSection('finances');
  const totalRow = finance.match(/<tfoot>([\s\S]+)<\/tfoot>/)[1];
  for (const key of ['subtotal', 'shipping', 'total']) {
    assert.ok(totalRow.includes(money(orders.reduce((sum, order) => sum + order[key], 0))));
  }
  assert.ok(totalRow.includes(`>${orders.length}<`));
});

test('discounts show the current bundles against their individually priced components', () => {
  const discounts = renderAdminSection('discounts');
  for (const [id, separate] of [
    ['free-weight-kit', productById('flat-bench').price + 2 * productById('hex-dumbbell').price],
    ['bar-storage-kit', productById('olympic-barbell').price + 2 * productById('bumper-plate').price + productById('barbell-holder').price]
  ]) {
    const product = productById(id);
    assert.ok(discounts.includes(`#products?product=${id}`));
    for (const amount of [product.price, separate, separate - product.price]) assert.ok(discounts.includes(money(amount)));
  }
});
