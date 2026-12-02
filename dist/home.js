import { products } from './data.js';
import { buttonLink, productCard, promises } from './components.js';

const departments = [
  ['Dumbbells', 'hex-dumbbell.webp'],
  ['Racks & benches', 'flat-bench.webp'],
  ['Weight plates', 'bumper-plate.webp'],
  ['Storage', 'barbell-holder.webp']
];

function categoryCard([name, image]) {
  const count = products.filter(product => product.category === name).length;
  return `<a class="category-card" href="#/shop?category=${encodeURIComponent(name)}">
    <img src="assets/${image}" alt="" width="400" height="400" loading="lazy">
    <div><h3>${name}</h3><span>${count} ${count === 1 ? 'product' : 'products'}</span></div>
    <span class="category-arrow" aria-hidden="true">↗</span>
  </a>`;
}

export function homePage() {
  return `
    <section class="hero">
      <img class="hero-image" src="assets/hero.webp" alt="GYMALKO strength equipment in a home training space" width="1672" height="941" fetchpriority="high">
      <div class="hero-content">
        <h1>STRENGTH<br><em>EQUIPMENT</em></h1>
        <p>Free weights, bars and storage for home gyms<br>and training studios.</p>
        <div class="hero-buttons">${buttonLink('#/shop', 'Shop equipment')}<a href="#/about" class="hero-story">Our story <span aria-hidden="true">↗</span></a></div>
      </div>
    </section>
    ${promises()}
    <section class="section category-section">
      <div class="section-heading"><h2>SHOP BY CATEGORY</h2><a class="text-link" href="#/shop">All equipment <span>↗</span></a></div>
      <div class="category-grid">${departments.map(categoryCard).join('')}</div>
    </section>
    <section class="section bestsellers">
      <div class="section-heading"><h2>FEATURED EQUIPMENT</h2><a class="text-link" href="#/shop">View all products <span>↗</span></a></div>
      <div class="product-grid">${products.slice(0, 4).map(productCard).join('')}</div>
    </section>
    <section class="brand-story">
      <div class="story-photo"><img src="assets/bumper-plate-in-use.webp" alt="An athlete holds the GYMALKO 25 LB bumper plate beside a squat rack." width="1350" height="900" loading="lazy"></div>
      <div class="story-copy"><span class="eyebrow">GYMALKO / FREE WEIGHTS</span><h2>THE 25 LB<br><em>BUMPER PLATE</em></h2>
        <p>Raised weight markings, a recessed rubber face and a steel-lined center. Sold individually at 25 lb per plate.</p>
        ${buttonLink('#/product/bumper-plate', 'Explore the plate', 'dark')}
      </div>
    </section>
    <section class="section wholesale-section">
      <div class="wholesale-copy"><span class="eyebrow">GYMALKO WHOLESALE</span><h2>STUDIO<br><em>EQUIPMENT</em></h2>
        <p>For a studio or retail order, send us your equipment list, quantities and delivery location.</p>
        ${buttonLink('#/contact?topic=Wholesale', 'Request a wholesale quote', 'dark')}
      </div>
      <div class="wholesale-benefits">
        <article><h3>Gyms &amp; studios</h3><p>Choose benches, bars and free weights for shared training spaces.</p></article>
        <article><h3>Bulk orders</h3><p>Include the product names and quantities you want in your inquiry.</p></article>
        <article><h3>Delivery planning</h3><p>Share your delivery location and opening date so the team can plan with you.</p></article>
      </div>
    </section>
    <section class="closing-banner"><h2>HOME GYM PACKAGES</h2>${buttonLink('#/shop?category=Gym%20packages', 'Shop gym packages', 'light')}</section>`;
}
