import test from 'node:test';
import assert from 'node:assert/strict';
import { orders, orderStatuses, reportingPeriod, ordersInPeriod, validatePeriod, generateOrders, pageNumbers, filterOrders, orderMetrics, weeklyActivity, localOrderTime, deliveryLocations } from '../dist/admin-data.js';
import { fulfillmentAt, archiveCutoff } from '../dist/fulfillment.js';
import { historicalProducts } from '../dist/historical-catalog.js';
import { createHash } from 'node:crypto';
import { renderAdminSection } from '../dist/admin-sections.js';
import { money, productById } from '../dist/data.js';

test('182 consecutive local days from June 10 each have 3–6 orders with all four counts represented', () => {
  const days = new Map();
  for (const order of orders) days.set(order.placedAt.slice(0, 10), (days.get(order.placedAt.slice(0, 10)) || 0) + 1);
  assert.equal(days.size, 182);
  for (let day = 0; day < 182; day++) {
    const date = new Date(Date.UTC(2026, 5, 10 + day)).toISOString().slice(0, 10);
    assert.ok(days.get(date) >= 3 && days.get(date) <= 6, date);
  }
  assert.deepEqual([...new Set(days.values())].sort(), [3, 4, 5, 6]);
});
test('references and paid prices match the published archive', () => {
  assert.equal(orders.length, 801);
  assert.equal(orderMetrics(orders).gross, 15566600);
  const ledger = orders.map(o => [o.id, o.subtotal, o.shipping, o.total, o.items.map(i => [i.id, i.variant, i.quantity, i.unitPrice])]);
  assert.equal(createHash('sha256').update(JSON.stringify(ledger)).digest('hex'),
    'ae5c70730658bfee389b538671794d396ade157ad33aad3b99e7d6ed497374e5');
  const previousLedger = orders.filter(o => o.placedAt.slice(0, 10) <= '2026-12-02')
    .map(o => [o.id, o.subtotal, o.shipping, o.total, o.items.map(i => [i.id, i.variant, i.quantity, i.unitPrice])]);
  assert.equal(createHash('sha256').update(JSON.stringify(previousLedger)).digest('hex'),
    'faf8170b34672aa2ce2b98b494822a3525d963ceb7d477b43ada96455e8005f1');
  assert.equal(new Set(orders.map(o => o.id)).size, orders.length);
  for (const order of orders) {
    assert.match(order.id, /^GA-[A-Z0-9]+-[A-Z0-9]{4}$/);
    assert.equal(parseInt(order.id.split('-')[1], 36), Date.parse(order.placedAt));
    assert.equal(order.shipping, 700);
    assert.equal(order.subtotal, order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
    assert.equal(order.total, order.subtotal + order.shipping);
    for (const item of order.items) {
      const sold = historicalProducts.find(product => product.id === item.id);
      assert.equal(item.name, sold.name);
      assert.equal(item.image, sold.image);
      assert.equal(item.unitPrice, sold.variants.find(v => v.name === item.variant).price);
      assert.ok(item.quantity >= 1 && item.quantity <= 3);
    }
  }
});

test('recent orders append cleanly and older fulfillment only moves forward', () => {
  const previousCutoff = Date.parse('2026-12-02T16:30:00+08:00');
  const previous = orders.filter(order => Date.parse(order.placedAt) <= previousCutoff);
  const added = orders.filter(order => order.placedAt.slice(0, 10) > '2026-12-02');
  assert.equal(previous.length, 774);
  assert.equal(added.length, 27);
  assert.ok(added.every(order => order.placedAt.slice(0, 10) <= reportingPeriod.end && Date.parse(order.placedAt) <= archiveCutoff));
  const ranks = { Processing: 0, Packed: 1, Shipped: 2, Delivered: 3, Returned: 4 };
  const changed = [];
  for (const order of previous) {
    const before = fulfillmentAt(order, previousCutoff);
    if (before.status === 'Cancelled' || before.status === 'Returned') {
      assert.equal(order.status, before.status);
      continue;
    }
    assert.ok(ranks[order.status] >= ranks[before.status], `${order.id}: ${before.status} → ${order.status}`);
    if (order.status !== before.status) changed.push(order);
  }
  assert.equal(changed.length, 39);
  assert.ok(changed.every(order => order.placedAt.slice(0, 10) >= '2026-11-23'));
});

test('combined filters, June filtering, reference search and chronological sorting work', () => {
  assert.deepEqual(filterOrders(orders, { search: orders[0].id }), [orders[0]]);
  assert.equal(filterOrders(orders, { search: 'boston', month: '2026-11', status: 'Delivered' }).length,
    orders.filter(o => o.city === 'Boston' && o.placedAt.startsWith('2026-11') && o.status === 'Delivered').length);
  assert.equal(filterOrders(orders, { search: 'nonexistent-customer' }).length, 0);
  const customerName = orders[0].customer;
  const matchingCustomers = filterOrders(orders, { search: customerName.toLowerCase() });
  assert.ok(matchingCustomers.length);
  assert.ok(matchingCustomers.every(o => o.customer === customerName));
  const variant = '5 sockets · Black';
  const withVariant = filterOrders(orders, { search: variant });
  assert.ok(withVariant.length);
  assert.ok(withVariant.every(o => o.items.some(item => item.variant === variant)));
  assert.ok(filterOrders(orders, { month: '2026-06' }).length >= 18);
  const ascending = filterOrders(orders, { sort: 'oldest' });
  assert.ok(ascending.every((o, i) => i === 0 || Date.parse(o.placedAt) >= Date.parse(ascending[i - 1].placedAt)));
});
test('weekly chart includes both partial boundary weeks and conserves all orders', () => {
  const weeks = weeklyActivity(orders);
  assert.equal(weeks[0].label, 'Jun 10');
  assert.equal(weeks.at(-1).label, 'Dec 7');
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
  const cutoff = Date.parse('2026-12-09T10:45:00+08:00');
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
      for (const key of ['customer', 'company', 'street', 'city', 'state', 'zip', 'country', 'timeZone']) {
        assert.equal(order[key], prior[key]);
      }
      assert.ok(Date.parse(order.placedAt.slice(0, 10)) - Date.parse(prior.placedAt.slice(0, 10)) >= 14 * 86400000);
    }
    history.set(order.email, order);
  }
  assert.ok(history.size > 150);
  assert.ok(history.size < orders.length * 0.9);
  assert.equal(new Set(orders.map(o => o.street)).size, 16);
});

