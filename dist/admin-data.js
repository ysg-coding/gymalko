import { historicalProducts as products } from './historical-catalog.js';
import { createOrderReference } from './order-reference.js';
import { archiveCutoff as cutoff, fulfillmentAt } from './fulfillment.js';
export { orderStatuses } from './fulfillment.js';

// Fictional customer profiles use U.S. time zones for local order dates.
const locations = [
  {
    "timeZone": "America/Chicago",
    "street": "10 Example Lane",
    "city": "Austin",
    "state": "TX",
    "zip": "78748"
  },
  {
    "timeZone": "America/Los_Angeles",
    "street": "22 Example Terrace",
    "city": "Portland",
    "state": "OR",
    "zip": "97230"
  },
  {
    "timeZone": "America/New_York",
    "street": "33 Example Drive",
    "city": "Charlotte",
    "state": "NC",
    "zip": "28212"
  },
  {
    "timeZone": "America/Denver",
    "street": "48 Example Way",
    "city": "Denver",
    "state": "CO",
    "zip": "80223"
  },
  {
    "timeZone": "America/Los_Angeles",
    "street": "57 Example Avenue",
    "city": "San Diego",
    "state": "CA",
    "zip": "92105"
  },
  {
    "timeZone": "America/New_York",
    "street": "60 Example Court",
    "city": "Raleigh",
    "state": "NC",
    "zip": "27609"
  },
  {
    "timeZone": "America/Chicago",
    "street": "77 Example Street",
    "city": "Nashville",
    "state": "TN",
    "zip": "37209"
  },
  {
    "timeZone": "America/New_York",
    "street": "82 Example Circle",
    "city": "Columbus",
    "state": "OH",
    "zip": "43214"
  },
  {
    "timeZone": "America/Los_Angeles",
    "street": "95 Example Loop",
    "city": "Seattle",
    "state": "WA",
    "zip": "98107"
  },
  {
    "timeZone": "America/Chicago",
    "street": "108 Example Road",
    "city": "Minneapolis",
    "state": "MN",
    "zip": "55406"
  },
  {
    "timeZone": "America/Phoenix",
    "street": "119 Example Trail",
    "city": "Phoenix",
    "state": "AZ",
    "zip": "85018"
  },
  {
    "timeZone": "America/New_York",
    "street": "126 Example Crescent",
    "city": "Atlanta",
    "state": "GA",
    "zip": "30317"
  },
  {
    "timeZone": "America/Chicago",
    "street": "138 Example Alley",
    "city": "Dallas",
    "state": "TX",
    "zip": "75226"
  },
  {
    "timeZone": "America/Los_Angeles",
    "street": "140 Example Square",
    "city": "Sacramento",
    "state": "CA",
    "zip": "95820"
  },
  {
    "timeZone": "America/Denver",
    "street": "154 Example Place",
    "city": "Salt Lake City",
    "state": "UT",
    "zip": "84111"
  },
  {
    "timeZone": "America/New_York",
    "street": "168 Example Boulevard",
    "city": "Boston",
    "state": "MA",
    "zip": "02130"
  }
];

const dayMs = 86400000;
// Replaying the original stream before the reporting window preserves order IDs,
// repeat-customer history and the published shopper numbers.
const seedStart = Date.UTC(2026, 5, 1);
const start = '2026-06-10';
const end = '2026-12-02';
export const reportingPeriod = { start, end, days: (Date.parse(end) - Date.parse(start)) / dayMs + 1 };
const offsetFormatters = new Map(locations.map(({ timeZone }) => [
  timeZone,
  new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
]));
const firstNames = 'Alex Brandon Catherine David Erica Frank Gabrielle Hannah Isaac Jessica Kevin Lauren Matthew Natalie Oscar Patricia Quentin Robert Stephanie Thomas Vanessa Wesley Yvonne Zachary'.split(' ');
const lastNames = 'Adams Baker Chen Davis Edwards Flores Garcia Harris Irving Johnson Khan Lewis Martinez Nelson Ortiz Patel Quinn Robinson Scott Turner Underwood Walker Young Zhang'.split(' ');

