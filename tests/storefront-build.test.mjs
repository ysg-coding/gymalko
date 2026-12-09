import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildStorefront } from '../scripts/build-storefront.mjs';
import { serveFile } from '../server.mjs';
import { money, products } from '../dist/data.js';
import { orders } from '../dist/admin-data.js';
import { getProductHistory } from '../dist/product-history.js';
import { homePage, productPage } from '../dist/pages.js';

async function request(root, url, method = 'GET') {
  const response = {};
  await serveFile(root, { method, url }, {
    writeHead(status, headers = {}) {
      response.status = status;
      response.headers = new Headers(headers);
    },
    end(body) { response.body = body?.toString() || ''; }
  });
  return response;
}

async function getPage(root, path) {
  let url = new URL(path, 'http://localhost');
  // Workers can canonicalize .html URLs. Check the page at the final address.
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await request(root, url.pathname + url.search);
    if (![301, 302, 307, 308].includes(response.status)) {
      assert.equal(response.status, 200, String(url));
      return { ...response, url };
    }
    assert.ok(response.headers.has('location'));
    url = new URL(response.headers.get('location'), url);
    assert.equal(url.origin, 'http://localhost');
  }
  assert.fail('Unexpected redirect loop for ' + path);
}

// Walk browser imports from an entry point, not every script on a shared host.
async function moduleGraph(root, entry) {
  const graph = new Map();
  async function visit(path) {
    if (graph.has(path)) return;
    const response = await request(root, path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /javascript/, path);
    graph.set(path, response.body);
    for (const [, dependency] of response.body.matchAll(/\b(?:from\s*|import\s*\(?\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      await visit(new URL(dependency, 'http://localhost' + path).pathname);
    }
  }
  await visit(entry);
  return graph;
}

test('production bundle serves the storefront and read-only administration', async t => {
  const fixture = await mkdtemp(join(tmpdir(), 'gymalko-build-test-'));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await writeFile(join(fixture, 'package.json'), '{"type":"module"}');
  const output = await buildStorefront(join(fixture, 'public'));
  const published = file => import(pathToFileURL(join(output, file)));

  await t.test('storefront renders from display fields without loading administrative records', async () => {
    const page = await getPage(output, '/');
    assert.match(page.body, /src="app\.js"/);
    assert.doesNotMatch(page.body, /(?:src|href)="[^"]*(?:admin|fulfillment)/);
    const graph = await moduleGraph(output, '/app.js');
    assert.ok(graph.has('/product-history.js'));
    assert.ok(graph.has('/amazon-ratings.js'));
    assert.deepEqual([...graph.keys()].filter(file => /^\/(?:admin[.\/-]|fulfillment\.js)/.test(file)), []);
    const payload = [...graph.values()].join('\n');
    assert.doesNotMatch(payload, /admin-data\.js|admin-product-history\.js|fulfillment\.js|generateOrders\(/);
    for (const { email, street, customer, company } of orders) {
      assert.ok(!payload.includes(email));
      assert.ok(!payload.includes(street));
      assert.ok(!payload.includes(customer));
      assert.ok(!payload.includes(company));
    }
    const { getProductHistory: publicHistory } = await published('product-history.js');
    const { homePage: publicHome, productPage: publicProduct } = await published('pages.js');
    assert.equal(publicHome(), homePage());
    for (const product of products) {
      const original = getProductHistory(product.id);
      const history = publicHistory(product.id);
      assert.deepEqual(Object.keys(history).sort(), ['purchases', 'rating', 'ratingCount', 'reviews', 'units']);
      assert.deepEqual(history.purchases, original.purchases.map(({ orderId, date, variant, status, quantity, unitPrice }) =>
        ({ orderId, date, variant, status, quantity, unitPrice })));
      assert.deepEqual(history.reviews, original.reviews.map(({ buyer, rating, body, date, variant, deliveryDate, orderId }) =>
        ({ buyer, rating, body, date, variant, deliveryDate, orderId })));
      assert.equal(history.rating, original.rating);
      assert.equal(history.ratingCount, original.ratings.length);
      assert.equal(history.units, original.units);
      assert.equal(publicProduct(product), productPage(product));
    }
  });

  await t.test('both admin URLs serve the dashboard, stylesheet and complete admin import graph', async () => {
    const source = await readFile(new URL('../dist/admin.html', import.meta.url), 'utf8');
    for (const path of ['/admin', '/admin.html']) {
      const page = await getPage(output, path);
      assert.match(page.headers.get('content-type'), /text\/html/);
      assert.equal(page.body, source);
      const css = page.body.match(/<link rel="stylesheet" href="([^"]+)"/)[1];
      const sheet = await getPage(output, new URL(css, page.url).pathname);
      assert.match(sheet.headers.get('content-type'), /text\/css/);
      assert.ok(sheet.body.length > 0);
      const script = page.body.match(/<script type="module" src="([^"]+)"/)[1];
      const graph = await moduleGraph(output, new URL(script, page.url).pathname);
      for (const name of ['admin.js', 'admin-data.js', 'admin-products.js', 'admin-product-history.js', 'admin-sections.js', 'fulfillment.js']) {
        assert.ok(graph.has('/' + name), name + ' reachable from ' + path);
      }
    }
  });

  await t.test('published order archive, product ratings and financial totals match the underlying orders', async () => {
    const liveArchive = await published('admin-data.js');
    const { getProductHistory: adminHistory } = await published('admin-product-history.js');
    const { renderAdminProducts } = await published('admin-products.js');
    const { renderAdminSection } = await published('admin-sections.js');
    assert.deepEqual(liveArchive.orders, orders);
    assert.ok(orders.length > 0);
    for (const { id } of products) {
      const history = adminHistory(id);
      assert.deepEqual(history, getProductHistory(id));
      const ratingPage = renderAdminProducts(new URLSearchParams({ product: id, tab: 'ratings' }));
      assert.ok(ratingPage.includes('Ratings (' + history.ratings.length + ')'));
      if (history.ratings.length) assert.ok(ratingPage.includes('href="#orders?order=' + history.ratings[0].orderId + '"'));
    }
    const finances = renderAdminSection('finances', new URLSearchParams());
    const totals = ['subtotal', 'shipping', 'total', 'refund', 'netTotal'].map(key => money(
      orders.reduce((sum, order) => sum + order[key], 0)
    ));
    const footer = finances.match(/<tfoot>([\s\S]+?)<\/tfoot>/)[1];
    assert.deepEqual([...footer.matchAll(/<td>([^<]*)<\/td>/g)].map(match => match[1]), [String(orders.length), ...totals]);
  });

  await t.test('unrelated paths and writes remain unavailable in the static output', async () => {
    for (const url of ['/admin/orders', '/scripts/build-storefront.mjs', '/.git/config', '/unlisted.js']) {
      assert.equal((await request(output, url)).status, 404, url);
    }
    assert.equal((await request(output, '/admin.html', 'POST')).status, 405);
    const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
    assert.equal(config.assets.directory, './storefront-build');
    assert.equal(config.assets.not_found_handling, 'none');
    await writeFile(join(output, 'unexpected-stale-file.js'), 'unexpected output');
    await assert.rejects(buildStorefront(output), /Unexpected file/);
  });
});
