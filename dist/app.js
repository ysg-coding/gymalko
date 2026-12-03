import { products, productById, defaultVariant, money, escapeHTML as esc } from './data.js';
import { addItem, setQuantity, sanitizeCart, totals, createOrder, restoreOrder } from './store.js';
import { homePage, shopPage, productPage, aboutPage, contactPage, cartPage, checkoutPage, confirmationPage, notFoundPage } from './pages.js';
import { productCard, cartLines, emptyCart, icon, buttonLink, summary } from './components.js';
import { loginPage, registerPage, initAccount } from './account.js';

const main = document.querySelector('#main');
const dialog = document.querySelector('#cart-dialog');
const navigation = document.querySelector('.header nav');
const menuTrigger = document.querySelector('[data-action="menu"]');
const CART_KEY = 'gymalko.cart.v1';
const ORDER_KEY = 'gymalko.order.v1';
let storageAvailable = true;
function storedCart(fallback) {
  if (!storageAvailable) return fallback;
  let raw;
  try { raw = localStorage.getItem(CART_KEY); }
  catch { storageAvailable = false; return fallback; }
  try { return sanitizeCart(JSON.parse(raw)); }
  catch { return []; }
}
let cart = storedCart([]);
let lastOrder = null;
let toastTimer;
let ordering = false;
try {
  const saved = JSON.parse(sessionStorage.getItem(ORDER_KEY));
  lastOrder = restoreOrder(saved);
  if (saved && !lastOrder) sessionStorage.removeItem(ORDER_KEY);
  if (lastOrder && JSON.stringify(lastOrder) !== JSON.stringify(saved)) {
    sessionStorage.setItem(ORDER_KEY, JSON.stringify(lastOrder));
  }
} catch { /* Session receipt is optional. */ }

