import { historicalProducts as products } from './historical-catalog.js';
import { createOrderReference } from './order-reference.js';
import { archiveCutoff as cutoff, fulfillmentAt } from './fulfillment.js';
export { orderStatuses } from './fulfillment.js';

// Public gym addresses keep delivery locations searchable and consistent with their time zones.
export const deliveryLocations = [
  { company: 'Planet Fitness — Slaughter Lane', timeZone: 'America/Chicago', street: '1807 W Slaughter Ln', city: 'Austin', state: 'TX', zip: '78748', source: 'https://www.planetfitness.com/gyms/austin-slaughter-lane-tx/' },
  { company: 'Hollywood Fitness', timeZone: 'America/Los_Angeles', street: '5223 NE Sandy Blvd', city: 'Portland', state: 'OR', zip: '97213', source: 'https://hollywoodfitness.net/' },
  { company: 'Planet Fitness — Central Ave', timeZone: 'America/New_York', street: '5404 Central Ave', city: 'Charlotte', state: 'NC', zip: '28212', source: 'https://www.planetfitness.com/gyms/charlotte-central-ave-nc/' },
  { company: 'Rigar Performance', timeZone: 'America/Denver', street: '2240 S Delaware St', city: 'Denver', state: 'CO', zip: '80223', source: 'https://rigarperformance.com/' },
  { company: 'Planet Fitness — Euclid Ave', timeZone: 'America/Los_Angeles', street: '1725 Euclid Ave', city: 'San Diego', state: 'CA', zip: '92105', source: 'https://www.planetfitness.com/gyms/san-diego-euclid-ave-ca/' },
  { company: 'Planet Fitness — E. Six Forks Rd', timeZone: 'America/New_York', street: '404 E Six Forks Rd', city: 'Raleigh', state: 'NC', zip: '27609', source: 'https://www.planetfitness.com/gyms/raleigh-e-six-forks-rd-nc/' },
  { company: 'Planet Fitness — Charlotte Pike', timeZone: 'America/Chicago', street: '5708 Charlotte Pike', city: 'Nashville', state: 'TN', zip: '37209', source: 'https://www.planetfitness.com/gyms/nashville-charlotte-pike-tn/' },
  { company: 'Planet Fitness — Indianola Ave', timeZone: 'America/New_York', street: '3614 Indianola Ave', city: 'Columbus', state: 'OH', zip: '43214', source: 'https://www.planetfitness.com/gyms/columbus-indianola-ave-oh/' },
  { company: 'Ballard Barbell and Boxing Club', timeZone: 'America/Los_Angeles', street: '1107 NW 54th St', city: 'Seattle', state: 'WA', zip: '98107', source: 'https://www.ballardboxing.com/' },
  { company: 'Planet Fitness — Minnehaha', timeZone: 'America/Chicago', street: '2852 26th Ave S', city: 'Minneapolis', state: 'MN', zip: '55406', source: 'https://www.planetfitness.com/gyms/minneapolis-minnehaha-mn/' },
  { company: 'Camelback Village Racquet & Health Club', timeZone: 'America/Phoenix', street: '4444 E Camelback Rd', city: 'Phoenix', state: 'AZ', zip: '85018', source: 'https://villageclubs.com/locations/find-your-club/' },
  { company: 'Planet Fitness — Kirkwood', timeZone: 'America/New_York', street: '1599 Memorial Dr SE', city: 'Atlanta', state: 'GA', zip: '30317', source: 'https://www.planetfitness.com/gyms/atlanta-kirkwood-ga/' },
  { company: 'Trophy Fitness — Downtown Dallas', timeZone: 'America/Chicago', street: '1700 Pacific Ave #200', city: 'Dallas', state: 'TX', zip: '75201', source: 'https://trophyfitness.com/dallas-downtown/' },
  { company: 'Planet Fitness — Stockton Blvd', timeZone: 'America/Los_Angeles', street: '5138 Stockton Blvd', city: 'Sacramento', state: 'CA', zip: '95820', source: 'https://www.planetfitness.com/gyms/sacramento-stockton-blvd-ca/' },
  { company: 'Planet Fitness — Salt Lake City', timeZone: 'America/Denver', street: '175 E 400 S Ste 100', city: 'Salt Lake City', state: 'UT', zip: '84111', source: 'https://www.planetfitness.com/gyms/salt-lake-city-ut/' },
  { company: 'Planet Fitness — Jamaica Plain', timeZone: 'America/New_York', street: '3525 Washington St', city: 'Boston', state: 'MA', zip: '02130', source: 'https://www.planetfitness.com/gyms/boston-jamaica-plain-ma/' }
];

