import { orders, reportingPeriod, shopperLabel } from './admin-data.js';

// Authored examples for the simulated order archive. Each note can be used only
// once per product, and only for an actual matching line in a delivered order.
const notes = {
  'hex-dumbbell': [
    [5, 'The flat sides keep the weight in place when I set it down between sets.'],
    [4, 'I use this for light shoulder raises. The textured sections make it easy to find the middle of the handle.'],
    [5, 'Bought one for my desk-side workout space. Five pounds is just right for my warm-up.'],
    [3, 'The shaped grip feels comfortable, but I would choose a heavier weight for curls.'],
    [4, 'The weight on the end is easy to check when I put it back with my other dumbbells.'],
    [2, 'I wanted two for a matching set. This option is sold individually, so I needed a second one.']
  ],
  'pull-up-bar': [
    [5, 'I like being able to move my hands along one straight grip between sets.'],
    [4, 'Once the mounting plates were in place, the bar took up very little room.'],
    [3, 'The straight grip is fine for pull-ups. I miss having parallel handles for a neutral grip.'],
    [5, 'The textured middle gives me a consistent place to start each repetition.'],
    [4, 'I measured the mounting position first. It fits into the spot I had set aside for it.'],
    [1, 'I needed a bar I could remove after each session. The fixed mounting makes it unusable in my rental.']
  ],
  'barbell-holder': [
    [5, 'I can get to one bar without moving the others. The separate sockets make a difference.'],
    [4, 'The square base fits next to my rack and keeps the middle of the floor clear.'],
    [5, 'My spare bars finally have their own place between sessions.'],
    [3, 'The footprint is compact, but I had to move it away from my low ceiling.'],
    [4, 'I keep my most-used bar in an outside socket so it is easy to take out.']
  ],
  'bumper-plate': [
    [5, 'The metal insert slides onto my bar smoothly. I can read the 25 lb marking from either end of the rack.'],
    [4, 'I ordered a second one to match my first plate. The recessed face is easy to recognize in the stack.'],
    [5, 'Good size for the training corner. I use the raised lettering to find these among my other plates.'],
    [3, 'The black-on-black markings can take a second to read in my dim garage.'],
    [4, 'I wanted a single replacement plate. This option let me buy exactly one.'],
    [2, 'I prefer plates with hand holes for carrying them across the room.']
  ],
  'free-weight-kit': [
    [5, 'The flat bench and two light dumbbells fit in the corner of my spare room.'],
    [4, 'It gives me a simple spot for supported rows. I keep the five-pound pair under the bench.'],
    [3, 'The kit suits light work. I will want heavier dumbbells for presses.']
  ],
  'bar-storage-kit': [
    [5, 'I like having a place to put the unloaded bar when my session is over.'],
    [4, 'The matching 25 lb plates are easy to pick out and the bar holder has room to grow.'],
    [3, 'The bar and plates work for my space, but the upright holder needs clear ceiling space.']
  ],
  'adjustable-dumbbells': [
    [5, 'Changing the dial between sets is quicker than moving a row of fixed weights around.'],
    [4, 'I keep the two cradles next to the bench so I can change both sides together.'],
    [3, 'Convenient in a small room. I still prefer the feel of a short fixed dumbbell.']
  ],
  'cast-kettlebell': [
    [5, 'The wide handle gives me room for both hands during swings.'],
    [5, 'The flat base sits well on my floor when I switch exercises.'],
    [3, 'The single bell works well for carries. I will need a second one for double-bell sessions.']
  ],
  'olympic-barbell': [
    [5, 'My Olympic plates slide onto the sleeves easily and the grip markings are useful for bench work.'],
    [4, 'The full-length bar fits my rack, and the knurling makes hand spacing repeatable.'],
    [3, 'I like the bar itself. Leaving room to load both ends takes more space than I expected.']
  ],
  'ez-curl-bar': [
    [5, 'I can find a comfortable angle for curls without shifting my hands during a set.'],
    [4, 'The short bar is easy to store between sessions and takes the same plates as my other bar.'],
    [3, 'The angled sections suit my curls, but I would like a bit more space between grips.']
  ],
  'hex-trap-bar': [
    [5, 'The raised parallel handles are a comfortable starting point for my pulls.'],
    [4, 'I like being centered inside the frame when I pick the bar up.'],
    [3, 'The closed frame works for deadlifts but takes up more storage space than my straight bar.']
  ],
  'resistance-bands': [
    [5, 'The four widths let me change resistance without stacking bands.'],
    [4, 'They fit in my gym bag, and I can tell the levels apart by width.'],
    [3, 'I mainly use the lighter loops for warm-ups. The widest one is more than I need.']
  ],
  'flat-bench': [
    [5, 'The level pad is just what I wanted for presses and supported rows.'],
    [4, 'It fits beside my dumbbell rack, and the rubber feet keep it steady on my floor.'],
    [3, 'The flat top works for presses. I would choose an adjustable bench if I needed incline work.']
  ],
  'squat-stands': [
    [5, 'I can set the two bases at the width I need, then move them aside after lifting.'],
    [4, 'I marked their spots on my floor so I can set them at the same spacing every time.'],
    [4, 'The separate stands save space, but I need to check the height on each side during setup.']
  ],
  'plate-storage-tree': [
    [5, 'Sorting plates by size on the six pegs makes changes between sets easier.'],
    [4, 'I keep the frequently used plates on the outer pegs and the floor stays clear.'],
    [3, 'The upright layout is handy, but I still need space at the sides to slide plates off.']
  ],
  'dumbbell-storage-rack': [
    [5, 'Three angled shelves let me see the pairs instead of searching along the floor.'],
    [4, 'The rack fits against my wall and the middle shelf is easy to reach.'],
    [3, 'It tidies up my weights nicely. I would measure my larger dumbbells before adding another pair.']
  ],
  'pull-up-dip-station': [
    [5, 'Switching between the overhead bar and the dip handles works well for my routine.'],
    [4, 'The arm pads make the station useful for knee raises as well as pull-ups.'],
    [3, 'The station gives me several exercises in one spot, though it needs a clear patch of floor.']
  ],
  'plyometric-box': [
    [5, 'I rotate the box to change the height for step-ups without moving another piece of equipment.'],
    [4, 'The covered foam is comfortable against my shins, and the surface wipes down after training.'],
    [3, 'I mostly use the shortest side. Turning it between rounds needs more floor space than I planned.']
  ],
  'slam-ball': [
    [5, 'The textured shell is easy to hold and the ball stays close after a slam.'],
    [4, 'I use it for carries as well as conditioning. The low bounce is useful in my small room.'],
    [3, 'It does what I want for slams, but I would pick a different ball for rebound drills.']
  ],
  'training-mat': [
    [5, 'The cushioning makes floor stretches more comfortable on my garage floor.'],
    [4, 'It rolls up and fits beside the bench when I need the space for lifting.'],
    [3, 'The length suits my floor work, though I would like a wider surface for some stretches.']
  ],
  'rowing-machine': [
    [5, 'The foot straps and sliding seat are easy to set up for a short row before lifting.'],
    [5, 'Eight settings give me enough range for easy rows and quicker intervals.'],
    [3, 'The display covers the basics. I would like more training data during longer sessions.']
  ]
};

