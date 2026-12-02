import { orders, reportingPeriod, shopperLabel } from './admin-data.js';
import { offsetDay, stableNumber } from './fulfillment.js';

// Written feedback in the sample archive stays attached to its original order.
const notes = {
  'hex-dumbbell': [
    ['GA-MVQ35SDC-Z74N', 5, 'The flat sides keep the weight in place when I set it down between sets.'],
    ['GA-MTZ8JZY8-3WQ8', 4, 'I use this for light shoulder raises. The textured sections make it easy to find the middle of the handle.'],
    ['GA-MTX8LWW8-PAS1', 5, 'Bought one for my desk-side workout space. Five pounds is just right for my warm-up.'],
    ['GA-MS6T431C-6E4O', 3, 'The shaped grip feels comfortable, but I would choose a heavier weight for curls.'],
    ['GA-MWBF522G-30KT', 4, 'The weight on the end is easy to check when I put it back with my other dumbbells.'],
    ['GA-MU8F22YW-FL0Y', 2, 'I wanted two for a matching set. This option is sold individually, so I needed a second one.']
  ],
  'pull-up-bar': [
    ['GA-MSCJV6FC-E1XK', 5, 'I like being able to move my hands along one straight grip between sets.'],
    ['GA-MW1HQIUO-Q2MY', 4, 'Once the mounting plates were in place, the bar took up very little room.'],
    ['GA-MVE1HL0O-G4C1', 3, 'The straight grip is fine for pull-ups. I miss having parallel handles for a neutral grip.'],
    ['GA-MVA94GMG-7J4B', 5, 'The textured middle gives me a consistent place to start each repetition.'],
    ['GA-MU3D5660-NNMC', 4, 'I measured the mounting position first. It fits into the spot I had set aside for it.'],
    ['GA-MU1U7Z5K-BC1M', 1, 'I needed a bar I could remove after each session. The fixed mounting makes it unusable in my rental.']
  ],
  'barbell-holder': [
    ['GA-MUC55PQ0-OQ4A', 5, 'I can get to one bar without moving the others. The separate sockets make a difference.'],
    ['GA-MUQJZKI0-OPPE', 4, 'The square base fits next to my rack and keeps the middle of the floor clear.'],
    ['GA-MVEINJXK-TB2N', 5, 'My spare bars finally have their own place between sessions.'],
    ['GA-MQONNJ1C-4X61', 3, 'The footprint is compact, but I had to move it away from my low ceiling.'],
    ['GA-MQIOJVFK-J66O', 4, 'I keep my most-used bar in an outside socket so it is easy to take out.']
  ],
  'bumper-plate': [
    ['GA-MV44AZAO-KI6A', 5, 'The metal insert slides onto my bar smoothly. I can read the 25 lb marking from either end of the rack.'],
    ['GA-MUUIZMQW-3HT1', 4, 'I ordered a second one to match my first plate. The recessed face is easy to recognize in the stack.'],
    ['GA-MQV8UY0O-MXJ0', 5, 'Good size for the training corner. I use the raised lettering to find these among my other plates.'],
    ['GA-MTDHHV1K-KCE2', 3, 'The black-on-black markings can take a second to read in my dim garage.'],
    ['GA-MRO2IHEG-PYLP', 4, 'I wanted a single replacement plate. This option let me buy exactly one.'],
    ['GA-MQ4SMPA8-06IY', 2, 'I prefer plates with hand holes for carrying them across the room.']
  ],
  'free-weight-kit': [
    ['GA-MTS4M5NC-H9QS', 5, 'The flat bench and two light dumbbells fit in the corner of my spare room.'],
    ['GA-MQDXXX3C-7PJU', 4, 'It gives me a simple spot for supported rows. I keep the five-pound pair under the bench.'],
    ['GA-MTCG3FLC-JRLY', 3, 'The kit suits light work. I will want heavier dumbbells for presses.']
  ],
  'bar-storage-kit': [
    ['GA-MUD8Z2SW-1HDW', 5, 'I like having a place to put the unloaded bar when my session is over.'],
    ['GA-MVWSQEAW-DBAG', 4, 'The matching 25 lb plates are easy to pick out and the bar holder has room to grow.'],
    ['GA-MTT0IXCW-4PRN', 3, 'The bar and plates work for my space, but the upright holder needs clear ceiling space.']
  ],
  'adjustable-dumbbells': [
    ['GA-MUGEI528-3Z2F', 5, 'Changing the dial between sets is quicker than moving a row of fixed weights around.'],
    ['GA-MW42GBCG-2BH1', 4, 'I keep the two cradles next to the bench so I can change both sides together.'],
    ['GA-MW2K1W9C-I1MO', 3, 'Convenient in a small room. I still prefer the feel of a short fixed dumbbell.']
  ],
  'cast-kettlebell': [
    ['GA-MTJO75Q8-06G7', 5, 'The wide handle gives me room for both hands during swings.'],
    ['GA-MULPAY2G-TBBF', 5, 'The flat base sits well on my floor when I switch exercises.'],
    ['GA-MTDJXJOG-B7CP', 3, 'The single bell works well for carries. I will need a second one for double-bell sessions.']
  ],
  'olympic-barbell': [
    ['GA-MSKSBS5S-EC4U', 5, 'My Olympic plates slide onto the sleeves easily and the grip markings are useful for bench work.'],
    ['GA-MTW8MAX4-WDMA', 4, 'The full-length bar fits my rack, and the knurling makes hand spacing repeatable.'],
    ['GA-MURKV0B4-G4UP', 3, 'I like the bar itself. Leaving room to load both ends takes more space than I expected.']
  ],
  'ez-curl-bar': [
    ['GA-MVON04OW-RARM', 5, 'I can find a comfortable angle for curls without shifting my hands during a set.'],
    ['GA-MTTE4DQ8-W5JA', 4, 'The short bar is easy to store between sessions and takes the same plates as my other bar.'],
    ['GA-MVLZBMDK-P22I', 3, 'The angled sections suit my curls, but I would like a bit more space between grips.']
  ],
  'hex-trap-bar': [
    ['GA-MWIJ9H94-S03L', 5, 'The raised parallel handles are a comfortable starting point for my pulls.'],
    ['GA-MWDSSOVC-GVDP', 4, 'I like being centered inside the frame when I pick the bar up.'],
    ['GA-MREGJATS-MBWW', 3, 'The closed frame works for deadlifts but takes up more storage space than my straight bar.']
  ],
  'resistance-bands': [
    ['GA-MS8EKWNS-MOMS', 5, 'The four widths let me change resistance without stacking bands.'],
    ['GA-MQBBO9SO-GKE0', 4, 'They fit in my gym bag, and I can tell the levels apart by width.']
  ],
  'flat-bench': [
    ['GA-MU0F0CS8-LL2H', 5, 'The level pad is just what I wanted for presses and supported rows.'],
    ['GA-MRYAQDLC-GF8H', 4, 'It fits beside my dumbbell rack, and the rubber feet keep it steady on my floor.'],
    ['GA-MRMM6YAW-T1KD', 3, 'The flat top works for presses. I would choose an adjustable bench if I needed incline work.']
  ],
  'squat-stands': [
    ['GA-MUC4VD1C-8F7Q', 5, 'I can set the two bases at the width I need, then move them aside after lifting.'],
    ['GA-MVJKSUFK-F06S', 4, 'I marked their spots on my floor so I can set them at the same spacing every time.'],
    ['GA-MTF3O28W-FVQR', 4, 'The separate stands save space, but I need to check the height on each side during setup.']
  ],
  'plate-storage-tree': [
    ['GA-MTT233QG-NQOM', 5, 'Sorting plates by size on the six pegs makes changes between sets easier.'],
    ['GA-MSML401C-YO0C', 4, 'I keep the frequently used plates on the outer pegs and the floor stays clear.']
  ],
  'dumbbell-storage-rack': [
    ['GA-MW9SBYSG-E2AN', 5, 'Three angled shelves let me see the pairs instead of searching along the floor.'],
    ['GA-MVE53TAG-6I3K', 4, 'The rack fits against my wall and the middle shelf is easy to reach.'],
    ['GA-MSGDJRXC-ENO6', 3, 'It tidies up my weights nicely. I would measure my larger dumbbells before adding another pair.']
  ],
  'pull-up-dip-station': [
    ['GA-MSZI4GO8-5M5S', 5, 'Switching between the overhead bar and the dip handles works well for my routine.'],
    ['GA-MU1ODB1S-3QTC', 4, 'The arm pads make the station useful for knee raises as well as pull-ups.'],
    ['GA-MW6XUUX4-P3EE', 3, 'The station gives me several exercises in one spot, though it needs a clear patch of floor.']
  ],
  'plyometric-box': [
    ['GA-MSUTR20W-XOE2', 5, 'I rotate the box to change the height for step-ups without moving another piece of equipment.'],
    ['GA-MV5V3W1K-Y6VF', 4, 'The covered foam is comfortable against my shins, and the surface wipes down after training.'],
    ['GA-MRWT0V40-SAU3', 3, 'I mostly use the shortest side. Turning it between rounds needs more floor space than I planned.']
  ],
  'slam-ball': [
    ['GA-MPW1JUOW-H842', 5, 'The textured shell is easy to hold and the ball stays close after a slam.'],
    ['GA-MRAPXFFS-ZQRP', 4, 'I use it for carries as well as conditioning. The low bounce is useful in my small room.'],
    ['GA-MUNAB4XC-5YD8', 3, 'It does what I want for slams, but I would pick a different ball for rebound drills.']
  ],
  'training-mat': [
    ['GA-MVKE5IK0-O92A', 5, 'The cushioning makes floor stretches more comfortable on my garage floor.'],
    ['GA-MT2AP06G-3ZY1', 4, 'It rolls up and fits beside the bench when I need the space for lifting.'],
    ['GA-MQBVFLTK-ICN2', 3, 'The length suits my floor work, though I would like a wider surface for some stretches.']
  ],
  'rowing-machine': [
    ['GA-MSCNFGHC-Y5CK', 5, 'The foot straps and sliding seat are easy to set up for a short row before lifting.'],
    ['GA-MSJLNY1C-JI80', 5, 'Eight settings give me enough range for easy rows and quicker intervals.'],
    ['GA-MSFBNNWG-8YJM', 3, 'The display covers the basics. I would like more training data during longer sessions.']
  ]
};