const dayMs = 86400000;
// Replaying the earlier order stream preserves order IDs,
// repeat-customer history and reporting totals.
const seedStart = Date.UTC(2026, 5, 1);
const previousCutoff = Date.parse('2026-12-02T16:30:00+08:00');
const start = '2026-06-10';
const end = '2026-12-08';
export const reportingPeriod = { start, end, days: (Date.parse(end) - Date.parse(start)) / dayMs + 1 };
const offsetFormatters = new Map(deliveryLocations.map(({ timeZone }) => [
  timeZone,
  new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
]));
const firstNames = 'Alex Aaron Adrian Aisha Alicia Amanda Amber Andrea Andrew Angela Anthony Antonio Ashley Audrey Austin Ava Benjamin Brandon Brian Brianna Brooke Caleb Cameron Carlos Caroline Casey Cassandra Catherine Charles Charlotte Chloe Christian Christopher Claire Colin Connor Daniel David Deborah Denise Derek Diana Dominic Dylan Elena Elizabeth Ella Emily Emma Eric Erica Ethan Eva Evan Faith Felix Fiona Frank Gabrielle Gabriel Gavin Grace Gregory Hannah Harper Hazel Henry Holly Ian Isaac Isabella Jack Jacob James Jasmine Jason Jeffrey Jennifer Jessica Jordan Joseph Joshua Julia Justin Katherine Kayla Kevin Kyle Laura Lauren Leah Liam Lillian Lily Logan Lucas Lucy Luke Madeline Maria Mark Mary Mason Matthew Maya Megan Michael Michelle Miguel Morgan Naomi Natalie Nathan Nicholas Nicole Noah Olivia Omar Oscar Owen Paige Patricia Patrick Paul Peter Philip Quinn Rachel Rebecca Riley Robert Ryan Samantha Samuel Sara Scott Sean Sebastian Sofia Sophia Stephanie Steven Susan Taylor Thomas Timothy Tobias Tyler Vanessa Victor Victoria Vincent Wesley William Xavier Yvonne Zachary Zoe'.split(' ');
const lastNames = 'Adams Allen Alvarez Anderson Andrews Armstrong Bailey Baker Barnes Bell Bennett Brooks Brown Bryant Burke Butler Campbell Carlson Carter Castillo Chambers Chavez Chen Clark Coleman Collins Cooper Cox Crawford Cruz Daniels Davis Dawson Diaz Dixon Douglas Duncan Dunn Edwards Elliott Ellis Evans Ferguson Fisher Fleming Flores Fletcher Ford Foster Fox Franklin Freeman Garcia Gardner Garrett Gibson Gilbert Gill Gomez Gonzalez Gordon Grant Gray Green Greene Griffin Gutierrez Hall Hamilton Hansen Hanson Harper Harris Harrison Hart Harvey Hayes Henderson Henry Hernandez Hicks Higgins Hill Hoffman Holland Holmes Holt Hopkins Horton Howard Hudson Hughes Hunt Hunter Irving Jackson Jacobs Jenkins Jensen Johnson Johnston Jones Jordan Keller Kelly Kennedy Khan Kim King Kirk Knight Lambert Lane Larson Lawrence Lawson Lee Leonard Lewis Li Liu Long Lopez Lucas Lynch Marshall Martin Martinez Mason Matthews McCarthy McDonald McGee McKinney Medina Mejia Mendoza Meyer Miller Mills Miranda Mitchell Molina Montgomery Moore Morales Morgan Morris Morrison Morse Morton Moss Mueller Mullins Murphy Murray Myers Nash Navarro Neal Nelson Newman Newton Nguyen Nichols Nicholson Norman Norris Norton Nunez O’Brien O’Connor Oliver Olson Ortega Ortiz Osborne Owen Owens Palmer Park Parker Parsons Patel Patterson Paul Payne Pearson Peck Pena Pennington Perez Perkins Perry Peters Peterson Phillips Pierce Porter Powell Powers Pratt Price Quinn Ramirez Ramos Randall Ray Reed Reeves Reid Reyes Reynolds Rhodes Rice Richards Richardson Riley Rios Rivera Roberts Robertson Robinson Rodgers Rodriguez Rogers Romero Rose Ross Roth Rowe Roy Ruiz Russell Ryan Salazar Sanchez Sanders Sandoval Santos Saunders Schmidt Schneider Schultz Scott Sears Shaw Shelton Sherman Silva Simmons Simpson Sims Singh Smith Snyder Soto Spencer Stanley Steele Stein Stephens Stephenson Stevens Stewart Stone Stout Stuart Sullivan Sutton Swanson Sweeney Taylor Terry Thomas Thompson Thornton Todd Torres Tran Tucker Turner Tyler Underwood Valdez Valencia Vargas Vasquez Vaughn Vega Velasquez Wagner Walker Wallace Walsh Walters Walton Ward Warner Warren Washington Watson Watts Weaver Webb Weber Webster Weeks Welch Wells West Wheeler White Whitaker Wilcox Wiley Wilkins Williams Williamson Wilson Winters Wong Wood Woods Woodard Woods Wright Wyatt Yang Yates York Young Zamora Zhang Zimmerman'.split(' ');
const emailDomains = ['gmail.com', 'outlook.com', 'yahoo.com', 'icloud.com'];
const normalizeName = value => value.toLowerCase().replace(/[^a-z]/g, '');

