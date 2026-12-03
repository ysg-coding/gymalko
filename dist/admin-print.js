import { money, escapeHTML as esc } from './data.js';
import { orderStatuses } from './admin-data.js';

const amounts = [
  ['Items', 'subtotal'], ['Shipping', 'shipping'], ['Gross', 'total'],
  ['Refund', 'refund'], ['Net', 'netTotal']
];

function orderGroup(order) {
  const rows = order.items.map(item => `<tr><td>${esc(item.name)}<br><span>${esc(item.variant)}</span></td>
    <td>${item.quantity}</td><td>${money(item.unitPrice)}</td><td>${money(item.quantity * item.unitPrice)}</td></tr>`).join('');
  const totals = amounts.map(([label, key]) => `<span>${label} <b>${money(order[key])}</b></span>`).join('');
  return `<tbody><tr class="report-order"><td colspan="4"><b>${esc(order.id)}</b>
    · ${esc(order.placedAt.replace('T', ' '))} · ${esc(order.status)}</td></tr>${rows}
    <tr class="report-settlement"><td colspan="4">${totals}</td></tr></tbody>`;
}

export function orderReport(orders, period, filters, cutoff) {
  const summary = amounts.map(([label, key]) => `<div>${label}<strong>${money(orders.reduce((sum, o) => sum + o[key], 0))}</strong></div>`).join('');
  const counts = orderStatuses.map(s => s + ' ' + orders.filter(o => o.status === s).length).join(' · ');
  return `<h1>GYMALKO order register</h1><p><b>Illustrative order archive</b> · Snapshot ${esc(cutoff)} UTC</p>
    <p>Period ${esc(period.start)} to ${esc(period.end)} · Month ${esc(filters.month)} · Status ${esc(filters.status)}
    · Search ${esc(filters.search.trim() || 'none')} · ${filters.sort === 'oldest' ? 'Oldest' : 'Newest'} first</p>
    <p><b>${orders.length} matching orders</b> · ${counts}</p><div class="report-summary">${summary}</div>
    <p>Amounts in USD. Order times include the local UTC offset. Refunds are deducted from gross to calculate net.</p>
    <p>This report uses simulated transactions. For a real transaction review, attach original order, payment or shipping records.</p>
    ${orders.length ? `<table><colgroup><col style="width:61%"><col style="width:9%"><col style="width:15%"><col style="width:15%"></colgroup>
      <thead><tr><th>Product / configuration</th><th>Qty</th><th>Unit price</th><th>Line total</th></tr></thead>
      ${orders.map(orderGroup).join('')}</table>` : '<p>No orders match these filters.</p>'}`;
}