function emptyHistory() {
  return { purchases: [], reviews: [], ratings: [], ratingCount: 0, units: 0, rating: null };
}

function createHistory() {
  const byProduct = new Map();
  for (const order of orders) {
    if (order.status === 'Cancelled' || order.status === 'Returned') continue;
    const purchaseDate = order.placedAt.slice(0, 10);
    for (const { id, variant, quantity, unitPrice } of order.items) {
      if (!byProduct.has(id)) byProduct.set(id, emptyHistory());
      const history = byProduct.get(id);
      const line = {
        orderId: order.id, date: purchaseDate, placedAt: order.placedAt,
        buyer: shopperLabel(order.email), status: order.status, deliveryDate: order.deliveryDate,
        variant, quantity, unitPrice
      };
      history.purchases.push(line);
      history.units += quantity;
      if (order.status !== 'Delivered' || !order.deliveryDate) continue;
      const key = order.id + '/' + id;
      const date = offsetDay(order.deliveryDate, 1 + stableNumber(key + '/delay') % 18);
      // The archive closes partway through its last local day. Use completed
      // days only, so no review can fall after the snapshot in any U.S. zone.
      if (date >= reportingPeriod.end) continue;
      const note = notes[id]?.find(([orderId]) => orderId === order.id);
      let feedback;
      if (note) {
        const [, rating, body] = note;
        feedback = { ...line, purchaseDate: line.date, date, rating, body };
        history.reviews.push(feedback);
      } else {
        // Optional star-only responses in the sample archive. Marketplace
        // ratings and counts are never imported as customer submissions.
        if (stableNumber('participation/' + key) % 100 >= 45) continue;
        const draw = stableNumber('stars/' + key) % 100;
        const rating = draw < 3 ? 3 : draw < 17 ? 4 : 5;
        feedback = { ...line, purchaseDate: line.date, date, rating };
      }
      history.ratings.push(feedback);
    }
  }
  const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.orderId.localeCompare(a.orderId);
  for (const history of byProduct.values()) {
    history.purchases.sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.placedAt) - Date.parse(a.placedAt));
    history.reviews.sort(newestFirst);
    history.ratings.sort(newestFirst);
    history.ratingCount = history.ratings.length;
    if (history.ratings.length) {
      const sum = history.ratings.reduce((total, entry) => total + entry.rating, 0);
      history.rating = Number((sum / history.ratings.length).toFixed(1));
    }
  }
  return byProduct;
}

const histories = createHistory();
export const getProductHistory = id => histories.get(id) ?? emptyHistory();