// A fixed seed keeps order IDs and reporting totals consistent between visits.
function generateArchive(seed = 20261202) {
  let randomState = seed >>> 0;
  let profileState = (seed ^ 0x9e3779b9) >>> 0;
  const random = () => ((randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0) / 4294967296);
  const profileRandom = () => ((profileState = (Math.imul(profileState, 1664525) + 1013904223) >>> 0) / 4294967296);
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  const profileInteger = (min, max) => min + Math.floor(profileRandom() * (max - min + 1));
  const pick = values => values[integer(0, values.length - 1)];
  const profilePick = values => values[profileInteger(0, values.length - 1)];
  const weighted = (values, weights) => {
    let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
    return values.find((_, index) => (draw -= weights[index]) < 0) ?? values.at(-1);
  };
  const history = new Map();
  const result = [];
  const usedNames = new Set();
  const usedEmails = new Set();
  let customerIndex = 0;
  const newCustomer = availableLocations => {
    customerIndex++;
    let first;
    let last;
    let customer;
    do {
      first = profilePick(firstNames);
      last = profilePick(lastNames);
      customer = `${first} ${last}`;
    } while (usedNames.has(customer));
    usedNames.add(customer);
    const location = pick(availableLocations);
    const given = normalizeName(first);
    const surname = normalizeName(last);
    const handle = profilePick([
      `${given}.${surname}`, `${given[0]}${surname}`, `${given}${surname}`,
      `${given[0]}.${surname}`, `${given}_${surname}`, `${given}.${surname}${profileInteger(10, 99)}`
    ]);
    const domain = profilePick(emailDomains);
    let email = `${handle}@${domain}`;
    let suffix = 2;
    while (usedEmails.has(email)) email = `${handle}${suffix++}@${domain}`;
    usedEmails.add(email);
    return { customer, email, company: location.company, street: location.street, city: location.city, state: location.state, zip: location.zip, timeZone: location.timeZone };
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
      const windowCutoff = dateText <= '2026-12-02' ? previousCutoff : cutoff;
      const availableSeconds = Math.floor((windowCutoff - midnight) / 1000);
      if (availableSeconds > 1) localWindows.set(timeZone, { offset, availableSeconds });
    }
    const availableLocations = deliveryLocations.filter(location => localWindows.has(location.timeZone));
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
  return { orders: ordersInPeriod(result, reportingPeriod) };
}

export function generateOrders(seed) {
  return generateArchive(seed).orders;
}
const { orders } = generateArchive();
export { orders };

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
  return source.filter(order => (month === 'all' || order.placedAt.startsWith(month)) && (status === 'All' || order.status === status) && [order.id, order.customer, order.email, order.company, order.street, order.city, order.state, order.zip, ...order.items.flatMap(item => [item.name, item.variant])].join(' ').toLowerCase().includes(query))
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
