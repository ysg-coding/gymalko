import { escapeHTML as esc } from './data.js';

// Amazon US listing-level global ratings observed on December 2, 2026.
// A listing can aggregate feedback across product variations.
export const checkedOn = '2026-12-02';
export const amazonComparisons = {
  'hex-dumbbell': { brand: 'HANDBODE', title: '5 lb rubber hex dumbbells with chrome handles', configuration: 'Pair, 5 lb each', asin: 'B0CH5DVGX7', stars: 4.8, count: 1269 },
  'pull-up-bar': { brand: 'HANDBODE', title: '52-inch wall-mounted pull-up bar', configuration: 'Two depth settings', asin: 'B0FNWPGKVY', stars: 4.4, count: 73 },
  'bumper-plate': { brand: 'HANDBODE', title: '25 lb high-bounce Olympic bumper plates', configuration: 'Pair, 25 lb each', asin: 'B0CX4MXTDZ', stars: 4.7, count: 550 },
  'olympic-barbell': { brand: 'HANDBODE', title: '7-foot Olympic barbell', configuration: '45 lb, silver', asin: 'B0FLJQ3D1N', stars: 4.8, count: 89 },
  'ez-curl-bar': { brand: 'HANDBODE', title: '47-inch Olympic EZ curl bar', configuration: 'Black and silver', asin: 'B0DS1R8LNN', stars: 5.0, count: 42 },
  'plate-storage-tree': { brand: 'HANDBODE', title: 'Olympic plate storage tree', configuration: 'Six plate pegs and two bar holders', asin: 'B0GKFNX55P', stars: 4.6, count: 46 },
  'dumbbell-storage-rack': { brand: 'HANDBODE', title: 'Three-tier dumbbell rack', configuration: '1,000 lb listed capacity', asin: 'B0DBKYR17N', stars: 4.2, count: 25 },
  'plyometric-box': { brand: 'HANDBODE', title: 'Three-height foam plyometric box', configuration: '20, 24 and 30 in', asin: 'B0FHW8CHHK', stars: 4.4, count: 65 }
};

export function amazonComparison(productId) {
  const item = amazonComparisons[productId];
  if (!item) return '';
  return `<aside class="market-comparison" aria-label="Comparable equipment on Amazon">
    <div><h3>Comparable equipment on Amazon</h3>
    <a href="https://www.amazon.com/dp/${item.asin}">${esc(item.brand)} · ${esc(item.title)} <span aria-hidden="true">↗</span></a>
    <p>${esc(item.configuration)}</p></div>
    <div><strong>${item.stars.toFixed(1)} / 5</strong> · ${item.count.toLocaleString('en-US')} global ratings
    <p>Amazon US listing · <time datetime="${checkedOn}">Dec 2, 2026</time></p></div>
  </aside>`;
}
