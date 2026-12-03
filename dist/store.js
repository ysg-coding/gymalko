import { productById } from './data.js';
import { historicalProducts } from './historical-catalog.js';
import { createOrderReference } from './order-reference.js';

export const MAX_QUANTITY = 20;
export function lineInfo(id, variant) {
  const product = productById(id);
  const option = product?.variants.find(item => item.name === variant);
  if (!product || !option) throw new Error('Please choose an available product and option.');
  return { product, option, key: `${id}::${variant}` };
}
export function addItem(cart, id, variant, quantity = 1) {
  const { key } = lineInfo(id, variant);
  if (!Number.isFinite(quantity) || quantity < 1) throw new Error('Please choose a quantity from 1 to 20.');
  const next = cart.map(item => ({ ...item }));
  const existing = next.find(item => item.key === key);
  if (existing) existing.quantity = Math.min(MAX_QUANTITY, existing.quantity + Math.floor(quantity));
  else next.push({ key, id, variant, quantity: Math.min(MAX_QUANTITY, Math.floor(quantity)) });
  return next;
}
export function setQuantity(cart, key, quantity) {
  if (!Number.isInteger(quantity)) return cart;
  if (quantity <= 0) return cart.filter(item => item.key !== key);
  return cart.map(item => item.key === key ? { ...item, quantity: Math.min(MAX_QUANTITY, Math.floor(quantity)) } : item);
}
export function sanitizeCart(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 100).reduce((cart, item) => {
    try {
      if (!item || typeof item.quantity !== 'number' || item.quantity < 1) return cart;
      return addItem(cart, item.id, item.variant, item.quantity);
    } catch { return cart; }
  }, []);
}
function amounts(items, priceOf, shippingPaid) {
  const subtotal = items.reduce((sum, item) => sum + priceOf(item) * item.quantity, 0);
  const shipping = shippingPaid ?? (subtotal === 0 ? 0 : 700);
  return { subtotal, shipping, total: subtotal + shipping, count: items.reduce((sum, item) => sum + item.quantity, 0) };
}
export function totals(cart) {
  return amounts(cart, item => lineInfo(item.id, item.variant).option.price);
}
export function createOrder(cart) {
  const items = sanitizeCart(cart).map(({ id, variant, quantity }) => {
    const { product, option } = lineInfo(id, variant);
    return { id, variant, quantity, name: product.name, image: product.image, unitPrice: option.price };
  });
  if (!items.length) throw new Error('Your bag is empty. Add some equipment before placing an order.');
  const timestamp = Date.now();
  return { version: 2, id: createOrderReference(timestamp), date: new Date(timestamp).toISOString(),
    items, ...amounts(items, item => item.unitPrice) };
}

export function restoreOrder(saved) {
  if (!saved || typeof saved.id !== 'string' || !/^GA-[A-Z0-9]+-[A-Z0-9]{4}$/.test(saved.id)) return null;
  if (typeof saved.date !== 'string' || !Number.isFinite(Date.parse(saved.date))) return null;
  if (!Array.isArray(saved.items) || !saved.items.length || saved.items.length > 100) return null;
  const legacy = saved.version === undefined;
  if (!legacy && saved.version !== 2) return null;
  const items = [];
  for (const line of saved.items) {
    if (!line || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) return null;
    const { id, variant, quantity } = line;
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id) || typeof variant !== 'string' || !variant) return null;
    let { name, image, unitPrice } = line;
    if (legacy) {
      const product = historicalProducts.find(product => product.id === id);
      const option = product?.variants.find(option => option.name === variant);
      if (!option) return null;
      ({ name, image } = product);
      unitPrice = option.price;
    }
    if (typeof name !== 'string' || !name.trim() || typeof image !== 'string' || !/^[a-z\d_-]+\.(?:webp|png|jpe?g)$/i.test(image)) return null;
    if (!Number.isSafeInteger(unitPrice) || unitPrice < 0) return null;
    // Normalize the brand on a saved title without replacing its original model name.
    // Unlisted items with no known GYMALKO identity retain their stored title.
    if (productById(id) || historicalProducts.some(product => product.id === id) || /^GYMALKO\b/i.test(name.trim())) {
      const model = name.trim().replace(/^(?:GYMALKO\b[\s:–—-]*)+/i, '');
      name = model ? 'GYMALKO ' + model : 'GYMALKO';
    }
    items.push({ id, variant, quantity, name, image, unitPrice });
  }
  const summary = amounts(items, line => line.unitPrice, saved.shipping);
  for (const [key, amount] of Object.entries(summary)) {
    if (!Number.isSafeInteger(amount) || amount < 0) return null;
    if (saved[key] !== amount && !(legacy && saved[key] === undefined)) return null;
  }
  return { version: 2, id: saved.id, date: saved.date, items, ...summary };
}
