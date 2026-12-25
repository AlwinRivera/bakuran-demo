// Sample backend, kept in this browser. Delete once the real API is live.
// Its checks are the behaviour the front end expects from the server.
const KEY = 'bakuran-demo-1', DUES = 120000, ME = 'b2l5';
let S;
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} } };
const clone = x => JSON.parse(JSON.stringify(x));
const fail = m => { throw new Error(m); };
const id = () => Math.random().toString(36).slice(2, 9);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = () => { const d = new Date(); d.setDate(d.getDate() + (S?.skip || 0)); return d; };
const day = (n = 0) => { const d = now(); d.setDate(d.getDate() + n); return iso(d); };
const after = (date, n) => { const [y, m, d] = date.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const code = () => Array.from({ length: 6 }, () => 'ACDEFGHJKMNPQRTUVWXY34679'[Math.random() * 25 | 0]).join('');

function seed() {
  const names = 'Reyes,Santos,Cruz,Bautista,Ocampo,Garcia,Mendoza,Torres,Flores,Villanueva,Ramos,Aquino,Castillo,Navarro,Domingo,Salazar,Mercado,Pascual,Soriano,Valdez,Manalo,Dizon,Lacson,Tolentino'.split(',');
  const owed = { 3: 1, 7: 5, 10: 1, 16: 1, 20: 2, 22: 1, 25: 3, 29: 1, 31: 1, 34: 4, 38: 2, 41: 1, 44: 7, 46: 1 };
  S = { skip: 0 };
  S.homes = Array.from({ length: 48 }, (_, i) => { const b = (i / 12 | 0) + 1, l = i % 12 + 1; return { id: `b${b}l${l}`, block: b, lot: l, owner: names[i * 7 % 24] + (i > 23 ? ' family' : ''), balance: (owed[i] || 0) * DUES, reminders: owed[i] > 2 ? 2 : 0, standing: 'good' }; });
  S.payments = S.homes.filter(h => !h.balance).map((h, i) => ({ id: id(), homeId: h.id, amount: DUES, method: ['GCash', 'Cash', 'Maya', 'Bank transfer'][i % 4], reference: 'SAMPLE' + (1040 + i), status: 'confirmed', date: day(-(i % 20) - 1) }));
  S.payments.unshift({ id: id(), homeId: 'b1l4', amount: DUES, method: 'GCash', reference: 'SAMPLE2207', status: 'pending', date: day(-1) }, { id: id(), homeId: 'b3l6', amount: DUES, method: 'Bank transfer', reference: 'SAMPLE2210', status: 'pending', date: day() });
  S.expenses = [['Security', 'Guards, two shifts', 2200000], ['Streetlights', 'Electric bill', 485000], ['Garbage', 'Hauling, four trips', 320000], ['Repairs', 'Clubhouse roof leak', 260000]].map((e, i) => ({ id: id(), category: e[0], note: e[1], amount: e[2], receipt: 'OR-' + (310 + i), date: day(-3 - i * 4) }));
  S.cases = [{ id: id(), homeId: 'b1l8', stage: 'notice', noticeOn: day(-9), graceOn: null, hearingOn: null, yesVotes: null }];
  S.passes = [['Ate Liza', 'Guest'], ['Aircon repair', 'Service']].map((p, i) => ({ id: id(), homeId: i ? 'b3l2' : ME, name: p[0], kind: p[1], date: day(), code: i ? 'RT47KM' : 'HC93QA', status: 'active' }));
  S.entries = [{ clientId: id(), name: 'Grocery rider', kind: 'Delivery', homeId: 'b1l3', direction: 'in', at: new Date(Date.now() - 24e5).toISOString() }];
  S.requests = [{ id: id(), homeId: ME, type: 'Streetlight', detail: 'Light at the corner is out', status: 'open', date: day(-2) }, { id: id(), homeId: 'b4l2', type: 'Noise', detail: 'Videoke past midnight', status: 'in progress', date: day(-1) }];
  S.bookings = [{ id: id(), homeId: 'b2l9', date: day(7), slot: 'Evening' }];
  S.notices = [{ id: id(), title: 'Water interruption', body: 'Block 3 and 4, 9 am to 3 pm tomorrow. Please store water.', date: day() }];
  S.polls = [{ id: id(), title: 'Add CCTV at the back gate for ₱85,000?', options: ['Yes', 'No'], tally: [17, 4], voted: S.homes.filter(h => h.id !== ME).slice(0, 21).map(h => h.id), closes: day(6) }];
  S.filings = ['Annual financial statement prepared', 'Statement posted around the village', 'Annual reports submitted to DHSUD'].map(t => ({ id: id(), title: t, done: false }));
}
S = store.get(); if (!S?.homes) { seed(); store.set(); }

const home = x => S.homes.find(h => h.id === x) || fail('Choose a home.');
const find = (list, x) => S[list].find(r => r.id === x) || fail('That record no longer exists.');
const amount = a => Number.isInteger(a) && a > 0 ? a : fail('Enter an amount above zero.');
const text = (v, label) => String(v || '').trim() || fail(`Add ${label}.`);
// first date the hearing may be held
const hearingFrom = c => c.graceOn ? after(c.graceOn, 60) : after(c.noticeOn, 15);
function credit(h, amt) { h.balance -= amt; if (h.balance <= 0) { h.reminders = 0; h.standing = 'good'; S.cases.forEach(c => { if (c.homeId === h.id && c.stage !== 'dismissed') c.stage = 'settled'; }); } }

const routes = {
  'POST /payments'(b, _, role) {
    const h = home(role === 'resident' ? ME : b.homeId);
    if (S.payments.some(p => p.key && p.key === b.idempotencyKey)) return;
    const pending = role === 'resident', reference = b.method === 'Cash' ? b.reference || '' : text(b.reference, 'the reference number');
    if (reference && S.payments.some(p => p.reference === reference && p.method === b.method && ['pending', 'confirmed'].includes(p.status))) fail('That reference number was already used.');
    S.payments.unshift({ id: id(), key: b.idempotencyKey, homeId: h.id, amount: amount(b.amount), method: b.method, reference, status: pending ? 'pending' : 'confirmed', date: day() });
    if (!pending) credit(h, b.amount);
  },
  'POST /payments/:id/confirm'(b, x) { const p = find('payments', x); if (p.status !== 'pending') fail('Already handled.'); p.status = 'confirmed'; credit(home(p.homeId), p.amount); },
  'POST /payments/:id/reject'(b, x) { const p = find('payments', x); if (p.status !== 'pending') fail('Already handled.'); p.status = 'rejected'; },
  'POST /payments/:id/void'(b, x) { const p = find('payments', x); if (p.status !== 'confirmed') fail('Only confirmed payments can be voided.'); p.status = 'voided'; home(p.homeId).balance += p.amount; },
  'POST /homes/:id/reminders'(b, x) { home(x).reminders++; },
  'POST /homes/:id/cases'(b, x) {
    const h = home(x);
    if (h.balance < 3 * DUES) fail('A case needs at least three months unpaid.');
    if (h.reminders < 2) fail('Send at least two reminders first.');
    if (S.cases.some(c => c.homeId === x && ['notice', 'hearing', 'declared'].includes(c.stage))) fail('This home already has a case.');
    S.cases.unshift({ id: id(), homeId: x, stage: 'notice', noticeOn: day(), graceOn: null, hearingOn: null, yesVotes: null });
  },
  'POST /cases/:id/grace'(b, x) { const c = find('cases', x); if (c.stage !== 'notice' || c.graceOn) fail('Grace period is not available now.'); if (day() > after(c.noticeOn, 15)) fail('The 15 days to ask for grace have passed.'); c.graceOn = day(); },
  'POST /cases/:id/hearing'(b, x) { const c = find('cases', x); if (c.stage !== 'notice') fail('Hearing already recorded.'); if (day() < hearingFrom(c)) fail('Too early for a hearing.'); c.stage = 'hearing'; c.hearingOn = day(); },
  'POST /cases/:id/decision'(b, x) { const c = find('cases', x); if (c.stage !== 'hearing') fail('Hold the hearing first.'); if (!(b.yesVotes >= 0 && b.yesVotes <= 5)) fail('Enter 0 to 5 votes.'); c.yesVotes = b.yesVotes; c.stage = b.yesVotes >= 3 ? 'declared' : 'dismissed'; if (c.stage === 'declared') home(c.homeId).standing = 'delinquent'; },
  'POST /expenses'(b) { S.expenses.unshift({ id: id(), category: b.category, note: text(b.note, 'what it was for'), amount: amount(b.amount), receipt: text(b.receipt, 'the receipt number'), date: day() }); },
  'POST /passes'(b) { if (!b.date || b.date < day()) fail('Choose today or a later date.'); S.passes.unshift({ id: id(), homeId: ME, name: text(b.name, 'a visitor name'), kind: b.kind, date: b.date, code: code(), status: 'active' }); },
  'POST /passes/:id/cancel'(b, x) { find('passes', x).status = 'cancelled'; },
  'POST /gate-entries'(b) { b.entries.forEach(e => { if (S.entries.some(o => o.clientId === e.clientId)) return; S.entries.unshift(e); const p = S.passes.find(q => q.id === e.passId); if (p) p.status = e.direction === 'in' ? 'inside' : 'used'; }); },
  'POST /requests'(b) { S.requests.unshift({ id: id(), homeId: ME, type: b.type, detail: text(b.detail, 'some details'), status: 'open', date: day() }); },
  'PATCH /requests/:id'(b, x) { find('requests', x).status = b.status; },
  'POST /bookings'(b) { if (!b.date || b.date < day()) fail('Choose today or a later date.'); if (S.bookings.some(k => k.date === b.date && k.slot === b.slot)) fail('The clubhouse is already booked then. Try another slot.'); S.bookings.push({ id: id(), homeId: ME, date: b.date, slot: b.slot }); },
  'POST /notices'(b) { S.notices.unshift({ id: id(), title: text(b.title, 'a title'), body: text(b.body, 'a message'), date: day() }); },
  'POST /polls'(b) { if (!b.closes || b.closes < day()) fail('Choose a closing date.'); S.polls.unshift({ id: id(), title: text(b.title, 'a question'), options: ['Yes', 'No'], tally: [0, 0], voted: [], closes: b.closes }); },
  'POST /polls/:id/ballots'(b, x) { const p = find('polls', x); if (home(ME).standing !== 'good') fail('This home is not in good standing.'); if (p.closes < day()) fail('Voting has closed.'); if (p.voted.includes(ME)) fail('This home has already voted.'); if (!(b.option in p.options)) fail('Choose an answer.'); p.voted.push(ME); p.tally[b.option]++; },
  'PATCH /filings/:id'(b, x) { find('filings', x).done = b.done; },
  'POST /demo/skip'(b) { S.skip += b.days; }, 'POST /demo/reset'() { seed(); },
};

function bootstrap(role) {
  const s = clone(S), today = day(), year = now().getFullYear(), mine = r => r.homeId === ME;
  const out = { today, duesPerMonth: DUES, directors: 5, myHomeId: role === 'resident' ? ME : null, homes: s.homes, payments: s.payments, expenses: s.expenses, notices: s.notices, requests: s.requests, bookings: s.bookings, passes: s.passes, entries: s.entries,
    cases: s.cases.map(c => ({ ...c, hearingFrom: hearingFrom(c), graceUntil: after(c.noticeOn, 15) })),
    polls: s.polls.map(({ voted, tally, ...p }) => ({ ...p, turnout: voted.length, hasVoted: voted.includes(ME), closed: p.closes < today, tally: p.closes < today ? tally : null })),
    filings: s.filings, filingDue: after(`${year}-12-31`, 90), fiscalYear: year,
    collected: s.payments.filter(p => p.status === 'confirmed').reduce((a, p) => a + p.amount, 0) };
  if (role === 'board') return out;
  // Residents and guards never receive other homes' balances.
  out.homes = out.homes.map(h => role === 'resident' && h.id === ME ? h : { id: h.id, block: h.block, lot: h.lot });
  out.cases = role === 'resident' ? out.cases.filter(mine) : []; out.filings = [];
  if (role === 'resident') { for (const k of ['payments', 'passes', 'requests', 'bookings']) out[k] = out[k].filter(mine); out.entries = out.entries.filter(mine); }
  else { for (const k of ['payments', 'expenses', 'requests', 'bookings', 'polls']) out[k] = []; delete out.collected; }
  return out;
}
export async function handle(method, path, body, role) {
  if (method === 'GET') return bootstrap(role);
  const m = path.match(/^\/([\w-]+)(?:\/([\w-]+)(?:\/([\w-]+))?)?$/);
  let fn = routes[`${method} ${path}`], x;
  if (!fn && m) { x = m[2]; fn = routes[`${method} /${m[1]}/:id${m[3] ? '/' + m[3] : ''}`]; }
  if (!fn) fail('Unknown action.');
  fn(body || {}, x, role); store.set(); return null;
}
