import { copyFile, lstat, mkdir, readdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { products } from '../dist/data.js';
import { getProductHistory } from '../dist/product-history.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = join(root, 'dist');
const files = [
  'index.html', 'styles.css', 'account.css', 'app.js', 'account.js', 'amazon-ratings.js',
  'pages.js', 'home.js', 'components.js', 'store.js', 'data.js', 'catalog-expansion.js',
  'order-reference.js', 'historical-catalog.js', 'product-activity.js',
  'admin.html', 'admin.css', 'admin.js', 'admin-data.js', 'admin-sections.js',
  'admin-products.js', 'admin-product-history.js', 'admin-print.js', 'fulfillment.js'
];
const assets = new Set([
  'hero.webp', 'barlow-condensed-extrabold.ttf', 'barlow-license.txt',
  ...products.flatMap(product => product.images)
]);

function publicHistoryModule() {
  const records = Object.fromEntries(products.map(({ id }) => {
    const history = getProductHistory(id);
    const purchases = history.purchases.map(({ orderId, date, variant, status, quantity, unitPrice }) =>
      ({ orderId, date, variant, status, quantity, unitPrice }));
    const reviews = history.reviews.map(({ buyer, rating, body, date, variant, deliveryDate, orderId }) =>
      ({ buyer, rating, body, date, variant, deliveryDate, orderId }));
    return [id, { purchases, reviews, units: history.units, ratingCount: history.ratingCount, rating: history.rating }];
  }));
  return `// Generated storefront display data. Regenerate with npm run build.
const histories = ${JSON.stringify(records)};
const empty = { purchases: [], reviews: [], units: 0, ratingCount: 0, rating: null };
export const getProductHistory = id => Object.hasOwn(histories, id) ? histories[id] : empty;
`;
}

async function checkExistingFiles(directory, expected, allowAssetsDirectory = false) {
  if (!(await lstat(directory)).isDirectory()) throw new Error(`Invalid build directory: ${directory}`);
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (allowAssetsDirectory && entry.name === 'assets' && entry.isDirectory()) continue;
    if (!entry.isFile() || !expected.has(entry.name)) {
      throw new Error(`Unexpected file in storefront output: ${join(directory, entry.name)}`);
    }
  }
}

export async function buildStorefront(output = join(root, 'storefront-build')) {
  await mkdir(output, { recursive: true });
  await checkExistingFiles(output, new Set([...files, 'product-history.js']), true);
  const outputAssets = join(output, 'assets');
  await mkdir(outputAssets, { recursive: true });
  await checkExistingFiles(outputAssets, assets);
  for (const name of assets) {
    if (!/^[\w.-]+$/.test(name)) throw new Error(`Invalid catalog asset: ${name}`);
    await copyFile(join(source, 'assets', name), join(outputAssets, name));
  }
  for (const name of files) await copyFile(join(source, name), join(output, name));
  await writeFile(join(output, 'product-history.js'), publicHistoryModule());
  return output;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(`Built storefront and read-only dashboard at ${await buildStorefront()}`);
}
