import { orders, orderStatuses, shopperLabel, reportingPeriod, ordersInPeriod, validatePeriod, pageNumbers, filterOrders, orderMetrics, weeklyActivity, localOrderTime, localOrderDate } from './admin-data.js';
import { money, escapeHTML as esc } from './data.js';
import { renderAdminProducts } from './admin-products.js';
import { renderAdminSection } from './admin-sections.js';
import { orderReport } from './admin-print.js';
import { archiveCutoff } from './fulfillment.js';

const state = { search: '', month: 'all', status: 'All', sort: 'newest', page: 1 };
let selectedPeriod = reportingPeriod;
let scopedOrders = orders;
const printReport = document.getElementById('order-print');
document.getElementById('print-orders').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', () => {
  if (document.getElementById('orders-workspace').hidden) return;
  const cutoff = new Date(archiveCutoff).toISOString().slice(0, 16).replace('T', ' ');
  printReport.innerHTML = orderReport(filterOrders(scopedOrders, state), selectedPeriod, state, cutoff);
  document.body.classList.add('printing-orders');
});
window.addEventListener('afterprint', () => {
  document.body.classList.remove('printing-orders');
  printReport.replaceChildren();
});
const pageSize = 15;
const dialog = document.querySelector('#order-dialog');
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});
const shortDate = value => dateFormat.format(new Date(value));
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const chart = document.querySelector('#activity-chart');
let weeks = [];
let chartWidth = 0;
const paths = {
  box: '<path d="m4 7 8-4 8 4v11l-8 4-8-4V7Zm0 0 8 4 8-4M12 11v11M8 5l8 4"/>',
  value: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01"/>',
  average: '<path d="M4 18V9m8 9V4m8 14v-6M2 21h20"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  arrow: '<path d="m9 5 7 7-7 7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]}</svg>`;
const badge = status => `<span class="status-badge ${status.toLowerCase()}"><i aria-hidden="true"></i>${status}</span>`;
const initials = name => name.split(' ').map(part => part[0]).join('');

function renderOverview() {
  const metrics = orderMetrics(scopedOrders);
  const monthKeys = [...new Set(scopedOrders.map(order => order.placedAt.slice(0, 7)))].sort().reverse();
  document.querySelector('#month-filter').innerHTML = '<option value="all">All months in period</option>' + monthKeys.map(month => `<option value="${month}">${monthFormat.format(new Date(month + '-01'))}</option>`).join('');
  document.querySelector('#reporting-period').textContent = `${shortDate(selectedPeriod.start)} – ${shortDate(selectedPeriod.end)}`;
  const cards = [
    { title: 'Total orders', value: metrics.count, icon: 'box' },
    { title: 'Net order value', value: money(metrics.revenue), icon: 'value', note: `Average ${money(metrics.average)} per order` },
    { title: 'Refunds', value: money(metrics.refunds), icon: 'average' },
    { title: 'Awaiting shipment', value: scopedOrders.filter(order => ['Processing', 'Packed'].includes(order.status)).length, icon: 'box' },
  ];
  document.querySelector('#metrics').innerHTML = cards.map(card => `<article class="metric"><div class="metric-label"><h2>${card.title}</h2><span>${icon(card.icon)}</span></div><strong>${card.value}</strong>${card.note ? `<p>${card.note}</p>` : ''}</article>`).join('');
  weeks = weeklyActivity(scopedOrders, selectedPeriod);
  renderChart();
}

function renderChart() {
  chartWidth = Math.max(240, Math.round(chart.getBoundingClientRect().width));
  const peak = Math.max(...weeks.map(week => week.count));
  const ceiling = Math.max(4, Math.ceil(peak / 4) * 4);
  const slot = (chartWidth - 58) / weeks.length;
  const step = Math.max(1, Math.ceil(57 / slot));
  const barWidth = Math.min(48, slot * 0.64);
  const peakLabel = document.querySelector('#peak-label');
  if (peakLabel) peakLabel.textContent = `Peak week · ${peak} orders`;
  const grid = [0, 1, 2, 3, 4].map(level => {
    const y = 101 - level * 21;
    return `<line x1="28" y1="${y}" x2="${chartWidth - 10}" y2="${y}" stroke="var(--chart-grid)" stroke-dasharray="3 4"/>
      <text x="2" y="${y + 4}" fill="var(--chart-label)" font-size="11">${level * ceiling / 4}</text>`;
  }).join('');
  const bars = weeks.map((week, index) => {
    const height = week.count / ceiling * 84;
    const center = 31 + (index + 0.5) * slot;
    const last = weeks.length - 1;
    const showDate = index === last || (index % step === 0 && last - index >= step);
    const showValue = slot >= 25 || (week.count === peak && peak > 0);
    return `<g><title>${week.range}: ${week.count} orders</title>
      <rect x="${center - barWidth / 2}" y="${101 - height}" width="${barWidth}" height="${height}" rx="2" fill="var(${week.count === peak ? '--chart-peak' : '--chart-bar'})"/>
      ${showValue ? `<text x="${center}" y="${96 - height}" text-anchor="middle" fill="var(--chart-label)" font-size="11">${week.count}</text>` : ''}
      ${showDate ? `<text x="${center}" y="122" text-anchor="middle" fill="var(--chart-label)" font-size="11">${week.label}</text>` : ''}</g>`;
  }).join('');
  chart.innerHTML = `<svg viewBox="0 0 ${chartWidth} 130" role="img" aria-labelledby="chart-title" aria-describedby="chart-desc">
    <title id="chart-title">Weekly orders, ${shortDate(selectedPeriod.start)} to ${shortDate(selectedPeriod.end)}</title>
    <desc id="chart-desc">${weeks.map(week => `${week.range}: ${week.count} orders`).join('. ')}</desc>${grid}${bars}</svg>`;
}

function renderTable() {
  const filtered = filterOrders(scopedOrders, { ...state, status: 'All' });
  const matches = state.status === 'All' ? filtered : filtered.filter(order => order.status === state.status);
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  state.page = Math.min(pageCount, Math.max(1, state.page));
  const start = (state.page - 1) * pageSize;
  document.querySelector('#orders-heading span').textContent = matches.length;
  document.querySelector('#status-tabs').innerHTML = ['All', ...orderStatuses].map(status => {
    const count = status === 'All' ? filtered.length : filtered.filter(order => order.status === status).length;
    return `<button type="button" data-status="${status}" aria-pressed="${status === state.status}" class="status-tab ${status === state.status ? 'selected' : ''}">${status === 'All' ? 'All orders' : status}<span>${count}</span></button>`;
  }).join('');
  document.querySelector('#order-rows').innerHTML = matches.slice(start, start + pageSize).map(order => {
    const [item, ...otherLines] = order.items;
    const otherUnits = otherLines.reduce((sum, line) => sum + line.quantity, 0);
    return `<tr>
      <td class="order-id"><button type="button" data-order="${order.id}" aria-label="View order ${order.id}">${order.id}</button></td>
      <td><div class="product-cell"><img src="assets/${item.image}" alt="" width="44" height="44">
        <div><strong>${esc(item.name)}</strong><span>${esc(item.variant)} · Qty ${item.quantity}
          ${otherUnits ? `<b class="extra-items">+${otherUnits} more</b>` : ''}</span></div></div></td>
      <td class="amount">${money(order.total)}${order.refund ? '<small>Refunded</small>' : ''}</td>
      <td><div class="date-cell"><strong>${localOrderDate(order)}</strong><span>${localOrderTime(order)}</span></div></td>
      <td>${badge(order.status)}</td>
      <td><button class="detail-button" type="button" data-order="${order.id}" aria-label="Open details for ${order.id}">${icon('arrow')}</button></td>
    </tr>`;
  }).join('');
  document.querySelector('#empty-orders').hidden = matches.length > 0;
  document.querySelector('#orders .table-scroll').hidden = matches.length === 0;
  const pagination = document.querySelector('#pagination');
  const resultLabel = document.querySelector('#result-label');
  if (pageCount === 1) {
    pagination.innerHTML = '';
    resultLabel.textContent = matches.length === 1 ? '1 order' : `${matches.length} orders`;
    return;
  }
  resultLabel.textContent = `Showing ${start + 1}–${Math.min(start + pageSize, matches.length)} of ${matches.length} orders`;
  pagination.innerHTML = `<button type="button" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>${pageNumbers(state.page, pageCount).map(page => page === '…' ? '<span class="page-gap" aria-hidden="true">…</span>' : `<button type="button" data-page="${page}" ${state.page === page ? 'aria-current="page"' : ''} aria-label="Page ${page}">${page}</button>`).join('')}<button type="button" data-page="${state.page + 1}" ${state.page === pageCount ? 'disabled' : ''} aria-label="Next page">›</button>`;
}

function showDetails(id) {
  const order = orders.find(item => item.id === id);
  if (!order) return;
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const lines = order.items.map(item => `<article>
    <img src="assets/${item.image}" alt="" width="64" height="64">
    <div><strong><a class="module-backlink" href="#products?product=${encodeURIComponent(item.id)}">${esc(item.name)}</a></strong><span>${esc(item.variant)}</span>
      <small>Qty ${item.quantity} × ${money(item.unitPrice)}</small></div>
    <b>${money(item.unitPrice * item.quantity)}</b></article>`).join('');
  document.querySelector('#order-detail').innerHTML = `
    <div class="detail-heading"><h2 id="detail-title">${order.id}</h2>
      <button class="close-button" type="button" data-close aria-label="Close order details">${icon('close')}</button></div>
    <div class="detail-body"><div class="detail-meta">
      <time datetime="${order.placedAt}">${localOrderDate(order)} · ${localOrderTime(order)}</time>
      ${badge(order.status)}</div>
    <h3 class="detail-section-title">Items <span>${units}</span></h3>
    <div class="detail-items">${lines}</div>
    <div class="detail-totals"><div><span>Subtotal</span><strong>${money(order.subtotal)}</strong></div>
      <div><span>Standard shipping</span><strong>${money(order.shipping)}</strong></div>
      <div class="total"><span>Order total</span><strong>${money(order.total)} <small>USD</small></strong></div>
      ${order.refund ? `<div><span>Refund</span><strong>−${money(order.refund)}</strong></div>
      <div class="total"><span>Net order value</span><strong>${money(order.netTotal)} <small>USD</small></strong></div>` : ''}</div>
    <section class="detail-history"><h3 class="detail-section-title">Order history</h3><ol>
      ${order.events.map(event => {
        const local = { placedAt: event.at, timeZone: order.timeZone };
        return `<li><strong>${esc(event.status)}</strong><time datetime="${esc(event.at)}">${localOrderDate(local)} · ${localOrderTime(local)}</time></li>`;
      }).join('')}
    </ol></section>
    <div class="detail-customer"><span class="customer-avatar" aria-hidden="true">${initials(order.customer)}</span>
      <div><strong>${esc(order.customer)}</strong><span>${esc(shopperLabel(order.email))} · ${esc(order.email)}</span></div></div>
    <div class="detail-address"><h3>Delivery address</h3><p>${esc(order.street)}<br>
      ${esc(order.city)}, ${esc(order.state)} ${esc(order.zip)}<br>${esc(order.country)}</p></div></div>`;
  dialog.showModal();
}


const rangeForm = document.querySelector('#date-range-form');
const rangePanel = document.querySelector('#date-range-panel');
const rangeTrigger = document.querySelector('#date-range-trigger');
document.querySelector('#available-period').textContent = `${shortDate(reportingPeriod.start)} – ${shortDate(reportingPeriod.end)}`;
for (const field of [rangeForm.elements.start, rangeForm.elements.end]) {
  field.min = reportingPeriod.start;
  field.max = reportingPeriod.end;
}
function closeRange() { rangePanel.hidden = true; rangeTrigger.setAttribute('aria-expanded', 'false'); }
rangeTrigger.addEventListener('click', () => {
  const open = rangePanel.hidden;
  rangePanel.hidden = !open;
  rangeTrigger.setAttribute('aria-expanded', String(open));
  if (open) {
    rangeForm.elements.start.value = selectedPeriod.start;
    rangeForm.elements.end.value = selectedPeriod.end;
    document.querySelector('#date-range-error').textContent = '';
    rangeForm.elements.start.focus();
  }
});
function applyPeriod(start, end) {
  selectedPeriod = { start, end };
  scopedOrders = ordersInPeriod(orders, selectedPeriod);
  state.page = 1;
  state.month = 'all';
  renderOverview();
  renderTable();
  closeRange();
  rangeTrigger.focus();
}
rangeForm.addEventListener('submit', event => {
  event.preventDefault();
  const start = rangeForm.elements.start.value;
  const end = rangeForm.elements.end.value;
  const error = validatePeriod(start, end);
  document.querySelector('#date-range-error').textContent = error;
  if (!error) applyPeriod(start, end);
});
document.querySelector('#reset-date-range').addEventListener('click', () => applyPeriod(reportingPeriod.start, reportingPeriod.end));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !rangePanel.hidden) { closeRange(); rangeTrigger.focus(); } });
document.addEventListener('click', event => { if (!event.target.closest('.date-range-control')) closeRange(); });