function stableNumber(text) {
  let hash = 2166136261;
  for (const character of text) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return hash >>> 0;
}

function offsetDay(day, count, businessDays = false) {
  const date = new Date(day + 'T00:00:00Z');
  while (count > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (!businessDays || (date.getUTCDay() !== 0 && date.getUTCDay() !== 6)) count--;
  }
  return date.toISOString().slice(0, 10);
}

function emptyHistory() {
  return { purchases: [], reviews: [], units: 0, rating: null };
}

function createHistory() {
  const byProduct = new Map();
  const candidates = new Map();
  for (const order of orders) {
    const purchaseDate = order.placedAt.slice(0, 10);
    const deliveryDate = offsetDay(purchaseDate, 5 + stableNumber(order.id) % 3, true);
    for (const { id, variant, quantity, unitPrice } of order.items) {
      if (!byProduct.has(id)) byProduct.set(id, emptyHistory());
      const history = byProduct.get(id);
      const line = { orderId: order.id, date: purchaseDate, placedAt: order.placedAt, buyer: shopperLabel(order.email), variant, quantity, unitPrice };
      history.purchases.push(line);
      history.units += quantity;
      if (order.status !== 'Delivered' || !notes[id]) continue;
      const key = order.id + '/' + id;
      const date = offsetDay(deliveryDate, 1 + stableNumber(key + '/delay') % 18);
      // The archive closes partway through its last local day. Use completed
      // days only, so no review can fall after the snapshot in any U.S. zone.
      if (date >= reportingPeriod.end) continue;
      if (!candidates.has(id)) candidates.set(id, []);
      candidates.get(id).push({ line, date, deliveryDate, rank: stableNumber(key + '/review') });
    }
  }
  for (const [id, history] of byProduct) {
    history.purchases.sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.placedAt) - Date.parse(a.placedAt));
    const eligible = candidates.get(id) || [];
    eligible.sort((a, b) => a.rank - b.rank);
    const samples = notes[id] || [];
    const count = Math.min(samples.length, Math.ceil(eligible.length / 6));
    for (const [i, candidate] of eligible.slice(0, count).entries()) {
      const { line, date, deliveryDate } = candidate;
      const [rating, body] = samples[i];
      history.reviews.push({ ...line, purchaseDate: line.date, deliveryDate, date, rating, body });
    }
    history.reviews.sort((a, b) => b.date.localeCompare(a.date) || b.orderId.localeCompare(a.orderId));
    if (count) history.rating = Number((history.reviews.reduce((sum, review) => sum + review.rating, 0) / count).toFixed(1));
  }
  return byProduct;
}

const histories = createHistory();
export const getProductHistory = id => histories.get(id) ?? emptyHistory();
