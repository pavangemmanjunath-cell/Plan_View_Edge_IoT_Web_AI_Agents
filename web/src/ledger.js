// Sales ledger. Each record carries the hash of the one before, so a later change breaks the chain.
// server/app/ledger.py writes the same format.
export const ITEMS = {
  open: ['Open visit', 0, 'Tickets'], plus: ['₹200 ticket', 200, 'Tickets'], extended: ['₹1,000 ticket', 1000, 'Tickets'],
  food: ['Food pack', 50, 'Food'], guide: ['Audio guide', 100, 'Guides'], donation: ['Donation', 1, 'Donations'],
  tour: ['Live video tour', 300, 'Video tours'], lamp: ['Souvenir lamp', 450, 'Shop, collected at the way out'], book: ['Guide book', 120, 'Shop, collected at the way out'], cloth: ['Local silk stole', 900, 'Shop, collected at the way out'],
};
export const TOUR_TIMES = ['07:00', '09:00', '11:00', '16:00', '19:30'];
const hash = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))).map(b => b.toString(16).padStart(2, '0')).join('');
const line = r => [r.n, r.time, r.order, r.item, r.qty, r.amount, r.prev].join('|');
export async function append(rows, order, time, item, qty) {
  const last = rows[rows.length - 1], r = { n: rows.length + 1, time, order, item, qty, amount: ITEMS[item][1] * qty, prev: last ? last.hash : '0' }; r.hash = await hash(line(r)); return [...rows, r];
}
export async function verify(rows) { let prev = '0'; for (const r of rows) { if (r.prev !== prev || await hash(line(r)) !== r.hash) return r.n; prev = r.hash; } return 0; }
// A full day of money, from the visitor numbers and stated assumptions.
export const HABITS = { food: [0.30, 50], donation: [0.40, 100], tour: [0.02, 300], shop: [0.08, 250] }; // share of pods, rupees each
export function dayMoney(day) {
  const pods = day.pods, h = HABITS, rows = [['Tickets', day.ticketIncome], ['Donations by QR and sealed box', pods * h.donation[0] * h.donation[1]], ['Shop orders, collected at the way out', pods * h.shop[0] * h.shop[1]], ['Food packs', pods * h.food[0] * h.food[1]], ['Live video tours', pods * h.tour[0] * h.tour[1]]].map(([name, v]) => ({ name, amount: Math.round(v) }));
  return { rows, total: rows.reduce((s, r) => s + r.amount, 0) };
}
