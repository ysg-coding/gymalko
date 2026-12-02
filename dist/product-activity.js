import { escapeHTML as esc, money } from './data.js';
import { getProductHistory } from './product-history.js';
import { amazonComparison } from './amazon-ratings.js';

const pageSize = 3;
const formatDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'
});

function localDate(isoDate) {
  return '<time datetime="' + esc(isoDate) + '">' +
    formatDate.format(new Date(isoDate + 'T00:00:00Z')) + '</time>';
}

function purchasesTable(records) {
  return '<table class="purchase-records"><caption class="visually-hidden">Purchase records for this product</caption>' +
    '<thead><tr><th scope="col">Date &amp; order</th><th scope="col">Option &amp; status</th><th scope="col">Qty</th><th scope="col">Unit price</th></tr></thead>' +
    '<tbody>' + records.map(record => '<tr><td>' + localDate(record.date) +
      '<span class="record-ref">' + esc(record.orderId) + '</span></td>' +
      '<td>' + esc(record.variant) + '<span class="record-status">' + esc(record.status) +
      '</span></td><td>' + record.quantity + '</td>' +
      '<td>' + money(record.unitPrice) + '</td></tr>').join('') + '</tbody></table>';
}

function reviewsList(records) {
  return '<ul class="review-records">' + records.map(review =>
    '<li><div class="review-byline"><strong>' + esc(review.buyer) + '</strong>' +
      '<span class="review-score" aria-label="' + review.rating + ' out of 5 stars">' +
      '<span aria-hidden="true">★</span> ' + review.rating + '/5</span></div>' +
      '<p>' + esc(review.body) + '</p><div class="review-reference">' +
      'Reviewed ' + localDate(review.date) + ' · ' + esc(review.variant) + '<br>Delivered ' +
      localDate(review.deliveryDate) + ' · Order ' + esc(review.orderId) +
      '</div></li>').join('') + '</ul>';
}

function recordsPage(records, kind, page) {
  if (!records.length) return '<p class="activity-empty">No ' + kind + ' available.</p>';
  const count = Math.ceil(records.length / pageSize);
  const first = (page - 1) * pageSize;
  const visible = records.slice(first, first + pageSize);
  const list = kind === 'purchases' ? purchasesTable(visible) : reviewsList(visible);
  const pages = count === 1 ? '' :
    '<div class="activity-paging" role="group" aria-label="' + kind + ' pagination">' +
    '<button type="button" data-activity-page="' + (page - 1) + '" aria-label="Previous ' + kind +
    '" ' + (page === 1 ? 'disabled' : '') + '>Previous</button>' +
    '<span role="status">Page ' + page + ' of ' + count + '</span>' +
    '<button type="button" data-activity-page="' + (page + 1) + '" aria-label="Next ' + kind +
    '" ' + (page === count ? 'disabled' : '') + '>Next</button></div>';
  return list + pages;
}

function panel(productId, kind, title, records, countLabel = records.length) {
  return '<section class="activity-panel" data-activity-product="' + esc(productId) +
    '" data-activity-kind="' + kind + '" aria-labelledby="activity-' + kind + '">' +
    '<h3 id="activity-' + kind + '">' + title + ' <span>' + countLabel + '</span></h3>' +
    '<div class="activity-results">' + recordsPage(records, kind, 1) + '</div></section>';
}

export function productActivity(productId, history) {
  const purchases = history.purchases.length;
  const count = purchases + (purchases === 1 ? ' order' : ' orders') + ' · ' +
    history.units + (history.units === 1 ? ' unit' : ' units');
  return '<section class="product-activity" aria-labelledby="activity-title">' +
    '<div class="activity-heading"><h2 id="activity-title" tabindex="-1" aria-describedby="activity-source">Purchases and reviews</h2>' +
    '<p id="activity-source">Illustrative order history and reviews. The average includes star-only ratings and written reviews from delivered sample orders. Purchases exclude cancellations and returns. Unit prices are in USD at purchase.</p></div>' +
    '<div class="activity-columns">' +
    panel(productId, 'purchases', 'Purchase history', history.purchases, count) +
    panel(productId, 'reviews', 'Customer feedback', history.reviews, history.ratingCount + ' ratings · ' + history.reviews.length + ' written reviews') +
    '</div>' + amazonComparison(productId) + '</section>';
}

// Product pages are replaced by the hash router. Delegate pagination so each
// panel keeps its own current page and all controls also work after navigation.
if (typeof document !== 'undefined') {
  document.addEventListener('click', event => {
    const control = event.target.closest('[data-activity-page]');
    if (!control || control.disabled) return;
    const panel = control.closest('[data-activity-product]');
    const kind = panel.dataset.activityKind;
    const records = getProductHistory(panel.dataset.activityProduct)[kind];
    const page = Number(control.dataset.activityPage);
    if (!Number.isInteger(page) || page < 1 || page > Math.ceil(records.length / pageSize)) return;
    const label = control.getAttribute('aria-label');
    const results = panel.querySelector('.activity-results');
    results.innerHTML = recordsPage(records, kind, page);
    const buttons = [...results.querySelectorAll('button:not(:disabled)')];
    const focusTarget = buttons.find(button => button.getAttribute('aria-label') === label) || buttons[0];
    focusTarget?.focus({ preventScroll: true });
  });
}