// A fixed seed makes this a reproducible local dataset, never a live sales feed.
function generateArchive(seed = 20261202) {
  let randomState = seed >>> 0;
  const random = () => ((randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0) / 4294967296);
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = values => values[integer(0, values.length - 1)];
  const weighted = (values, weights) => {
    let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
    return values.find((_, index) => (draw -= weights[index]) < 0) ?? values.at(-1);
  };
  const history = new Map();
  const result = [];
  let customerIndex = 0;
  const newCustomer = availableLocations => {
    const index = customerIndex++;
    const first = firstNames[index % firstNames.length];
    const last = lastNames[(Math.floor(index / firstNames.length) + (index % firstNames.length) * 7) % lastNames.length];
    const location = pick(availableLocations);
    const handle = `${first}.${last}.${index + 1}`.toLowerCase();
    return { customer: `${first} ${last}`, email: `${handle}@example.com`, street: location.street, city: location.city, state: location.state, zip: location.zip, timeZone: location.timeZone };
  };
  const item = (product, priorItem) => {
    const priorIndex = product.variants.findIndex(variant => variant.name === priorItem?.variant);
    const variant = priorIndex < 0
      ? pick(product.variants)
      : product.variants[Math.min(priorIndex + 1, product.variants.length - 1)];
    const quantity = random() < 0.22 ? integer(2, 3) : 1;
    return { id: product.id, name: product.name, image: product.image, variant: variant.name, unitPrice: variant.price, quantity };
  };
  const shoppingBag = previous => {
    const priorItem = previous && random() < 0.45 ? pick(previous.items) : null;
    const selection = random() < 0.65 ? products.slice(0, 4) : products;
    const product = products.find(candidate => candidate.id === priorItem?.id) || pick(selection);
    const items = [item(product, priorItem)];
    const otherProducts = products.filter(candidate => candidate.id !== product.id);
    if (otherProducts.length && random() < 0.17) items.push(item(pick(otherProducts)));
    return items;
  };
  const seedDays = (Date.parse(end) - seedStart) / dayMs + 1;
  for (let day = 0; day < seedDays; day++) {
    const date = new Date(seedStart + day * dayMs);
    const dateText = date.toISOString().slice(0, 10);
    const weekday = date.getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    const monthEdge = date.getUTCDate() <= 3 || date.getUTCDate() >= 28;
    const lift = (weekend ? 1.6 : weekday === 2 || weekday === 3 ? -0.5 : 0) + (monthEdge ? 1.2 : 0) + Math.sin(day / 8) * 0.6;
    const count = weighted([3, 4, 5, 6], [25 - lift * 6, 32 - lift * 3, 27 + lift * 3, 16 + lift * 6]);
    const localWindows = new Map();
    for (const [timeZone, formatter] of offsetFormatters) {
      // The regular buying hours are after the U.S. autumn clock change.
      const part = formatter.formatToParts(new Date(dateText + 'T18:00:00Z')).find(part => part.type === 'timeZoneName');
      const hours = Number(part.value.replace('GMT', ''));
      const offset = (hours < 0 ? '-' : '+') + String(Math.abs(hours)).padStart(2, '0') + ':00';
      const midnight = Date.parse(`${dateText}T00:00:00${offset}`);
      const availableSeconds = Math.floor((cutoff - midnight) / 1000);
      if (availableSeconds > 1) localWindows.set(timeZone, { offset, availableSeconds });
    }
    const availableLocations = locations.filter(location => localWindows.has(location.timeZone));
    const daily = [];
    while (daily.length < count) {
      const returning = [...history.values()].filter(entry => day - entry.day >= 14 && localWindows.has(entry.profile.timeZone));
      const prior = returning.length && random() < 0.32 ? pick(returning) : null;
      const customer = prior ? prior.profile : newCustomer(availableLocations);
      const band = weighted(weekend ? [[9, 12], [13, 17], [18, 22]] : [[7, 10], [11, 13], [14, 17], [18, 22]], weekend ? [30, 25, 45] : [7, 23, 12, 58]);
      const { offset, availableSeconds } = localWindows.get(customer.timeZone);
      const seconds = availableSeconds < 86400
        ? integer(1, availableSeconds - 1)
        : integer(...band) * 3600 + integer(0, 59) * 60 + integer(0, 59);
      const time = new Date(seconds * 1000).toISOString().slice(11, 19);
      const placedAt = `${dateText}T${time}${offset}`;
      const items = shoppingBag(prior?.order);
      const subtotal = items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
      const profile = customer;
      const order = { ...profile, id: createOrderReference(Date.parse(placedAt), integer(0, 36 ** 4 - 1).toString(36).padStart(4, '0')), placedAt, country: 'United States', items, subtotal, shipping: 700, total: subtotal + 700 };
      daily.push(order);
      history.set(customer.email, { profile: customer, day, order });
    }
    for (const order of daily) Object.assign(order, fulfillmentAt(order));
    result.push(...daily);
  }
  result.sort((a, b) => Date.parse(a.placedAt) - Date.parse(b.placedAt));
  const originalLabels = new Map([...new Set(result.map(order => order.email))]
    .map((email, index) => [email, 'Shopper ' + String(index + 1).padStart(4, '0')]));
  const orders = ordersInPeriod(result, reportingPeriod);
  const shopperLabels = new Map(orders.map(order => [order.email, originalLabels.get(order.email)]));
  return { orders, shopperLabels };
}

