import { expandedProducts } from './catalog-expansion.js';

export const categories = [
  'All equipment', 'Dumbbells', 'Racks & benches', 'Weight plates',
  'Kettlebells & bars', 'Training accessories', 'Storage', 'Cardio', 'Gym packages'
];

// The first four records correspond to the four photographed GYMALKO products.
const photographedProducts = [
  {
    id: 'hex-dumbbell',
    sceneAlt: 'An athlete curls a rubber hex dumbbell in a sunlit garage gym.',
    name: 'GYMALKO Rubber Hex Dumbbell',
    category: 'Dumbbells',
    price: 1249,
    variant: '5 lb · Single',
    optionLabel: 'SELECT WEIGHT',
    subtitle: 'A five-pound dumbbell that stays where you set it.',
    description: 'The six flat faces keep the dumbbell from rolling between sets. A contoured chrome handle has two bands of knurling around its widest point, so you can find the same grip with either hand.',
    features: ['Six-sided rubber heads', 'Contoured handle with knurled grip sections', 'Weight molded into the end of the head'],
    specs: [['Weight', '5 lb'], ['Grip', 'Knurled chrome'], ['Head shape', 'Hexagonal'], ['Included', '1 dumbbell']]
  },
  {
    id: 'pull-up-bar',
    detailViews: [2, 3],
    sceneAlt: 'An athlete performs a pull-up on the fixed-mount bar.',
    name: 'GYMALKO Fixed Mount Pull-Up Bar',
    category: 'Racks & benches',
    price: 4999,
    variant: 'Matte black',
    subtitle: 'A straight grip for a dedicated pull-up station.',
    description: 'Curved returns connect the bar to a mounting plate at each end. The straight, textured center gives you room to vary your hand spacing without the footprint of a freestanding tower.',
    features: ['Straight textured grip', 'Curved ends with fixed mounting plates', 'Black finish with an engraved wordmark'],
    specs: [['Mount', 'Two fixed end plates'], ['Grip profile', 'Straight'], ['Finish', 'Matte black'], ['Included', '1 bar with integrated plates']]
  },
  {
    id: 'barbell-holder',
    detailViews: [1, 3],
    sceneAlt: 'An athlete guides an unloaded barbell into the vertical holder.',
    name: 'GYMALKO Five-Bar Vertical Holder',
    category: 'Storage',
    price: 5999,
    variant: '5 sockets · Black',
    subtitle: 'Store five bars in the footprint of one square base.',
    description: 'Four outer sockets surround a fifth at the center. Lower a bar sleeve into an open socket for upright storage, leaving your floor clear between training sessions.',
    features: ['Five individual upright sockets', 'Raised rims around each opening', 'Square base with a textured black finish'],
    specs: [['Capacity', '5 bars'], ['Layout', '4 outer sockets and 1 central socket'], ['Finish', 'Textured black'], ['Included', '1 holder; bars sold separately']]
  },
  {
    id: 'bumper-plate',
    sceneAlt: 'An athlete holds the 25 LB bumper plate beside a squat rack.',
    name: 'GYMALKO 25 LB Bumper Plate',
    category: 'Weight plates',
    price: 4999,
    variant: '25 lb · Single',
    optionLabel: 'SELECT WEIGHT',
    subtitle: 'Twenty-five pounds with a steel-lined center.',
    description: 'A recessed face frames the metal insert on this black training plate. Raised 25 LB markings on opposite sides let you read the load whether the plate is on the bar or in storage.',
    features: ['Raised 25 LB weight markings', 'Metal center insert', 'Recessed face with GYMALKO branding'],
    specs: [['Weight', '25 lb'], ['Face', 'Black rubber'], ['Hub', 'Metal-lined center'], ['Included', '1 bumper plate']]
  }
];

function makePhotoProduct({ variant, detailViews = [1, 2, 3], ...details }) {
  const { id, price } = details;
  const image = `${id}.webp`;
  return {
    ...details, tag: '', compare: null,
    image, images: [image, `${id}-in-use.webp`, ...detailViews.map(view => `${id}-${view}.webp`)],
    variants: [{ name: variant, price }]
  };
}

const packages = [
  {
    id: 'free-weight-kit', name: 'GYMALKO Bench & Hex Dumbbell Kit', category: 'Gym packages',
    tag: '', image: 'flat-bench.webp', images: ['flat-bench.webp', 'hex-dumbbell.webp'],
    price: 13999, contents: [['flat-bench', 1], ['hex-dumbbell', 2]],
    subtitle: 'A compact bench and two light dumbbells for your training corner.',
    description: 'Set up the flat bench for supported presses or single-arm rows, then move to the floor with the matching five-pound dumbbells. The flat bench and hex heads both sit level between exercises.',
    variants: [{ name: 'Bench + two 5 lb dumbbells', price: 13999 }],
    features: ['One GYMALKO Foundation Flat Bench', 'Two GYMALKO 5 lb hex dumbbells', 'Fixed bench with rubber feet'],
    specs: [['Bench', 'GYMALKO Foundation Flat Bench'], ['Dumbbells', '2 × 5 lb'], ['Bench dimensions', '110 × 42 × 43 cm'], ['Included', '1 bench and 2 dumbbells']]
  },
  {
    id: 'bar-storage-kit', name: 'GYMALKO Barbell & Storage Kit', category: 'Gym packages',
    tag: '', image: 'barbell-holder.webp', images: ['barbell-holder.webp', 'olympic-barbell.webp', 'bumper-plate.webp'],
    price: 26499, contents: [['olympic-barbell', 1], ['bumper-plate', 2], ['barbell-holder', 1]],
    subtitle: 'A training bar, a matching pair of plates and upright storage.',
    description: 'Start with the GYMALKO Forge Olympic Barbell and add a 25 lb bumper plate at each end. Between sessions, unload the plates and place the bar in the five-socket holder, with room for four more bars.',
    variants: [{ name: 'Bar + two 25 lb plates + holder', price: 26499 }],
    features: ['One GYMALKO Forge Olympic Barbell (20 kg)', 'Two GYMALKO 25 lb bumper plates', 'Five-socket floor-standing bar holder'],
    specs: [['Bar', '20 kg, 220 cm'], ['Plates', '2 × 25 lb'], ['Storage capacity', '5 bars'], ['Included', '1 bar, 2 plates and 1 holder']]
  }
];

const photoProducts = photographedProducts.map(makePhotoProduct);
const componentPrices = new Map([...photoProducts, ...expandedProducts].map(product => [product.id, product.price]));
const kits = packages.map(kit => ({
  ...kit,
  compare: kit.contents.reduce((sum, [id, quantity]) => sum + componentPrices.get(id) * quantity, 0)
}));
export const products = [...photoProducts, ...kits, ...expandedProducts];
export const productById = id => products.find(product => product.id === id);
export const defaultVariant = product => product.defaultVariant || product.variants[0].name;
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = cents => dollars.format(cents / 100);
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => entities[character]);
