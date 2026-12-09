// Snapshot is an instant; warehouse milestones use the customer's local date.
export const archiveCutoff = Date.parse('2026-12-09T10:45:00+08:00');
export const orderStatuses = Object.freeze(['Processing', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned']);
const zoneFormats = new Map();

export function stableNumber(text) {
  let hash = 2166136261;
  for (const character of text) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function offsetDay(day, count, businessDays = false) {
  const date = new Date(day + 'T00:00:00Z');
  while (count > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (!businessDays || (date.getUTCDay() !== 0 && date.getUTCDay() !== 6)) count--;
  }
  return date.toISOString().slice(0, 10);
}

function warehouseTime(day, hour, minute, timeZone) {
  if (!zoneFormats.has(timeZone)) {
    zoneFormats.set(timeZone, new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }));
  }
  // All warehouse events occur during daytime in the U.S., after any overnight DST change.
  const parts = zoneFormats.get(timeZone).formatToParts(new Date(day + 'T18:00:00Z'));
  const offset = parts.find(part => part.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  return `${day}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00${offset}`;
}

export function fulfillmentAt(order, cutoff = archiveCutoff) {
  const placed = Date.parse(order.placedAt);
  if (!Number.isFinite(placed) || !Number.isFinite(cutoff) || placed > cutoff) {
    throw new RangeError('Order must exist at the requested snapshot.');
  }
  const day = order.placedAt.slice(0, 10);
  const events = [{ status: 'Processing', date: day, at: order.placedAt }];
  const rank = step => stableNumber(order.id + '/' + step);
  function record(status, date, hour) {
    const at = warehouseTime(date, hour, rank(status) % 60, order.timeZone);
    if (Date.parse(at) <= cutoff) events.push({ status, date, at });
  }

  const firstBusinessDay = offsetDay(day, 1, true);
  const outcome = rank('outcome') % 1000;
  if (outcome < 30) {
    record('Cancelled', firstBusinessDay, 9);
  } else {
    record('Packed', firstBusinessDay, 10 + rank('packing-hour') % 4);
    record('Shipped', offsetDay(day, 2, true), 13 + rank('dispatch-hour') % 4);
    const delivery = offsetDay(day, 5 + stableNumber(order.id) % 3, true);
    record('Delivered', delivery, 10 + rank('delivery-hour') % 8);
    // Keep the low end of the original return cohort; all other shipments retain their delivery.
    if (outcome < 43) {
      const returnDay = offsetDay(delivery, 3 + rank('return-delay') % 16, true);
      record('Returned', returnDay, 11 + rank('return-hour') % 5);
    }
  }

  const status = events.at(-1).status;
  const refund = status === 'Cancelled' || status === 'Returned' ? order.total : 0;
  const deliveryDate = events.find(event => event.status === 'Delivered')?.date ?? null;
  return { status, deliveryDate, events, refund, netTotal: order.total - refund };
}