export function generateOrders(seed) {
  return generateArchive(seed).orders;
}
const { orders, shopperLabels } = generateArchive();
export { orders };
export const shopperLabel = email => shopperLabels.get(email);

export function pageNumbers(page, count) {
  const pages = [...new Set([1, count, page - 1, page, page + 1])].filter(value => value >= 1 && value <= count).sort((a, b) => a - b);
  return pages.flatMap((value, index) => index && value - pages[index - 1] > 1 ? ['…', value] : [value]);
}

export function localOrderTime(order) {
  return new Intl.DateTimeFormat('en-US', { timeZone: order.timeZone, hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short' }).format(new Date(order.placedAt));
}
export function localOrderDate(order) {
  return new Intl.DateTimeFormat('en-US', { timeZone: order.timeZone, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(order.placedAt));
}
export function filterOrders(source, { search = '', month = 'all', status = 'All', sort = 'newest' } = {}) {
  const query = search.trim().toLowerCase();
  return source.filter(order => (month === 'all' || order.placedAt.startsWith(month)) && (status === 'All' || order.status === status) && [order.id, shopperLabel(order.email), order.customer, order.email, order.street, order.city, order.state, order.zip, ...order.items.flatMap(item => [item.name, item.variant])].join(' ').toLowerCase().includes(query))
    .sort((a, b) => (sort === 'oldest' ? 1 : -1) * (Date.parse(a.placedAt) - Date.parse(b.placedAt)));
}
export function orderMetrics(source) {
  const gross = source.reduce((sum, order) => sum + order.total, 0);
  const refunds = source.reduce((sum, order) => sum + (order.refund ?? 0), 0);
  const revenue = gross - refunds;
  return { count: source.length, gross, refunds, revenue, average: source.length ? Math.round(revenue / source.length) : 0,
    processing: source.filter(order => order.status === 'Processing').length,
    delivered: source.filter(order => order.status === 'Delivered').length };
}
export function validatePeriod(start, end) {
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!validDate(start) || !validDate(end)) return 'Choose a valid start and end date.';
  if (start > end) return 'Start date must be on or before end date.';
  if (start < reportingPeriod.start || end > reportingPeriod.end) return `Choose dates between ${reportingPeriod.start} and ${reportingPeriod.end}.`;
  return '';
}
export function ordersInPeriod(source, period) {
  return source.filter(order => order.placedAt.slice(0, 10) >= period.start && order.placedAt.slice(0, 10) <= period.end);
}
export function weeklyActivity(source, period = reportingPeriod) {
  const firstDay = Date.parse(period.start);
  const lastDay = Date.parse(period.end);
  const monday = firstDay - ((new Date(firstDay).getUTCDay() + 6) % 7) * dayMs;
  const weekMs = 7 * dayMs;
  const weekCount = Math.floor((lastDay - monday) / weekMs) + 1;
  const format = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
  const weeks = Array.from({ length: weekCount }, (_, index) => {
    const weekStart = monday + index * weekMs;
    const from = new Date(Math.max(weekStart, firstDay));
    const through = new Date(Math.min(weekStart + 6 * dayMs, lastDay));
    return { label: format.format(from), range: format.formatRange(from, through), count: 0 };
  });
  for (const order of ordersInPeriod(source, period)) {
    const localDay = Date.parse(order.placedAt.slice(0, 10));
    weeks[Math.floor((localDay - monday) / weekMs)].count++;
  }
  return weeks;
}