function notify(message) {
  const el = document.querySelector('#toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.classList.add('visible');
  toastTimer = setTimeout(() => el.classList.remove('visible'), 3600);
}
function updateBadge() {
  const count = totals(cart).count;
  document.querySelector('#bag-count').textContent = count;
  document.querySelector('[data-action="open-cart"]').setAttribute('aria-label', `Open shopping bag, ${count} ${count === 1 ? 'item' : 'items'}`);
}
function mutateCart(update) {
  function apply() {
    const next = update(storedCart(cart));
    if (storageAvailable) {
      try {
        if (next.length) localStorage.setItem(CART_KEY, JSON.stringify(next));
        else localStorage.removeItem(CART_KEY);
      } catch {
        storageAvailable = false;
        notify('Your bag is available for this visit. Browser storage is unavailable.');
      }
    }
    changeCart(next);
  }
  // Serialize read-modify-write operations from different tabs on the same origin.
  return navigator.locks ? navigator.locks.request(CART_KEY, apply) : apply();
}
function closeCart() { if (dialog.open) dialog.close(); }
function renderDrawer() {
  const t = totals(cart);
  document.querySelector('#cart-content').innerHTML = `<div class="drawer-heading"><h2 id="cart-title">YOUR BAG <span>(${t.count})</span></h2><button class="icon-button" data-action="close-cart" aria-label="Close shopping bag">${icon('close')}</button></div>${cart.length ? `<div class="shipping-progress"><p>${icon('truck')} Flat-rate shipping: <strong>${money(t.shipping)}</strong></p></div><div class="drawer-lines">${cartLines(cart)}</div><div class="drawer-bottom"><div class="summary-row"><span>Subtotal</span><strong>${money(t.subtotal)}</strong></div><p>Flat-rate shipping of $7.00 is added at checkout.</p>${buttonLink('#/checkout', 'Continue to checkout', 'full')}<a class="view-bag" href="#/cart">View your bag</a></div>` : `<div class="drawer-empty">${emptyCart()}</div>`}`;
}
function openCart() { renderDrawer(); if (!dialog.open) dialog.showModal(); }
function setNavigationOpen(open) {
  navigation.classList.toggle('open', open);
  menuTrigger.setAttribute('aria-expanded', String(open));
  menuTrigger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
}
function currentRoute() {
  const hash = location.hash.slice(1) || '/';
  const [path, query = ''] = hash.split('?');
  return { path, params: new URLSearchParams(query) };
}
function focusReviews() {
  const { path, params } = currentRoute();
  if (!path.startsWith('/product/') || params.get('section') !== 'reviews') return false;
  const heading = document.getElementById('activity-title');
  if (!heading) return false;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: 'start', behavior: 'instant' });
  return true;
}
function render({ focus = true } = {}) {
  closeCart();
  const { path, params } = currentRoute();
  setNavigationOpen(false);
  let page;
  let title;
  if (path === '/') { page = homePage(); title = 'Home gym equipment'; }
  else if (path === '/shop') { page = shopPage(params); title = 'Shop strength equipment'; }
  else if (path.startsWith('/product/')) {
    const p = productById(path.slice('/product/'.length));
    page = p ? productPage(p) : notFoundPage(); title = p?.name || 'Product not found';
  }
  else if (path === '/about') { page = aboutPage(); title = 'Our story'; }
  else if (path === '/contact') { page = contactPage(params); title = 'Contact us'; }
  else if (path === '/login') { page = loginPage(); title = 'Log in'; }
  else if (path === '/register') { page = registerPage(); title = 'Create account'; }
  else if (path === '/cart') { page = cartPage(cart); title = 'Your bag'; }
  else if (path === '/checkout') { page = checkoutPage(cart); title = 'Checkout'; }
  else if (path === '/confirmation') { page = confirmationPage(lastOrder); title = 'Order confirmation'; }
  else { page = notFoundPage(); title = 'Page not found'; }
  main.innerHTML = page;
  document.title = title.startsWith('GYMALKO ') ? title : `GYMALKO — ${title}`;
  document.querySelectorAll('[data-nav]').forEach(link => {
    const active = link.dataset.nav === (path === '/' ? 'home' : path.startsWith('/product/') ? 'shop' : path.slice(1));
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  if (path === '/shop') {
    const sort = params.get('sort');
    if (['low', 'high', 'name'].includes(sort)) document.querySelector('#catalog-sort').value = sort;
    refreshCatalog(false);
    if (params.has('search')) document.querySelector('#catalog-search').focus({ preventScroll: true });
  }
  if (path === '/checkout' && cart.length) document.querySelector('#shipping-cost').textContent = money(totals(cart).shipping);
  updateBadge();
  if (!focusReviews() && focus) {
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!(path === '/shop' && params.has('search'))) main.focus({ preventScroll: true });
  }
}
function refreshCatalog(updateURL = true) {
  const results = document.querySelector('#catalog-results');
  if (!results) return;
  const query = document.querySelector('#catalog-search').value.trim().toLowerCase();
  const category = results.dataset.category;
  const sort = document.querySelector('#catalog-sort').value;
  let matches = products.filter(p => (category === 'All equipment' || category === p.category) && `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(query));
  if (sort === 'low') matches.sort((a, b) => a.price - b.price);
  if (sort === 'high') matches.sort((a, b) => b.price - a.price);
  if (sort === 'name') matches.sort((a, b) => a.name.localeCompare(b.name));
  results.innerHTML = matches.length ? matches.map(productCard).join('') : `<div class="no-results"><h2>NO PRODUCTS FOUND</h2><p>Try “dumbbells”, “bench” or explore all equipment.</p><button class="button outline" data-action="reset-filters">Clear filters</button></div>`;
  document.querySelector('#result-count').textContent = `${matches.length} ${matches.length === 1 ? 'product' : 'products'}${query ? ` for “${query}”` : ''}`;
  if (updateURL) {
    const params = new URLSearchParams();
    if (category !== 'All equipment') params.set('category', category);
    if (query) params.set('search', document.querySelector('#catalog-search').value.trim());
    if (sort !== 'featured') params.set('sort', sort);
    history.replaceState(null, '', `#/shop${params.size ? '?' + params : ''}`);
  }
}
function changeCart(nextCart) {
  if (JSON.stringify(nextCart) === JSON.stringify(cart)) return;
  const wasOpen = dialog.open;
  const active = document.activeElement;
  const focusKey = active?.dataset?.key;
  const focusLabel = active?.getAttribute('aria-label');
  const route = currentRoute().path;
  const position = window.scrollY;
  cart = nextCart;
  updateBadge();
  if (route === '/cart') main.innerHTML = cartPage(cart);
  if (route === '/checkout') {
    const preview = document.querySelector('.checkout-summary');
    if (cart.length && preview) {
      preview.innerHTML = `<div class="checkout-preview">${cartLines(cart, true)}</div>${summary(cart, false)}`;
    } else {
      main.innerHTML = checkoutPage(cart);
      if (cart.length) document.querySelector('#shipping-cost').textContent = money(totals(cart).shipping);
    }
  }
  if (wasOpen) {
    renderDrawer();
    const candidates = [...dialog.querySelectorAll('button[data-key]')];
    (candidates.find(el => el.dataset.key === focusKey && el.getAttribute('aria-label') === focusLabel && !el.disabled) || dialog.querySelector('[data-action="close-cart"]')).focus({ preventScroll: true });
  }
  else if (route === '/cart' || (route === '/checkout' && !active?.isConnected)) {
    const candidates = [...main.querySelectorAll('button[data-key]')];
    (candidates.find(el => el.dataset.key === focusKey && el.getAttribute('aria-label') === focusLabel && !el.disabled) || candidates[0] || main).focus({ preventScroll: true });
    window.scrollTo({ top: position, behavior: 'instant' });
  }
}

document.addEventListener('click', async event => {
  const skip = event.target.closest('.skip-link');
  if (skip) { event.preventDefault(); main.focus(); return; }
  const anchor = event.target.closest('a[href^="#/"]');
  if (anchor && dialog.open) closeCart();
  if (anchor?.hash === location.hash) {
    if (navigation.classList.contains('open') && navigation.contains(anchor)) main.focus({ preventScroll: true });
    setNavigationOpen(false);
    if (focusReviews()) event.preventDefault();
  }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (action === 'open-cart') openCart();
  if (action === 'close-cart') closeCart();
  if (action === 'menu') {
    setNavigationOpen(!navigation.classList.contains('open'));
  }
  if (action === 'quick-add') {
    try { await mutateCart(current => addItem(current, target.dataset.id, target.dataset.variant, 1)); openCart(); }
    catch (error) { notify(error.message); }
  }
  if (action === 'cart-quantity') {
    await mutateCart(current => {
      const line = current.find(item => item.key === target.dataset.key);
      return line ? setQuantity(current, line.key, line.quantity + Number(target.dataset.delta)) : current;
    });
  }
  if (action === 'remove') { await mutateCart(current => setQuantity(current, target.dataset.key, 0)); notify('Item removed from your bag.'); }
  if (action === 'category' || action === 'reset-filters') {
    const category = action === 'reset-filters' ? 'All equipment' : target.dataset.category;
    document.querySelector('#catalog-results').dataset.category = category;
    document.querySelectorAll('.filter-tab').forEach(el => { el.classList.toggle('active', el.dataset.category === category); el.setAttribute('aria-pressed', String(el.dataset.category === category)); });
    if (action === 'reset-filters') {
      document.querySelector('#catalog-search').value = '';
      document.querySelector('#catalog-sort').value = 'featured';
    }
    refreshCatalog();
  }
  if (action === 'product-quantity') {
    const input = document.querySelector('#product-quantity');
    input.value = Math.max(1, Math.min(20, (Number(input.value) || 1) + Number(target.dataset.delta)));
  }
  if (action === 'gallery') {
    const img = document.querySelector('#detail-image');
    img.src = `assets/${target.dataset.image}`; img.alt = target.dataset.caption;
    document.querySelectorAll('.gallery-thumb').forEach(el => { el.classList.toggle('selected', el === target); el.setAttribute('aria-pressed', String(el === target)); });
  }
});
dialog.addEventListener('click', event => { if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) closeCart(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    if (navigation.contains(document.activeElement)) menuTrigger.focus({ preventScroll: true });
    setNavigationOpen(false);
  }
});
document.addEventListener('input', event => {
  if (event.target.id === 'catalog-search') refreshCatalog();
  if (event.target.matches('input,textarea')) event.target.setCustomValidity('');
});
document.addEventListener('change', event => {
  if (event.target.id === 'catalog-sort') refreshCatalog();
  if (event.target.name === 'variant') {
    const p = productById(document.querySelector('#product-form').dataset.id);
    document.querySelector('#detail-price').textContent = money(Number(event.target.dataset.price));
    document.querySelector('#detail-compare').textContent = p.compare && event.target.value === defaultVariant(p) ? money(p.compare) : '';
  }
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!['product-form', 'contact-form', 'checkout-form'].includes(form.id)) return;
  event.preventDefault();
  for (const input of form.querySelectorAll('input[required],textarea[required]')) {
    if (['checkbox', 'radio'].includes(input.type)) continue;
    const value = input.value.trim();
    if (!value) { input.setCustomValidity('Please fill out this field.'); input.reportValidity(); return; }
    if (input.minLength > 0 && value.length < input.minLength) {
      input.setCustomValidity(`Enter at least ${input.minLength} characters, excluding leading and trailing spaces.`);
      input.reportValidity();
      return;
    }
  }
  if (!form.reportValidity()) return;
  if (form.id === 'product-form') {
    const data = new FormData(form);
    try { await mutateCart(current => addItem(current, form.dataset.id, data.get('variant'), Number(data.get('quantity')))); openCart(); }
    catch (error) { notify(error.message); }
  }
  if (form.id === 'contact-form') {
    const data = new FormData(form);
    const subject = 'GYMALKO inquiry — ' + data.get('topic');
    const body = data.get('message').trim() + '\r\n\r\n' + data.get('name').trim() + '\r\n' + data.get('email').trim();
    const mailto = 'mailto:info@gymalko.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    form.hidden = true;
    const success = document.querySelector('#contact-success');
    success.hidden = false;
    success.innerHTML = `<div class="success-icon">${icon('check')}</div><h3 tabindex="-1">Inquiry prepared</h3><p>Open your email app to send this message to GYMALKO.</p><a class="button" href="${esc(mailto)}">Open email app</a> <button class="button outline" type="button" id="another-message">Start another inquiry</button>`;
    success.querySelector('h3').focus();
    document.querySelector('#another-message').addEventListener('click', () => { success.hidden = true; form.hidden = false; form.reset(); form.querySelector('input').focus(); });
  }
  if (form.id === 'checkout-form') {
    if (ordering) return;
    try {
      ordering = true;
      const reviewed = JSON.stringify(cart);
      let submitted = false;
      await mutateCart(current => {
        if (JSON.stringify(current) !== reviewed) return current;
        lastOrder = createOrder(current);
        submitted = true;
        return [];
      });
      if (!submitted) {
        notify('Your bag changed in another tab. Review the updated items before checking out.');
        return;
      }
      try { sessionStorage.setItem(ORDER_KEY, JSON.stringify(lastOrder)); } catch { /* In-memory receipt remains available. */ }
      location.hash = '/confirmation';
    } catch (error) { notify(error.message); }
    finally { ordering = false; }
  }
});
window.addEventListener('hashchange', () => render());
window.addEventListener('storage', event => {
  if (event.key === CART_KEY || event.key === null) {
    changeCart(storedCart(cart));
  }
});

