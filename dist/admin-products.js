import { products, productById, money, escapeHTML as esc } from './data.js';
import { getProductHistory } from './admin-product-history.js';

function productURL(id, tab = 'purchases', page = 1) {
  return '#products?' + new URLSearchParams({ product: id, tab, page: String(page) });
}

function catalogView() {
  const rows = products.map(product => {
    const history = getProductHistory(product.id);
    const title = esc(product.name);
    return `<tr>
      <td><a class="catalog-product" href="${productURL(product.id)}">
        <img src="assets/${product.image}" width="40" height="40" alt="">${title}</a></td>
      <td>${money(product.price)}</td><td>${history.purchases.length}</td><td>${history.units}</td>
      <td><a href="${productURL(product.id, 'ratings')}" aria-label="Ratings for ${title}">${history.ratings.length}</a></td>
      <td><a href="${productURL(product.id, 'reviews')}" aria-label="Written reviews for ${title}">${history.reviews.length}</a></td>
      <td>${history.rating === null ? '—' : history.rating.toFixed(1)}</td>
    </tr>`;
  }).join('');
  return `<header class="page-heading"><div><h1>Products</h1><p>${products.length} products · USD. Purchase counts exclude cancelled and returned orders.</p></div></header>
    <section class="section-panel"><div class="table-scroll" role="region" aria-label="Product history" tabindex="0">
      <table class="section-table"><thead><tr><th>Product</th><th>Default price</th><th>Purchases</th><th>Net units</th><th>Ratings</th><th>Written reviews</th><th>Avg. rating</th></tr></thead>
      <tbody>${rows}</tbody></table></div></section>`;
}

export function renderAdminProducts(params) {
  const id = params.get('product');
  if (!id) return catalogView();
  const product = productById(id);
  if (!product) return '<h1>Product not found</h1><a class="module-back" href="#products">Back to products</a>';
  const history = getProductHistory(id);
  const selected = params.get('tab');
  const tab = ['reviews', 'ratings'].includes(selected) ? selected : 'purchases';
  const feedback = tab !== 'purchases';
  const records = history[tab];
  const pageCount = Math.max(1, Math.ceil(records.length / 12));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.get('page'), 10) || 1));
  const offset = (page - 1) * 12;
  const rows = records.slice(offset, offset + 12).map(record => {
    const order = `<a class="order-link" href="#orders?order=${encodeURIComponent(record.orderId)}">${esc(record.orderId)}</a>`;
    return `<tr><td>${esc(record.date)}</td><td>${order}</td><td>${esc(record.customer)}</td><td>${esc(record.variant)}</td>
      ${feedback ? `<td>${esc(record.deliveryDate)}</td><td>${record.rating} / 5</td><td>${record.body ? esc(record.body) : '—'}</td>`
        : `<td>${esc(record.status)}</td><td>${record.quantity}</td><td>${money(record.unitPrice)}</td><td>${money(record.quantity * record.unitPrice)}</td>`}</tr>`;
  }).join('');
  const columns = feedback ? ['Rating date', 'Order', 'Buyer', 'Variant', 'Delivered', 'Rating', 'Written review'] : ['Order date', 'Order', 'Buyer', 'Variant', 'Status', 'Quantity', 'Unit price paid', 'Line total'];
  return `<a class="module-back" href="#products">Back to products</a>
    <header class="page-heading"><div><h1>${esc(product.name)}</h1><p>${history.units} net units · Purchase counts exclude cancelled and returned orders.</p></div>
      <a class="module-link" href="index.html#/product/${id}">View product</a></header>
    <section class="section-panel">
      <nav class="module-tabs" aria-label="Product records">
        <a href="${productURL(id)}" ${!feedback ? 'aria-current="page"' : ''}>Purchases (${history.purchases.length})</a>
        <a href="${productURL(id, 'ratings')}" ${tab === 'ratings' ? 'aria-current="page"' : ''}>Ratings (${history.ratings.length})</a>
        <a href="${productURL(id, 'reviews')}" ${tab === 'reviews' ? 'aria-current="page"' : ''}>Written reviews (${history.reviews.length})</a>
      </nav>
      ${records.length ? `<div class="table-scroll" role="region" aria-label="${tab}" tabindex="0"><table class="section-table"><thead><tr>
        ${columns.map(column => `<th scope="col">${column}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`
        : `<p class="section-empty">No ${tab} for this product.</p>`}
      ${pageCount > 1 ? `<nav class="section-pager" aria-label="Product record pages">
        ${page > 1 ? `<a href="${productURL(id, tab, page - 1)}">Previous</a>` : ''}
        <span>Page ${page} of ${pageCount}</span>
        ${page < pageCount ? `<a href="${productURL(id, tab, page + 1)}">Next</a>` : ''}
      </nav>` : ''}
    </section>`;
}
