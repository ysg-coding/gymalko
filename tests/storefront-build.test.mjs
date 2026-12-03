import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildStorefront } from '../scripts/build-storefront.mjs';
import { serveFile } from '../server.mjs';
import { products } from '../dist/data.js';
import { orders } from '../dist/admin-data.js';
import { getProductHistory } from '../dist/product-history.js';
import { homePage, productPage } from '../dist/pages.js';

test('production storefront renders local catalog pages from public display fields alone', async t => {
  const fixture = await mkdtemp(join(tmpdir(), 'gymalko-public-test-'));
  t.after(() => rm(fixture, { recursive: true, force: true }));
  await writeFile(join(fixture, 'package.json'), '{"type":"module"}');
  const output = await buildStorefront(join(fixture, 'public'));
  const published = file => import(pathToFileURL(join(output, file)));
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

  const files = await readdir(output);
  const scripts = await Promise.all(files.filter(file => file.endsWith('.js')).map(file => readFile(join(output, file), 'utf8')));
  const text = scripts.join('\n');
  assert.doesNotMatch(text, /admin-data\.js|fulfillment\.js|generateOrders\(/);
  for (const { email, street } of orders) {
    assert.ok(!text.includes(email));
    assert.ok(!text.includes(street));
  }

  async function status(directory, url) {
    let code;
    await serveFile(directory, { method: 'HEAD', url }, { writeHead: value => { code = value; }, end() {} });
    return code;
  }
  assert.equal(await status(output, '/'), 200);
  assert.equal(await status(output, '/amazon-ratings.js'), 200);
  const source = fileURLToPath(new URL('../dist/', import.meta.url)).replace(/[\\/]$/, '');
  assert.equal(await status(source, '/admin.html'), 200);
  const privateFiles = (await readdir(source)).filter(file => /^admin(?:[.-]|$)/.test(file));
  for (const url of ['/admin', '/admin/', '/admin/orders', '/fulfillment.js', ...privateFiles.map(file => '/' + file)]) {
    assert.equal(await status(output, url), 404, url);
  }
  const config = JSON.parse(await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8'));
  assert.equal(config.assets.directory, './storefront-build');
  assert.equal(config.assets.not_found_handling, 'none');
  await writeFile(join(output, 'admin.html'), 'unexpected output');
  await assert.rejects(buildStorefront(output), /Unexpected file/);
});