document.querySelector('#order-search').addEventListener('input', event => { state.search = event.target.value; state.page = 1; renderTable(); });
document.querySelector('#month-filter').addEventListener('change', event => { state.month = event.target.value; state.page = 1; renderTable(); });
document.querySelector('#order-sort').addEventListener('change', event => { state.sort = event.target.value; state.page = 1; renderTable(); });
document.querySelector('#reset-filters').addEventListener('click', () => {
  Object.assign(state, { search: '', month: 'all', status: 'All', sort: 'newest', page: 1 });
  document.querySelector('#order-search').value = '';
  document.querySelector('#month-filter').value = 'all';
  document.querySelector('#order-sort').value = 'newest';
  renderTable();
  document.querySelector('#order-search').focus();
});
document.addEventListener('click', event => {
  const orderButton = event.target.closest('[data-order]');
  if (orderButton) showDetails(orderButton.dataset.order);
  if (event.target.closest('[data-close]')) dialog.close();
  const tab = event.target.closest('[data-status]');
  if (tab) {
    state.status = tab.dataset.status; state.page = 1; renderTable();
    document.querySelector(`[data-status="${state.status}"]`).focus({ preventScroll: true });
  }
  const pageButton = event.target.closest('[data-page]');
  if (pageButton && !pageButton.disabled) {
    state.page = Number(pageButton.dataset.page); renderTable();
    document.querySelector(`#pagination [data-page="${state.page}"][aria-current]`).focus({ preventScroll: true });
  }
});
function syncNavigation() {
  if (dialog.open) dialog.close();
  const links = [...document.querySelectorAll('[data-section]')];
  const [fragment, query] = location.hash.slice(1).split('?');
  const current = links.find(link => link.dataset.section === fragment) || links.find(link => link.hash === '#orders');
  const section = current.dataset.section;
  const params = new URLSearchParams(query);
  const inWorkspace = ['overview', 'orders', 'activity'].includes(section);
  const module = document.querySelector('#module-view');
  const workspace = document.querySelector('#orders-workspace');
  const returning = workspace.hidden;
  workspace.hidden = !inWorkspace;
  module.hidden = inWorkspace;
  if (!inWorkspace) {
    module.innerHTML = section === 'products' ? renderAdminProducts(params) : renderAdminSection(section, params);
    module.querySelector('h1')?.setAttribute('tabindex', '-1');
    module.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else if (returning) {
    document.getElementById(section)?.scrollIntoView();
  }
  const title = inWorkspace ? 'Orders' : module.querySelector('h1')?.textContent || 'Store';
  document.title = title.startsWith('GYMALKO ') ? `${title} · Admin` : `${title} · GYMALKO Admin`;
  for (const link of links) {
    link.classList.toggle('active', link === current);
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', syncNavigation);
document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#workspace').focus();
});
dialog.addEventListener('click', event => {
  if (event.target.closest('a[href^="#products"]')) { dialog.close(); return; }
  const rect = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
});
renderOverview();
renderTable();
document.querySelector('.nav-count').textContent = orders.length;
syncNavigation();
new ResizeObserver(() => {
  if (Math.max(240, Math.round(chart.getBoundingClientRect().width)) !== chartWidth) renderChart();
}).observe(chart);
