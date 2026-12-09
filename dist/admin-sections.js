import { orders, pageNumbers, localOrderDate } from './admin-data.js';
import { products, productById, money, escapeHTML as esc } from './data.js';

const customerAccounts = new Map();
const months = new Map();
for (const order of orders) {
  const account = customerAccounts.get(order.email) ?? { count: 0, total: 0, latest: order };
  account.count++;
  account.total += order.netTotal;
  if (Date.parse(order.placedAt) >= Date.parse(account.latest.placedAt)) account.latest = order;
  customerAccounts.set(order.email, account);

  const month = order.placedAt.slice(0, 7);
  const ledger = months.get(month) ?? { count: 0, subtotal: 0, shipping: 0, total: 0, refund: 0, netTotal: 0 };
  ledger.count++;
  ledger.subtotal += order.subtotal;
  ledger.shipping += order.shipping;
  ledger.total += order.total;
  ledger.refund += order.refund;
  ledger.netTotal += order.netTotal;
  months.set(month, ledger);
}
const customers = [...customerAccounts.values()].sort((left, right) =>
  Date.parse(right.latest.placedAt) - Date.parse(left.latest.placedAt) || left.latest.customer.localeCompare(right.latest.customer));

function header(title, note = '') {
  return `<header class="section-head"><h1>${title}</h1>${note ? `<p>${note}</p>` : ''}</header>`;
}

function table(caption, columns, rows, footer = '') {
  return `<div class="table-scroll" tabindex="0" role="region" aria-label="${caption}">
    <table class="section-table"><caption class="sr-only">${caption}</caption>
      <thead><tr>${columns.map(title => `<th scope="col">${title}</th>`).join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody>${footer}</table></div>`;
}

function customerDirectory(params) {
  const pageSize = 20;
  const pageCount = Math.ceil(customers.length / pageSize);
  const requested = Number(params.get('page'));
  const page = Number.isInteger(requested) ? Math.max(1, Math.min(pageCount, requested)) : 1;
  const start = (page - 1) * pageSize;
  const stop = Math.min(start + pageSize, customers.length);
  const rows = customers.slice(start, stop).map(({ count, total, latest }) => `
    <tr><th scope="row">${esc(latest.customer)}</th>
      <td>${esc(latest.email)}</td><td>${esc(latest.city)}, ${esc(latest.state)}</td><td>${count}</td>
      <td>${money(total)}</td><td><a href="#orders?order=${encodeURIComponent(latest.id)}" aria-label="View order ${latest.id}">${localOrderDate(latest)}</a></td></tr>`);
  const href = page => `#customers?page=${page}`;
  const pages = pageNumbers(page, pageCount).map(p => p === '…'
    ? '<span aria-hidden="true">…</span>'
    : `<a href="${href(p)}" aria-label="Page ${p}"${p === page ? ' aria-current="page"' : ''}>${p}</a>`);
  if (page > 1) pages.unshift(`<a href="${href(page - 1)}" aria-label="Previous page">‹</a>`);
  if (page < pageCount) pages.push(`<a href="${href(page + 1)}" aria-label="Next page">›</a>`);
  return `${header('Customers', `${customers.length} customers · Most recent order first`)}
    <section class="section-panel">
      ${table('Historical customers', ['Customer', 'Email', 'Location', 'Orders', 'Net paid', 'Last order'], rows)}
      <div class="table-footer"><span>Showing ${start + 1}–${stop} of ${customers.length}</span>
        <nav class="section-pager" aria-label="Customer pagination">${pages.join('')}</nav></div>
    </section>`;
}

function finances() {
  const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const totals = { count: 0, subtotal: 0, shipping: 0, total: 0, refund: 0, netTotal: 0 };
  const cells = entry => `<td>${entry.count}</td><td>${money(entry.subtotal)}</td>
    <td>${money(entry.shipping)}</td><td>${money(entry.total)}</td>
    <td>${money(entry.refund)}</td><td>${money(entry.netTotal)}</td>`;
  const rows = [...months.keys()].sort().reverse().map(month => {
    const entry = months.get(month);
    for (const key of Object.keys(totals)) totals[key] += entry[key];
    const label = monthFormat.format(new Date(month + '-01'));
    return `<tr><th scope="row">${label}</th>${cells(entry)}</tr>`;
  });
  const footer = `<tfoot><tr><th scope="row">Total</th>${cells(totals)}</tr></tfoot>`;
  return `${header('Finances', 'By original order month, including refunds through the archive cutoff · USD')}
    <section class="section-panel">
      ${table('Monthly order amounts', ['Month', 'Orders', 'Merchandise', 'Shipping', 'Gross total', 'Refunds', 'Net paid'], rows, footer)}
    </section>`;
}

function discounts() {
  const rows = products.filter(product => product.contents).map(bundle => {
    const components = bundle.contents.map(([part, quantity]) => ({ product: productById(part), quantity }));
    const separately = bundle.compare;
    const listed = components.map(({ product, quantity }) => `${quantity} × ${esc(product.name)}`).join('<br>');
    return `<tr><th scope="row"><a href="#products?product=${bundle.id}">${esc(bundle.name)}</a></th>
      <td>${listed}</td><td>${money(separately)}</td><td>${money(bundle.price)}</td>
      <td>${money(Math.max(0, separately - bundle.price))}</td></tr>`;
  });
  return `${header('Discounts', 'Bundle savings at current storefront prices · USD')}
    <section class="section-panel">
      ${table('Current bundle savings', ['Bundle', 'Included equipment', 'Bought separately', 'Bundle price', 'Savings'], rows)}
    </section>`;
}

export function renderAdminSection(section, params = new URLSearchParams()) {
  switch (section) {
    case 'customers': return customerDirectory(params);
    case 'finances': return finances();
    case 'discounts': return discounts();
    case 'marketing':
      return `${header('Marketing')}<section class="section-panel section-empty"><h2>No campaigns</h2></section>`;
    case 'blog':
      return `${header('Blog')}<section class="section-panel section-empty"><h2>No published posts</h2>
        <p><a href="index.html#/about">Read the GYMALKO brand story</a></p></section>`;
    default: return '';
  }
}
