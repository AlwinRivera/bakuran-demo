// Sample backend, kept in this browser. Delete once the real API is live.
// Its checks are the behaviour the front end expects from the server.
const KEY = 'bakuran-demo-6';
let DB, S; // S is the village being used
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, set() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch {} } };
const clone = x => JSON.parse(JSON.stringify(x));
const fail = m => { throw new Error(m); };
const id = () => Math.random().toString(36).slice(2, 9);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const now = () => { const d = new Date(); d.setDate(d.getDate() + (S?.skip || 0)); return d; };
const day = (n = 0) => { const d = now(); d.setDate(d.getDate() + n); return iso(d); };
const after = (date, n) => { const [y, m, d] = date.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const code = () => Array.from({ length: 6 }, () => 'ACDEFGHJKMNPQRTUVWXY34679'[Math.random() * 25 | 0]).join('');

const lastDay = (y, m) => `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`;
const PAY = 'GCash 0900 555 0100 (sample HOA account)\nBank: Sample Bank 000-555-0100';
const SLOTS = ['Morning', 'Afternoon', 'Evening'];
const DEMO_USER = 'sample@example.com';
const member = (role, name, email, position = '', lastLogin = null) => ({ id: 'm' + id(), role, name, email, position, lastLogin, active: true });
const blank = v => ({ skip: 0, village: v, members: [member('admin', 'You', DEMO_USER, '', day()), member('board', 'You', DEMO_USER, '', day())], mine: [], homes: [], payments: [], expenses: [], cases: [], passes: [], entries: [], requests: [], bookings: [], notices: [], polls: [], filings: ['Annual financial statement prepared', 'Statement posted around the village', 'Annual reports submitted to DHSUD'].map(t => ({ id: id(), title: t, done: false })) });
const makeHome = (block, lot, owner, balance, email = '') => ({ id: 'h' + id(), block, lot, owner, email, balance, rate: S.village.dues, reminders: 0, standing: 'good' });

function seedVillage(v, blocks, lots, owed) {
  const names = 'Reyes,Santos,Cruz,Bautista,Ocampo,Garcia,Mendoza,Torres,Flores,Villanueva,Ramos,Aquino,Castillo,Navarro,Domingo,Salazar,Mercado,Pascual,Soriano,Valdez,Manalo,Dizon,Lacson,Tolentino'.split(',');
  S = blank(v);
  blocks.forEach((b, bi) => { for (let l = 1; l <= lots; l++) { const i = bi * lots + l - 1, h = makeHome(b, String(l), names[i * 7 % 24] + (i > 23 ? ' family' : ''), owed(i) * v.dues); h.id = `b${bi + 1}l${l}`; if (owed(i) > 2) h.reminders = 2; S.homes.push(h); } });
  const H = S.homes, one = H.filter(h => h.balance === v.dues), late = H.filter(h => h.balance > 2 * v.dues), paid = H.filter(h => !h.balance), ME = one[2].id, second = paid[paid.length - 1];
  // the sample resident owns two houses
  Object.assign(second, { owner: one[2].owner }); one[2].email = second.email = DEMO_USER; S.mine = [ME, second.id];
  S.payments = paid.map((h, i) => ({ id: id(), homeId: h.id, amount: v.dues, method: ['GCash', 'Cash', 'Maya', 'Bank transfer'][i % 4], reference: 'SAMPLE' + (1040 + i), status: 'confirmed', date: day(-(i % 20) - 1) }));
  S.payments.unshift({ id: id(), homeId: one[0].id, amount: v.dues, method: 'GCash', reference: 'SAMPLE2207', status: 'pending', date: day(-1) }, { id: id(), homeId: one[3].id, amount: v.dues, method: 'Bank transfer', reference: 'SAMPLE2210', status: 'pending', date: day() });
  const scale = paid.length * v.dues / 4080000;
  S.expenses = [['Security', 'Guards, two shifts', 2200000], ['Streetlights', 'Electric bill', 485000], ['Garbage', 'Hauling, four trips', 320000], ['Repairs', 'Clubhouse roof leak', 260000]].map((e, i) => ({ id: id(), category: e[0], note: e[1], amount: Math.round(e[2] * scale / 5000) * 5000, receipt: 'OR-' + (310 + i), date: day(-3 - i * 4) }));
  S.cases = [{ id: id(), homeId: late[0].id, stage: 'notice', noticeOn: day(-9), graceOn: null, hearingOn: null, yesVotes: null }];
  S.passes = [['Ate Liza', 'Guest'], ['Aircon repair', 'Service']].map((p, i) => ({ id: id(), homeId: i ? H[5].id : ME, name: p[0], kind: p[1], date: day(), code: i ? 'RT47KM' : 'HC93QA', status: 'active' }));
  S.entries = [{ clientId: id(), name: 'Grocery rider', kind: 'Delivery', homeId: H[2].id, direction: 'in', at: new Date(Date.now() - 24e5).toISOString() }];
  S.requests = [{ id: id(), homeId: ME, type: 'Streetlight', detail: 'Light at the corner is out', status: 'open', date: day(-2) }, { id: id(), homeId: H[8].id, type: 'Noise', detail: 'Videoke past midnight', status: 'in progress', date: day(-1) }];
  S.bookings = [{ id: id(), homeId: H[9].id, date: day(7), slot: v.slots[v.slots.length - 1] }];
  S.notices = [{ id: id(), title: 'Water interruption', body: 'Whole village, 9 am to 3 pm tomorrow. Please store water.', date: day() }];
  S.members = [member('admin', 'You', DEMO_USER, '', day()), member('board', 'You', DEMO_USER, 'President', day()), member('board', 'Tess Ramos', 'treasurer@example.com', 'Treasurer', day(-3)), member('guard', 'Main gate phone', 'gate@example.com', '', day())];
  const n = Math.floor(H.length * .44), yes = Math.round(n * .8);
  S.polls = [{ id: id(), title: 'Add CCTV at the back gate for ₱85,000?', options: ['Yes', 'No'], tally: [yes, n - yes], voted: H.filter(h => !S.mine.includes(h.id)).slice(0, n).map(h => h.id), closes: day(6) }];
  return S;
}
function seed() {
  const first = { 3: 1, 7: 5, 10: 1, 16: 1, 20: 2, 22: 1, 25: 3, 29: 1, 31: 1, 34: 4, 38: 2, 41: 1, 44: 7, 46: 1 };
  const some = i => i % 17 === 3 ? 4 : i % 5 === 2 ? 1 : i % 23 === 9 ? 2 : 0;
  DB = { villages: {
    v1: seedVillage({ id: 'v1', name: 'Sampaguita Grove', city: 'Cavite', dues: 120000, directors: 5, fiscalEnd: 12, slots: SLOTS, payTo: PAY }, ['1', '2', '3', '4'], 12, i => first[i] || 0),
    v2: seedVillage({ id: 'v2', name: 'Mahogany Court', city: 'Cebu', dues: 65000, directors: 5, fiscalEnd: 12, slots: ['Whole day'], payTo: PAY }, ['A', 'B', 'C'], 6, some),
    v3: seedVillage({ id: 'v3', name: 'Narra Heights', city: 'Laguna', dues: 250000, directors: 7, fiscalEnd: 6, slots: SLOTS, payTo: PAY }, ['1', '2', '3', '4', '5', '6'], 20, some),
  } };
}
DB = store.get(); if (!DB?.villages) { seed(); store.set(); }

const home = x => S.homes.find(h => h.id === x) || fail('Choose a home.');
// a resident may own several homes; every resident action says which one
const own = b => S.mine.includes(b.homeId) ? home(b.homeId) : fail('Choose one of your homes.');
const find = (list, x) => S[list].find(r => r.id === x) || fail('That record no longer exists.');
const amount = a => Number.isInteger(a) && a > 0 ? a : fail('Enter an amount above zero.');
const cleanEmail = (v, empty) => { const e = String(v || '').trim().toLowerCase(); return (empty && !e) || /^\S+@\S+\.\S+$/.test(e) ? e : fail('Enter a valid email address.'); };
const text = (v, label) => String(v || '').trim() || fail(`Add ${label}.`);
// first date the hearing may be held
const hearingFrom = c => c.graceOn ? after(c.graceOn, 60) : after(c.noticeOn, 15);
// months are counted at the rate the balance was billed at, so a dues change never rewrites them
const monthsOwed = h => Math.max(0, Math.ceil(h.balance / h.rate));
function credit(h, amt) { h.balance -= amt; if (h.balance <= 0) { h.rate = S.village.dues; h.reminders = 0; h.standing = 'good'; S.cases.forEach(c => { if (c.homeId === h.id && c.stage !== 'dismissed') c.stage = 'settled'; }); } }

function settings(b) {
  const slots = (b.slots || []).map(x => String(x).trim()).filter(Boolean);
  if (!(Number.isInteger(b.directors) && b.directors > 0)) fail('Enter the number of directors.');
  if (!(b.fiscalEnd >= 1 && b.fiscalEnd <= 12)) fail('Choose when the fiscal year ends.');
  return { name: text(b.name, 'the village name'), city: String(b.city || '').trim(), dues: amount(b.dues), directors: b.directors, fiscalEnd: b.fiscalEnd, slots: [...new Set(slots)], payTo: String(b.payTo || '').trim().slice(0, 500) };
}
const routes = {
  'POST /payments'(b, _, role) {
    const h = role === 'resident' ? own(b) : home(b.homeId);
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
    if (monthsOwed(h) < 3) fail('A case needs at least three months unpaid.');
    if (h.reminders < 2) fail('Send at least two reminders first.');
    if (S.cases.some(c => c.homeId === x && ['notice', 'hearing', 'declared'].includes(c.stage))) fail('This home already has a case.');
    S.cases.unshift({ id: id(), homeId: x, stage: 'notice', noticeOn: day(), graceOn: null, hearingOn: null, yesVotes: null });
  },
  'POST /cases/:id/grace'(b, x) { const c = find('cases', x); if (c.stage !== 'notice' || c.graceOn) fail('Grace period is not available now.'); if (day() > after(c.noticeOn, 15)) fail('The 15 days to ask for grace have passed.'); c.graceOn = day(); },
  'POST /cases/:id/hearing'(b, x) { const c = find('cases', x); if (c.stage !== 'notice') fail('Hearing already recorded.'); if (day() < hearingFrom(c)) fail('Too early for a hearing.'); c.stage = 'hearing'; c.hearingOn = day(); },
  'POST /cases/:id/decision'(b, x) { const c = find('cases', x); if (c.stage !== 'hearing') fail('Hold the hearing first.'); if (!(b.yesVotes >= 0 && b.yesVotes <= S.village.directors)) fail('Enter 0 to 5 votes.'); c.yesVotes = b.yesVotes; c.stage = b.yesVotes > S.village.directors / 2 ? 'declared' : 'dismissed'; if (c.stage === 'declared') home(c.homeId).standing = 'delinquent'; },
  'POST /expenses'(b) { S.expenses.unshift({ id: id(), category: b.category, note: text(b.note, 'what it was for'), amount: amount(b.amount), receipt: text(b.receipt, 'the receipt number'), date: day() }); },
  'POST /passes'(b) { if (!b.date || b.date < day()) fail('Choose today or a later date.'); S.passes.unshift({ id: id(), homeId: own(b).id, name: text(b.name, 'a visitor name'), kind: b.kind, date: b.date, code: code(), status: 'active' }); },
  'POST /passes/:id/cancel'(b, x) { find('passes', x).status = 'cancelled'; },
  'POST /gate-entries'(b) { b.entries.forEach(e => { if (S.entries.some(o => o.clientId === e.clientId)) return; S.entries.unshift(e); const p = S.passes.find(q => q.id === e.passId); if (p) p.status = e.direction === 'in' ? 'inside' : 'used'; }); },
  'POST /requests'(b) { S.requests.unshift({ id: id(), homeId: own(b).id, type: b.type, detail: text(b.detail, 'some details'), status: 'open', date: day() }); },
  'PATCH /requests/:id'(b, x) { find('requests', x).status = b.status; },
  'POST /bookings'(b) { if (!b.date || b.date < day()) fail('Choose today or a later date.'); if (!S.village.slots.includes(b.slot)) fail('Choose a time.'); if (S.bookings.some(k => k.date === b.date && k.slot === b.slot)) fail('The clubhouse is already booked then. Try another slot.'); S.bookings.push({ id: id(), homeId: own(b).id, date: b.date, slot: b.slot }); },
  'POST /notices'(b) { S.notices.unshift({ id: id(), title: text(b.title, 'a title'), body: text(b.body, 'a message'), date: day() }); },
  'POST /polls'(b) { if (!b.closes || b.closes < day()) fail('Choose a closing date.'); S.polls.unshift({ id: id(), title: text(b.title, 'a question'), options: ['Yes', 'No'], tally: [0, 0], voted: [], closes: b.closes }); },
  'POST /polls/:id/ballots'(b, x) { const p = find('polls', x); const h = own(b); if (h.standing !== 'good') fail('This home is not in good standing.'); if (p.closes < day()) fail('Voting has closed.'); if (p.voted.includes(h.id)) fail('This home has already voted.'); if (!(b.option in p.options)) fail('Choose an answer.'); p.voted.push(h.id); p.tally[b.option]++; },
  'PATCH /filings/:id'(b, x) { find('filings', x).done = b.done; },
  'PATCH /settings'(b) { S.village = { ...S.village, ...settings(b) }; S.homes.forEach(h => { if (h.balance <= 0) h.rate = S.village.dues; }); },
  'POST /homes/import'(b) {
    if (!b.homes?.length) fail('No homes to add.');
    const key = h => `${h.block}|${h.lot}`.toLowerCase(), seen = new Set(S.homes.map(key));
    const rows = b.homes.map(h => ({ block: text(h.block, 'a block for every home'), lot: text(h.lot, 'a lot for every home'), owner: text(h.owner, 'an owner for every home'), balance: Number.isInteger(h.balance) && h.balance >= 0 ? h.balance : fail('Check the balances.') }));
    rows.forEach((h, i) => { h.email = String(b.homes[i].email || '').trim().toLowerCase(); if (seen.has(key(h))) fail(`Block ${h.block} Lot ${h.lot} is already in the village.`); seen.add(key(h)); });
    S.homes.push(...rows.map(h => makeHome(h.block, h.lot, h.owner, h.balance, h.email))); if (!S.mine.length) S.mine = [S.homes[0].id];
  },
  'PATCH /homes/:id'(b, x) { const h = home(x); const owner = text(b.owner, 'an owner'); h.email = cleanEmail(b.email, true); h.owner = owner; },
  'POST /members'(b) {
    if (!['admin', 'board', 'guard'].includes(b.role)) fail('Choose a role.');
    const email = cleanEmail(b.email); if (S.members.some(m => m.email === email && m.role === b.role)) fail('That email already has this role.');
    S.members.push(member(b.role, text(b.name, 'a name'), email, String(b.position || '').trim()));
  },
  'PATCH /members/:id'(b, x) {
    const m = find('members', x);
    if (m.email === DEMO_USER) fail('You cannot deactivate yourself. Ask another admin.');
    m.active = !!b.active;
  },
  'POST /demo/skip'(b) { S.skip += b.days; }, 'POST /demo/reset'() { seed(); },
};

function bootstrap(role) {
  const s = clone(S), today = day(), year = now().getFullYear(), mine = r => S.mine.includes(r.homeId);
  const yearEnd = [year - 1, year, year + 1].map(y => lastDay(y, S.village.fiscalEnd)).find(d => after(d, 90) >= today);
  const out = { today, village: s.village, duesPerMonth: s.village.dues, directors: s.village.directors, myHomeIds: role === 'resident' ? S.mine : [], homes: s.homes.map(({ rate, ...h }) => ({ ...h, monthsOwed: monthsOwed({ ...h, rate }) })), payments: s.payments, expenses: s.expenses, notices: s.notices, requests: s.requests, bookings: s.bookings, passes: s.passes, entries: s.entries,
    cases: s.cases.map(c => ({ ...c, hearingFrom: hearingFrom(c), graceUntil: after(c.noticeOn, 15) })),
    polls: s.polls.map(({ voted, tally, ...p }) => ({ ...p, turnout: voted.length, votedHomeIds: role === 'resident' ? S.mine.filter(h => voted.includes(h)) : [], closed: p.closes < today, tally: p.closes < today ? tally : null })),
    filings: s.filings, members: s.members.map(m => ({ ...m, you: m.email === DEMO_USER })), filingDue: after(yearEnd, 90), fiscalYearEnd: yearEnd,
    collected: s.payments.filter(p => p.status === 'confirmed').reduce((a, p) => a + p.amount, 0) };
  if (role === 'board') { delete out.members; return out; }
  // Residents and guards never receive other homes' balances.
  out.homes = out.homes.map(h => role === 'resident' && S.mine.includes(h.id) ? h : { id: h.id, block: h.block, lot: h.lot });
  out.cases = role === 'resident' ? out.cases.filter(mine) : []; out.filings = []; if (role !== 'admin') delete out.members; if (role === 'admin') { out.passes = []; out.entries = []; }
  if (role === 'resident') { for (const k of ['payments', 'passes', 'requests', 'bookings']) out[k] = out[k].filter(mine); out.entries = out.entries.filter(mine); }
  else { for (const k of ['payments', 'expenses', 'requests', 'bookings', 'polls']) out[k] = []; delete out.collected; }
  return out;
}
const DEMO_PASSWORD = 'demo1234';
function auth(path, body) {
  if (path === '/auth/forgot-password') cleanEmail(body.email);
  if (path === '/auth/reset-password' && String(body.password).length < 8) fail('Use at least 8 characters.');
  if (path === '/auth/login' && body.password !== DEMO_PASSWORD) fail('Email or password is incorrect.');
  if (path !== '/auth/login' && path !== '/me') return null;
  return { email: body?.email || DEMO_USER, canAddVillage: true, memberships: Object.keys(DB.villages).flatMap(v => ['board', 'resident', 'guard', 'admin'].map(role => ({ villageId: v, role }))) };
}
export async function handle(method, path, body, role) {
  if (path === '/me' || path.startsWith('/auth/')) return auth(path, body);
  if (path === '/villages') {
    if (method === 'GET') return Object.values(DB.villages).map(v => ({ id: v.village.id, name: v.village.name, city: v.village.city, homes: v.homes.length }));
    const v = { id: 'v' + id(), ...settings(body) }; DB.villages[v.id] = blank(v); store.set(); return { id: v.id };
  }
  const [, vid, rest] = path.match(/^\/villages\/([^/]+)(\/.*)$/) || fail('Unknown action.');
  S = DB.villages[vid] || fail('That village no longer exists.'); path = rest;
  if (method === 'GET') return bootstrap(role);
  const m = path.match(/^\/([\w-]+)(?:\/([\w-]+)(?:\/([\w-]+))?)?$/);
  let fn = routes[`${method} ${path}`], x;
  if (!fn && m) { x = m[2]; fn = routes[`${method} /${m[1]}/:id${m[3] ? '/' + m[3] : ''}`]; }
  if (!fn) fail('Unknown action.');
  fn(body || {}, x, role); store.set(); return null;
}