test('every buyer has a unique realistic identity and a sourced public gym delivery address', () => {
  assert.equal(deliveryLocations.length, 16);
  const locations = new Map(deliveryLocations.map(location => [location.street, location]));
  const profiles = new Map();
  const names = new Set();
  for (const location of deliveryLocations) {
    assert.ok(location.company.length > 3);
    assert.match(location.street, /^\d+[A-Z0-9]*\s+\S+/);
    assert.match(location.zip, /^\d{5}$/);
    assert.match(location.source, /^https:\/\//);
  }
  for (const order of orders) {
    const location = locations.get(order.street);
    assert.ok(location, order.street);
    for (const key of ['company', 'street', 'city', 'state', 'zip', 'timeZone']) {
      assert.equal(order[key], location[key]);
    }
    assert.equal(order.country, 'United States');
    assert.match(order.customer, /^[A-Z][A-Za-z]+ [A-Z][A-Za-z’'-]+$/);
    assert.match(order.email, /^[a-z][a-z0-9._]+@[a-z]+\.(?:com|net)$/);
    assert.doesNotMatch(order.email, /\.\d+@|example\./);
    const [first, last] = order.customer.split(' ');
    const local = order.email.split('@')[0];
    assert.equal(local[0], first[0].toLowerCase());
    assert.ok(local.includes(last.toLowerCase().replace(/[^a-z]/g, '')));
    const prior = profiles.get(order.email);
    if (prior) {
      for (const key of ['customer', 'company', 'street', 'city', 'state', 'zip', 'timeZone', 'country']) {
        assert.equal(order[key], prior[key]);
      }
    }
    profiles.set(order.email, order);
    names.add(order.customer);
  }
  assert.equal(profiles.size, 585);
  assert.equal(names.size, profiles.size);
});
test('US local purchase dates and evening bias hold', () => {
  assert.match(localOrderTime({ placedAt: '2026-06-10T21:07:00-04:00', timeZone: 'America/New_York' }), /9:07 PM.*EDT/);
  assert.match(localOrderTime({ placedAt: '2026-11-19T21:07:00-05:00', timeZone: 'America/New_York' }), /9:07 PM.*EST/);
  let evening = 0;
  for (const order of orders) {
    const local = new Intl.DateTimeFormat('en-CA', { timeZone: order.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(order.placedAt));
    assert.equal(local, order.placedAt.slice(0, 10));
    const displayedTime = new Intl.DateTimeFormat('en-GB', { timeZone: order.timeZone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(order.placedAt));
    assert.equal(displayedTime, order.placedAt.slice(11, 19));
    const hour = Number(order.placedAt.slice(11, 13));
    if (hour >= 18 && hour <= 22) evening++;
    assert.ok(order.placedAt.slice(0, 10) >= '2026-06-10' && order.placedAt.slice(0, 10) <= reportingPeriod.end);
    assert.ok(Date.parse(order.placedAt) <= archiveCutoff);
  }
  assert.ok(evening > orders.length * 0.4);
});
test('summary metrics are correct for full and empty results', () => {
  const metrics = orderMetrics(orders);
  assert.equal(metrics.gross, orders.reduce((sum, order) => sum + order.total, 0));
  assert.equal(metrics.revenue, orders.reduce((sum, order) => sum + order.netTotal, 0));
  assert.equal(metrics.refunds, orders.reduce((sum, order) => sum + order.refund, 0));
  assert.equal(metrics.average, Math.round(metrics.revenue / metrics.count));
  assert.equal(metrics.gross, metrics.refunds + metrics.revenue);
  assert.equal(metrics.count, orders.length);
  assert.equal(metrics.processing, orders.filter(o => o.status === 'Processing').length);
  assert.equal(metrics.delivered, orders.filter(o => o.status === 'Delivered').length);
  assert.deepEqual(orderMetrics([]), { count: 0, gross: 0, refunds: 0, revenue: 0, average: 0, processing: 0, delivered: 0 });
});

test('the published archive contains eight full returns and reconciles net order value', () => {
  const counts = Object.fromEntries(orderStatuses.map(status => [status, orders.filter(o => o.status === status).length]));
  assert.deepEqual(counts, { Processing: 4, Packed: 4, Shipped: 26, Delivered: 732, Cancelled: 27, Returned: 8 });
  const returned = orders.filter(o => o.status === 'Returned');
  assert.equal(returned.reduce((sum, order) => sum + order.refund, 0), 139200);
  const { gross, refunds, revenue } = orderMetrics(orders);
  assert.deepEqual([gross, refunds, revenue], [15566600, 618900, 14947700]);
});

test('fulfillment histories contain only reached events, chronologically in each local time zone', () => {
  const normal = ['Processing', 'Packed', 'Shipped', 'Delivered', 'Returned'];
  const observed = new Set(orders.map(o => o.status));
  assert.deepEqual(observed, new Set(orderStatuses));
  const formats = new Map();
  for (const order of orders) {
    const { events, status, placedAt, deliveryDate, timeZone } = order;
    const flow = status === 'Cancelled' ? ['Processing', 'Cancelled'] : normal.slice(0, normal.indexOf(status) + 1);
    assert.deepEqual(events.map(event => event.status), flow);
    assert.equal(events[0].at, placedAt);
    assert.equal(events.at(-1).status, status);
    assert.equal(deliveryDate, events.find(e => e.status === 'Delivered')?.date ?? null);
    const reversed = status === 'Cancelled' || status === 'Returned';
    assert.equal(order.refund, reversed ? order.total : 0);
    assert.equal(order.netTotal, order.total - order.refund);
    if (!formats.has(timeZone)) {
      formats.set(timeZone, new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
    }
    for (const [i, event] of events.entries()) {
      const instant = Date.parse(event.at);
      assert.ok(instant <= archiveCutoff);
      assert.equal(formats.get(timeZone).format(instant).replace(' ', 'T'), event.at.slice(0, 19));
      assert.equal(event.date, event.at.slice(0, 10));
      if (!i) continue;
      assert.ok(instant > Date.parse(events[i - 1].at));
      assert.ok(![0, 6].includes(new Date(event.date).getUTCDay()));
    }
    if (deliveryDate) {
      let businessDays = 0;
      for (let day = Date.parse(events[0].date) + 86400000; day <= Date.parse(deliveryDate); day += 86400000) {
        if (![0, 6].includes(new Date(day).getUTCDay())) businessDays++;
      }
      assert.ok(businessDays >= 5 && businessDays <= 7);
    }
    if (status === 'Returned') {
      const daysAfterDelivery = (Date.parse(events.at(-1).date) - Date.parse(deliveryDate)) / 86400000;
      assert.ok(daysAfterDelivery > 0 && daysAfterDelivery <= 30);
    }
    if (placedAt.startsWith(reportingPeriod.end)) assert.equal(status, 'Processing');
  }
});

test('weekend orders span DST correctly and each change occurs only at its precise instant', () => {
  const returned = orders.find(order => order.status === 'Returned');
  const order = { ...returned, placedAt: '2026-10-31T21:15:00-04:00', timeZone: 'America/New_York' };
  const future = Date.parse('2027-01-01T00:00:00Z');
  const { events } = fulfillmentAt(order, future);
  assert.equal(events[1].date, '2026-11-02');
  assert.match(events[1].at, /-05:00$/);
  assert.throws(() => fulfillmentAt(order, Date.parse(order.placedAt) - 1));
  for (let i = 1; i < events.length; i++) {
    const at = Date.parse(events[i].at);
    assert.equal(fulfillmentAt(order, at - 1).status, events[i - 1].status);
    assert.equal(fulfillmentAt(order, at).status, events[i].status);
  }
  const cancelled = orders.find(entry => entry.status === 'Cancelled');
  const cancellationTime = Date.parse(cancelled.events.at(-1).at);
  assert.equal(fulfillmentAt(cancelled, cancellationTime - 1).refund, 0);
  assert.equal(fulfillmentAt(cancelled, cancellationTime).netTotal, 0);
  assert.equal(fulfillmentAt(cancelled, future).deliveryDate, null);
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
  assert.equal(validatePeriod('2026-06-10', '2026-12-02'), '');
  const lateJune9 = { placedAt: '2026-06-09T23:59:59-07:00' };
  const earlyJune10 = { placedAt: '2026-06-10T00:00:00-04:00' };
  assert.ok(Date.parse(lateJune9.placedAt) > Date.parse(earlyJune10.placedAt));
  assert.deepEqual(ordersInPeriod([lateJune9, earlyJune10], reportingPeriod), [earlyJune10]);
  assert.equal(validatePeriod('2026-10-31', '2026-10-31'), '');
  for (const [start, end] of [['2026-06-09','2026-06-10'], ['2026-11-01','2026-12-09'], ['2026-11-02','2026-11-01'], ['', '2026-11-01'], ['2026-11-31','2026-11-01']]) assert.ok(validatePeriod(start, end));
  const period = { start: '2026-10-31', end: '2026-11-01' };
  const selected = ordersInPeriod(orders, period);
  assert.deepEqual(new Set(selected.map(o => o.placedAt.slice(0,10))), new Set([period.start, period.end]));
  assert.equal(orderMetrics(selected).count, selected.length);
  assert.equal(weeklyActivity(orders, period).reduce((sum,w)=>sum+w.count,0), selected.length);
  assert.deepEqual(ordersInPeriod(orders, reportingPeriod), orders);
  assert.equal(weeklyActivity([], period).reduce((sum,w)=>sum+w.count,0), 0);
});

test('customer pagination covers every account once and finance totals reconcile', () => {
  const count = new Set(orders.map(order => order.email)).size;
  const emails = [];
  const spending = new Map();
  const latest = new Map();
  const orderCounts = new Map();
  for (const order of orders) {
    spending.set(order.email, (spending.get(order.email) ?? 0) + order.netTotal);
    orderCounts.set(order.email, (orderCounts.get(order.email) ?? 0) + 1);
    if (!latest.has(order.email) || Date.parse(order.placedAt) >= Date.parse(latest.get(order.email).placedAt)) latest.set(order.email, order);
  }
  for (let p = 1; p <= Math.ceil(count / 20); p++) {
    const page = renderAdminSection('customers', new URLSearchParams({ page: p }));
    const rows = page.matchAll(/<tr><th scope="row">([^<]+)<\/th>\s*<td>([^<]+)<\/td><td>([^<]+)<\/td><td>(\d+)<\/td>\s*<td>([^<]+)<\/td><td><a href="#orders\?order=([^"]+)"[^>]*>[^<]+<\/a><\/td><\/tr>/g);
    for (const row of rows) {
      const [, customer, email, location, orderCount, netPaid, latestId] = row;
      const expected = latest.get(email);
      assert.ok(expected);
      emails.push(email);
      assert.equal(customer, expected.customer);
      assert.equal(location, `${expected.city}, ${expected.state}`);
      assert.equal(Number(orderCount), orderCounts.get(email));
      assert.equal(netPaid, money(spending.get(email)));
      assert.equal(latestId, expected.id);
    }
    assert.doesNotMatch(page, /Shopper \d{4}/);
  }
  assert.equal(emails.length, count);
  assert.equal(new Set(emails).size, count);
  const finance = renderAdminSection('finances');
  const periodRows = finance.match(/<tbody>([\s\S]+)<\/tbody>/)[1];
  const monthNames = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const months = [...new Set(orders.map(order => order.placedAt.slice(0, 7)))].sort().reverse();
  const displayed = [...periodRows.matchAll(/<tr><th scope="row">([^<]+)<\/th>([\s\S]*?)<\/tr>/g)];
  assert.equal(displayed.length, months.length);
  for (const [i, month] of months.entries()) {
    const source = orders.filter(order => order.placedAt.startsWith(month));
    const cells = [...displayed[i][2].matchAll(/<td>([^<]+)<\/td>/g)].map(match => match[1]);
    assert.equal(displayed[i][1], monthNames.format(new Date(month + '-01')));
    assert.deepEqual(cells, [String(source.length), ...['subtotal', 'shipping', 'total', 'refund', 'netTotal']
      .map(key => money(source.reduce((sum, order) => sum + order[key], 0)))]);
  }
  const totalRow = finance.match(/<tfoot>([\s\S]+)<\/tfoot>/)[1];
  for (const key of ['subtotal', 'shipping', 'total', 'refund', 'netTotal']) {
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