// Optional WebMCP integration uses the exact same cart action as the visible UI.
const context = document.modelContext;
if (context?.registerTool) {
  const lifecycle = new AbortController();
  window.addEventListener('pagehide', () => lifecycle.abort(), { once: true });
  try {
    Promise.resolve(context.registerTool({
      name: 'add_equipment_to_bag', title: 'Add equipment to bag',
      description: 'Add a GYMALKO catalog product and its exact variant to this browser’s local demonstration shopping bag. Opens the bag; does not place an order.',
      inputSchema: { type: 'object', properties: { productId: { type: 'string', enum: products.map(p => p.id) }, variant: { type: 'string' }, quantity: { type: 'integer', minimum: 1, maximum: 20 } }, required: ['productId', 'variant', 'quantity'], additionalProperties: false },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      async execute(input) {
        if (!input || typeof input !== 'object' || !Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) throw new Error('Quantity must be an integer between 1 and 20.');
        await mutateCart(current => addItem(current, input.productId, input.variant, input.quantity)); openCart();
        return { itemCount: totals(cart).count, subtotal: totals(cart).subtotal, currency: 'USD', unit: 'cents' };
      }
    }, { signal: lifecycle.signal })).catch(() => {});
  } catch { /* Browsers without supported WebMCP continue with the normal UI. */ }
}
initAccount();
render({ focus: false });
