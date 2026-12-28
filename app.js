import * as api from './api.js';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const peso = c => (c < 0 ? '−₱' : '₱') + (Math.abs(c) / 100).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }); };
const time = s => new Date(s).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// ---- state ----
const ui = read('bakuran-ui', { fil: false, drafts: {}, queue: [], offline: false, gates: {}, village: null });
ui.gates ||= {}; ui.queue = ui.queue.filter(e => e.villageId);
ui.filter = 'all'; ui.openHome = null; ui.checked = null;
let D, me = null, login = null, villages = [], role = 'board', tab = 'homes', payKey = api.newKey();
const keep = () => save('bakuran-ui', { fil: ui.fil, drafts: ui.drafts, queue: ui.queue, offline: ui.offline, gates: ui.gates, village: ui.village, home: ui.home, me: api.isDemo ? null : ui.me });
const staff = () => role === 'board' || role === 'admin';
const t = (en, fil) => ui.fil && (login || !staff()) ? fil : en;
const TABS = {
  board: [['homes', 'Homes'], ['money', 'Money'], ['cases', 'Cases'], ['community', 'Community'], ['filings', 'Filings'], ['setup', 'Setup', '', 'hidden']],
  resident: [['home', 'Home', 'Bahay'], ['visitors', 'Visitors', 'Bisita'], ['requests', 'Requests', 'Hiling'], ['votes', 'Votes', 'Boto']],
  guard: [['gate', 'Gate', 'Gate']],
  admin: [['accounts', 'Accounts']],
};
const label = x => esc(labelText(x));
const labelText = x => { const h = D.homes.find(h => h.id === x); return h ? `Block ${h.block} Lot ${h.lot}` : 'Unknown home'; };
const months = h => h.monthsOwed;
const blocks = () => [...new Set(D.homes.map(h => h.block))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const draft = x => `${ui.village}:${x}`;
const mineQueued = () => ui.queue.filter(e => e.villageId === ui.village);
const offline = () => ui.offline || !navigator.onLine;

// ---- small pieces ----
const btn = (text, act, x = '', cls = 'b', extra = '') => `<button type="button" class="${cls}" data-do="${act}" data-id="${esc(x)}" ${extra}>${text}</button>`;
const input = (id, name, text, attrs = '') => `<label for="${id}">${text}<input id="${id}" name="${name}" ${attrs}></label>`;
const select = (id, name, text, opts) => `<label for="${id}">${text}<select id="${id}" name="${name}">${opts.map(o => { const [v, l] = [].concat(o, o); return `<option value="${esc(v)}">${esc(l)}</option>`; }).join('')}</select></label>`;
const list = (rows, empty) => rows.length ? `<ul class="list">${rows.join('')}</ul>` : `<p class="soft">${empty}</p>`;
const row = (title, sub, end = '') => `<li><div><strong>${title}</strong><small>${sub}</small></div>${end}</li>`;
const house = n => `<svg viewBox="0 0 60 50" aria-hidden="true"><path class="w" d="M9 22h42v27H9z"/><path class="s" d="M36 22h15v27H36z"/><path class="r" d="M3 24 17 5h27l13 19z"/><path class="d" d="M17 31h10v18H17z"/>${n ? `<text x="43" y="42" text-anchor="middle" font-size="15" font-weight="800" fill="#5c0a2d">${n}</text>` : '<path class="d" d="M39 30h8v8h-8z"/>'}</svg>`;
const methods = [['GCash'], ['Maya'], ['Bank transfer'], ['Cash']].map(m => m[0]);
const spend = () => { const g = {}; D.expenses.forEach(e => g[e.category] = (g[e.category] || 0) + e.amount); const all = Object.entries(g).sort((a, b) => b[1] - a[1]), max = all[0]?.[1] || 1; if (!all.length) return `<p class="soft">${t('No expenses yet.', 'Wala pang gastos.')}</p>`; return `<div class="bars">${all.map(([k, v]) => `<div><span>${esc(k)}<b class="amt">${peso(v)}</b></span><i style="width:${v / max * 100}%"></i></div>`).join('')}</div>`; };
// Residents can own several homes in a village. One is chosen at a time; every screen and action follows it.
const myHome = () => D.myHomeIds.includes(ui.home?.[ui.village]) ? ui.home[ui.village] : D.myHomeIds[0];
const votedHere = p => p.votedHomeIds.includes(myHome());
const forHome = d => { const id = myHome(), only = l => l.filter(r => r.homeId === id); return { ...d, payments: only(d.payments), passes: only(d.passes), entries: only(d.entries), requests: only(d.requests), bookings: only(d.bookings), cases: only(d.cases) }; };
const homePicker = () => D.myHomeIds.length < 2 ? '' : `<div class="field pick"><div class="wrap chips" role="group" aria-label="${t('Your homes', 'Mga bahay ninyo')}">${D.myHomeIds.map(x => { const h = D.homes.find(h => h.id === x); return `<button data-do="pickHome" data-id="${esc(x)}" aria-pressed="${x === myHome()}">${label(x)}${h.balance > 0 ? `, ${peso(h.balance)}` : ''}</button>`; }).join('')}</div></div>`;
const pollCard = p => `<div class="case"><h3>${esc(p.title)}</h3><p class="soft">${p.turnout} of ${D.homes.length} ${t('homes voted', 'bahay ang bumoto')}. ${t('Closes', 'Magsasara')} ${date(p.closes)}.</p>${p.tally ? p.options.map((o, i) => `<p>${esc(o)}: <b>${p.tally[i]}</b></p>`).join('') : role === 'resident' && !votedHere(p) ? `<div class="acts">${p.options.map((o, i) => btn(esc(o), 'ballot', p.id, i ? 'g' : 'b', `data-n="${i}"`)).join('')}</div>` : `<p class="tag">${votedHere(p) && role === 'resident' ? t('Your home has voted.', 'Nakaboto na ang bahay ninyo.') + ' ' : ''}${t('Results show when voting closes.', 'Lalabas ang resulta pagsara ng botohan.')}</p>`}</div>`;

// ---- screens ----
const V = {
  homes() {
    if (!D.homes.length) return `<div class="field"><div class="wrap"><h1>Add the homes in ${esc(D.village.name)}</h1><p class="soft">Paste your homeowner list from Excel and the village map builds itself.</p>${btn('Add homes', 'goSetup')}</div></div>`;
    const paid = D.homes.filter(h => h.balance <= 0).length, late = D.homes.filter(h => months(h) > 2).length, due = D.homes.length - paid - late;
    const pend = D.payments.filter(p => p.status === 'pending');
    return `<div class="field"><div class="wrap"><h1>${paid} of ${D.homes.length} homes are paid up</h1><p class="soft">${peso(D.homes.reduce((a, h) => a + Math.max(0, h.balance), 0))} still unpaid. Tap a house to record a payment. The number is months owed.</p>
    <div class="chips">${[['all', 'All'], ['paid', `Paid ${paid}`], ['due', `1–2 months ${due}`], ['late', `3 or more ${late}`]].map(([k, l]) => `<button data-do="filter" data-id="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join('')}<input id="homeSearch" type="search" placeholder="Find owner or lot" aria-label="Find owner or lot"></div>
    <div class="map">${blocks().map(b => `<div class="block"><b>Block ${esc(b)}</b>${D.homes.filter(h => h.block === b).map(h => { const m = Math.max(0, months(h)), k = m > 2 ? 'late' : m ? 'due' : 'paid'; return `<button class="h ${k}" data-do="openHome" data-id="${h.id}" data-k="${k}" data-q="${esc(`${h.owner} block ${h.block} lot ${h.lot}`.toLowerCase())}" aria-label="${label(h.id)}, ${esc(h.owner)}, ${m ? m + ' months owed' : 'paid'}">${house(m)}${esc(h.lot)}</button>`; }).join('')}</div>`).join('')}</div></div></div>
    <section class="wrap"><h2>Payments to check</h2>${list(pend.map(p => row(`${label(p.homeId)}, ${peso(p.amount)}`, `${esc(p.method)} ref ${esc(p.reference)}, ${date(p.date)}`, `<div class="acts">${btn('Confirm', 'confirmPay', p.id)}${btn('Reject', 'rejectPay', p.id, 'g')}</div>`)), 'Nothing waiting.')}</section>`;
  },
  money() {
    const out = D.expenses.reduce((a, e) => a + e.amount, 0);
    return `<div class="field"><div class="wrap"><p class="soft">Collected less spent</p><div class="big">${peso(D.collected - out)}</div><p>${peso(D.collected)} collected, ${peso(out)} spent. Residents see these totals and every expense.</p></div></div>
    <section class="wrap cols"><div><h2>Where it went</h2>${spend()}</div><form data-do="expense"><h2>Record an expense</h2>${select('exCat', 'category', 'Category', ['Security', 'Streetlights', 'Garbage', 'Repairs', 'Office', 'Events'])}${input('exNote', 'note', 'What it was for', 'required')}${input('exAmt', 'amount', 'Amount in pesos', 'type="number" min="1" step="0.01" inputmode="decimal" required')}${input('exRec', 'receipt', 'Receipt number', 'required')}<button class="b">Save expense</button></form></section>
    <section class="wrap cols"><div><h2>Expenses</h2>${list(D.expenses.map(e => row(esc(e.note), `${esc(e.category)}, ${esc(e.receipt)}, ${date(e.date)}`, `<span class="amt">${peso(e.amount)}</span>`)), 'No expenses yet.')}</div>
    <div><h2>Latest payments</h2>${list(D.payments.filter(p => ['confirmed', 'voided'].includes(p.status)).slice(0, 8).map(p => row(`${label(p.homeId)}, ${peso(p.amount)}`, `${esc(p.method)}, ${date(p.date)}${p.status === 'voided' ? ', voided' : ''}`, p.status === 'confirmed' ? btn('Void', 'voidPay', p.id, 'g') : '')), 'No payments yet.')}</div></section>`;
  },
  cases() {
    return `<div class="field"><div class="wrap"><h1>No sanction before due process</h1><p class="soft">Each step stays locked until the required days have passed. Open a case from a home with three or more months unpaid.</p></div></div>
    <section class="wrap">${D.cases.map(c => { const h = D.homes.find(h => h.id === c.homeId), early = D.today < c.hearingFrom, st = c.stage, closed = ['settled', 'dismissed', 'declared'].includes(st);
      return `<div class="case"><h2>${label(c.homeId)}, ${esc(h.owner)}</h2><p>${peso(Math.max(0, h.balance))} unpaid. <span class="tag">${{ notice: 'Waiting for the member', hearing: 'Ready for board vote', declared: 'Declared delinquent', dismissed: 'Dismissed by the board', settled: 'Settled in full' }[st]}</span></p>
      ${st === 'settled' ? '' : `<ol class="steps"><li class="done"><span>Reminders sent: ${h.reminders}</span></li><li class="done"><span>Written notice served ${date(c.noticeOn)}</span></li><li class="${st === 'notice' ? 'now' : 'done'}"><span>${c.graceOn ? `60-day grace period, asked ${date(c.graceOn)}` : `15 days to explain, until ${date(c.graceUntil)}`}</span></li><li class="${c.hearingOn ? 'done' : ''}"><span>Hearing ${c.hearingOn ? 'held ' + date(c.hearingOn) : 'from ' + date(c.hearingFrom)}</span></li><li class="${st === 'hearing' ? 'now' : closed ? 'done' : ''}"><span>Board vote ${c.yesVotes === null ? `needs ${Math.floor(D.directors / 2) + 1} of ${D.directors} directors` : `${c.yesVotes} of ${D.directors} in favour`}</span></li></ol>`}
      <div class="acts">${st === 'notice' ? btn('Record hearing', 'hearing', c.id, 'b', early ? 'disabled' : '') + (!c.graceOn && D.today <= c.graceUntil ? btn('Member asked for grace', 'grace', c.id, 'g') : '') + (api.isDemo && early ? btn('Skip 15 days (demo)', 'skip', '', 'g') : '') : ''}${st === 'hearing' ? `<form data-do="decision" data-id="${c.id}">${input('yes' + c.id, 'yesVotes', 'Directors in favour', `type="number" min="0" max="${D.directors}" required`)}<button class="b">Record board vote</button></form>` : ''}</div></div>`; }).join('') || '<p>No cases.</p>'}
    <div class="note"><small>Steps follow the 2024 revised rules of RA 9904, sections 16 and 17. Have a lawyer check them against each association's bylaws.</small></div></section>`;
  },
  community() {
    return `<section class="wrap cols"><div><h1>Community</h1><p class="soft">Requests from residents</p>${list(D.requests.map(r => row(`${esc(r.type)}, ${label(r.homeId)}`, `${esc(r.detail)}. ${date(r.date)}`, r.status === 'done' ? '<span class="tag">Done</span>' : btn(r.status === 'open' ? 'Start' : 'Mark done', 'moveReq', r.id, 'g', `data-n="${r.status === 'open' ? 'in progress' : 'done'}"`))), 'No requests.')}<h2 style="margin-top:28px">Clubhouse bookings</h2>${list(D.bookings.map(b => row(date(b.date), `${esc(b.slot)}, ${label(b.homeId)}`)), 'No bookings.')}</div>
    <form data-do="notice"><h2>Post a notice</h2>${input('noT', 'title', 'Title', 'required')}<label for="noB">Message<textarea id="noB" name="body" rows="4" required></textarea></label><button class="b">Post to all residents</button></form></section>
    <section class="wrap cols"><div><h2>Votes</h2>${D.polls.map(pollCard).join('') || '<p class="soft">No votes yet.</p>'}</div><form data-do="poll"><h2>Start a yes or no vote</h2>${input('poT', 'title', 'Question', 'required')}${input('poC', 'closes', 'Closes on', `type="date" min="${D.today}" required`)}<button class="b">Open voting</button></form></section>`;
  },
  filings() {
    const left = Math.round((new Date(D.filingDue) - new Date(D.today)) / 864e5);
    return `<div class="field"><div class="wrap"><p class="soft">Annual report for the year ending ${date(D.fiscalYearEnd)}, due ${date(D.filingDue)}</p><div class="big">${left} days left</div><p>Due 90 days after the fiscal year ends.</p></div></div><section class="wrap">${list(D.filings.map(f => row(esc(f.title), f.done ? 'Done' : 'Not done yet', btn(f.done ? 'Undo' : 'Mark done', 'filing', f.id, f.done ? 'g' : 'b', `data-n="${f.done ? '' : 1}"`))), '')}${api.isDemo ? `<div class="acts" style="margin-top:28px">${btn('Reset all sample villages', 'reset', '', 'g')}</div>` : ''}</section>`;
  },
  home() {
    const h = D.homes.find(h => h.id === myHome()), pend = D.payments.find(p => p.status === 'pending');
    return `<div class="field"><div class="wrap"><p class="soft">${label(h.id)}</p><div class="big">${peso(Math.abs(h.balance))}</div><p>${h.balance > 0 ? t('due now', 'kailangang bayaran') : h.balance < 0 ? t('credit for next month', 'credit sa susunod na buwan') : t('You are paid up. Salamat!', 'Bayad na kayo. Salamat!')}</p>${pend ? `<p>${t('We are checking your payment of', 'Tinitingnan pa ang bayad ninyong')} ${peso(pend.amount)}.</p>` : btn(t('Pay dues', 'Magbayad ng dues'), 'openPay')}</div></div>
    <section class="wrap cols"><div><h2>${t('Notices', 'Mga paalala')}</h2>${list(D.notices.map(n => row(esc(n.title), `${esc(n.body)} ${date(n.date)}`)), t('No notices.', 'Walang paalala.'))}${D.cases.filter(c => ['notice', 'hearing'].includes(c.stage)).map(c => `<div class="note"><b>${t('You have a delinquency notice.', 'May delinquency notice kayo.')}</b> ${t('Explain or ask for grace by', 'Magpaliwanag o humingi ng palugit hanggang')} ${date(c.graceUntil)}.</div>`).join('')}</div><div><h2>${t('Where dues went', 'Saan napunta ang dues')}</h2>${spend()}</div></section>
    <section class="wrap cols"><div><h2>${t('Every expense', 'Lahat ng gastos')}</h2>${list(D.expenses.map(e => row(esc(e.note), `${esc(e.receipt)}, ${date(e.date)}`, `<span class="amt">${peso(e.amount)}</span>`)), t('None yet.', 'Wala pa.'))}</div><div><h2>${t('Your payments', 'Mga bayad ninyo')}</h2>${list(D.payments.map(p => row(peso(p.amount), `${esc(p.method)} ${esc(p.reference)}, ${date(p.date)}`, `<span class="tag">${p.status}</span>`)), t('No payments yet.', 'Wala pang bayad.'))}</div></section>`;
  },
  visitors() {
    const live = D.passes.filter(p => ['active', 'inside'].includes(p.status) && p.date >= D.today);
    return `<div class="field"><div class="wrap cols"><div><h1>${t('Visitor passes', 'Pass ng bisita')}</h1><p class="soft">${t('Send the code to your visitor. The guard scans or types it.', 'Ipadala ang code sa bisita. I-scan o i-type ito ng guard.')}</p></div><div>${live.map(p => `<div class="pass"><div data-qr="${esc(p.code)}"></div><div class="code">${esc(p.code)}</div><b>${esc(p.name)}</b><span>${date(p.date)}${p.status === 'inside' ? ', ' + t('inside now', 'nasa loob') : ''}</span><div class="acts"><button class="b" style="background:#9c1149;color:#fff" data-do="copyPass" data-id="${p.id}">${t('Copy message', 'Kopyahin')}</button><button class="g" style="color:#9c1149;box-shadow:inset 0 0 0 1.5px #ddb" data-do="cancelPass" data-id="${p.id}">${t('Cancel', 'Kanselahin')}</button></div></div>`).join('') || t('No active passes.', 'Walang aktibong pass.')}</div></div></div>
    <section class="wrap cols"><form data-do="pass"><h2>${t('New pass', 'Bagong pass')}</h2>${input('paN', 'name', t('Visitor name', 'Pangalan ng bisita'), 'required')}${select('paK', 'kind', t('Type', 'Uri'), [['Guest', t('Guest', 'Bisita')], ['Service', t('Service or repair', 'Serbisyo o repair')], ['Helper', t('Helper', 'Kasambahay')]])}${input('paD', 'date', t('Date', 'Petsa'), `type="date" min="${D.today}" value="${D.today}" required`)}<button class="b">${t('Create pass', 'Gumawa ng pass')}</button></form><div><h2>${t('At the gate', 'Sa gate')}</h2>${list(D.entries.map(e => row(esc(e.name), `${e.direction === 'in' ? t('Entered', 'Pumasok') : t('Left', 'Lumabas')} ${time(e.at)}`)), t('No entries for your home yet.', 'Wala pang pumasok para sa inyo.'))}</div></section>`;
  },
  requests() {
    return `<section class="wrap cols"><div><h1>${t('Requests', 'Mga hiling')}</h1>${list(D.requests.map(r => row(esc(r.type), `${esc(r.detail)}. ${date(r.date)}`, `<span class="tag">${r.status}</span>`)), t('Nothing open.', 'Wala pa.'))}</div><form data-do="request"><h2>${t('Report something', 'Mag-report')}</h2>${select('rqT', 'type', t('About', 'Tungkol sa'), ['Streetlight', 'Garbage', 'Road', 'Noise', 'Water', 'Other'])}<label for="rqD">${t('Details', 'Detalye')}<textarea id="rqD" name="detail" rows="3" required></textarea></label><button class="b">${t('Send to the board', 'Ipadala sa board')}</button></form></section>
    <section class="wrap cols">${D.village.slots.length ? `<form data-do="booking"><h2>${t('Book the clubhouse', 'Mag-book ng clubhouse')}</h2>${input('bkD', 'date', t('Date', 'Petsa'), `type="date" min="${D.today}" required`)}${select('bkS', 'slot', t('Time', 'Oras'), D.village.slots)}<button class="b">${t('Book', 'I-book')}</button></form>` : ''}<div><h2>${t('Your bookings', 'Mga booking ninyo')}</h2>${list(D.bookings.map(b => row(date(b.date), esc(b.slot))), t('No bookings.', 'Walang booking.'))}</div></section>`;
  },
  votes() { return `<section class="wrap"><h1>${t('One home, one vote', 'Isang bahay, isang boto')}</h1><p class="soft">${t('Your answer is never shown with your name.', 'Hindi ipapakita ang sagot kasama ang pangalan ninyo.')}</p>${D.polls.map(pollCard).join('')}</section>`; },
  gate() {
    const c = ui.checked, queue = mineQueued(), qd = new Map(queue.map(e => [e.passId, e.direction]));
    const st = p => qd.has(p.id) ? (qd.get(p.id) === 'in' ? 'inside' : 'used') : p.status;
    const today = D.passes.filter(p => p.date === D.today && ['active', 'inside'].includes(st(p)));
    const p = c?.pass, s = p && st(p), ok = p && p.date === D.today && ['active', 'inside'].includes(s);
    return `<div class="field gate"><div class="wrap cols"><form data-do="check"><h1>${t('Check a pass', 'Tingnan ang pass')}</h1><input id="gateCode" name="code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123" aria-label="Pass code" required><button class="b">${t('Check code', 'I-check')}</button>${btn(t('Scan QR with camera', 'I-scan ang QR'), 'scan', '', 'g')}</form><div>${c ? `<div class="pass"><div class="code">${ok ? t('Pass is good', 'Valid ang pass') : t('Do not admit yet', 'Huwag munang papasukin')}</div>${p ? `<b>${esc(p.name)}, ${esc(p.kind)}</b><span>${label(p.homeId)}, ${date(p.date)}</span>` : ''}${ok ? `<button class="b" style="background:#9c1149;color:#fff" data-do="passMove" data-id="${p.id}" data-n="${s === 'inside' ? 'out' : 'in'}">${s === 'inside' ? t('Record exit', 'Itala ang labas') : t('Let in', 'Papasukin')}</button>` : `<span>${p ? t('This pass is for another day, used or cancelled.', 'Ibang araw, nagamit na o kanselado ang pass.') : t('Code not found. Call the home.', 'Walang ganitong code. Tawagan ang bahay.')}</span>`}</div>` : ''}<p>${offline() ? t('Offline. Entries are saved on this phone.', 'Offline. Nakatago ang entries sa phone na ito.') : t('Online', 'Online')}${queue.length ? ` ${queue.length} ${t('waiting to send.', 'hindi pa naipapadala.')}` : ''}</p>${api.isDemo ? btn(ui.offline ? 'Reconnect (demo)' : 'Go offline (demo)', 'offline', '', 'g') : ui.queue.length ? btn('Send now', 'sync', '', 'g') : ''}</div></div></div>
    <section class="wrap cols"><form data-do="walkin"><h2>${t('Delivery or walk-in', 'Delivery o walk-in')}</h2><p class="soft">${t('Never charge deliveries a gate fee.', 'Huwag singilin ng gate fee ang delivery.')}</p>${input('wkN', 'name', t('Name or company', 'Pangalan o kumpanya'), 'required')}${select('wkK', 'kind', t('Type', 'Uri'), ['Delivery', 'Walk-in', 'Utility'])}${select('wkH', 'homeId', t('Going to', 'Pupunta sa'), D.homes.map(h => [h.id, labelText(h.id)]))}<button class="b">${t('Log entry', 'Itala ang pasok')}</button></form>
    <div><h2>${t('Expected today', 'Inaasahan ngayon')}</h2>${list(today.map(p => row(esc(p.name), `${label(p.homeId)}, ${esc(p.kind)}`, btn(st(p) === 'inside' ? t('Record exit', 'Labas') : t('Let in', 'Papasukin'), 'passMove', p.id, st(p) === 'inside' ? 'g' : 'b', `data-n="${st(p) === 'inside' ? 'out' : 'in'}"`))), t('No one expected.', 'Walang inaasahan.'))}<h2 style="margin-top:28px">${t('Gate log', 'Talaan')}</h2>${list([...queue.map(e => ({ ...e, q: 1 })).reverse(), ...D.entries].slice(0, 20).map(e => row(esc(e.name), `${e.direction === 'in' ? t('In', 'Pasok') : t('Out', 'Labas')} ${time(e.at)}, ${label(e.homeId)}${e.q ? ', ' + t('not sent yet', 'hindi pa naipapadala') : ''}`)), '')}</div></section>`;
  },
};

V.setup = () => `<section class="wrap cols"><form data-do="settings"><h1>Village setup</h1>${villageFields('st', D.village)}<p class="soft"><small>New dues apply from the next billing. Balances already billed stay the same.</small></p><button class="b">Save settings</button></form>
  <form data-do="importHomes"><h2>Add homes</h2><p>${D.homes.length} homes so far. In Excel, copy these columns in this order, then paste them here: <b>Block, Lot, Owner, Unpaid balance, Email</b>. Balance and email can be empty, but owners need an email to log in.</p><label for="imL">Homeowner list<textarea id="imL" name="list" rows="8" placeholder="1	1	Maria Santos	0	maria@example.com" required></textarea></label><label for="imF">Or choose a CSV file<input id="imF" type="file" accept=".csv,.tsv,.txt"></label><div id="imP" role="status"></div><button class="b">Add these homes</button></form></section>`;

V.accounts = () => {
  const group = (r, title, none) => `<h2 style="margin-top:28px">${title}</h2>${list(D.members.filter(m => m.role === r).map(m => row(`${esc(m.name)}${m.you && m.name !== 'You' ? ' (you)' : ''}`, `${m.position ? esc(m.position) + ', ' : ''}${esc(m.email)}<br>${!m.active ? 'Deactivated' : m.lastLogin ? 'Last login ' + date(m.lastLogin) : 'Has not logged in yet'}`, m.you ? '' : m.active ? btn('Deactivate', 'askDeactivate', m.id, 'g') : btn('Activate', 'activate', m.id))), none)}`;
  return `<section class="wrap cols"><div><h1>Accounts</h1><p class="soft" style="margin-top:8px">People who can open ${esc(D.village.name)}. Homeowners are added with their homes.</p>${group('admin', 'HOA admins', '')}${group('board', 'Board', 'No board members yet.')}${group('guard', 'Guards', 'No guards yet. Add one so the gate can start using the app.')}</div>
  <form data-do="member"><h2>Add an account</h2>${select('mbR', 'role', 'Role', [['board', 'Board member'], ['guard', 'Guard'], ['admin', 'HOA admin']])}${input('mbN', 'name', 'Name', 'required maxlength="80" placeholder="Person, or Main gate phone"')}${input('mbE', 'email', 'Email', 'type="email" required maxlength="254" autocomplete="off"')}${select('mbP', 'position', 'Board position', [['', 'None'], 'President', 'Vice President', 'Secretary', 'Treasurer'])}<p class="soft"><small>Board members see balances and record payments. Guards see the gate only. HOA admins manage accounts only. One person can have more than one role.</small></p><button class="b">Add account</button></form></section>`;
};

// ---- homeowner list ----
function splitLine(line) {
  if (line.includes('\t')) return line.split('\t').map(c => c.trim().replace(/^"(.*)"$/, '$1'));
  const out = ['']; let q = false;
  for (let i = 0; i < line.length; i++) { const c = line[i]; if (c === '"') { if (q && line[i + 1] === '"') { out[out.length - 1] += '"'; i++; } else q = !q; } else if (c === ',' && !q) out.push(''); else out[out.length - 1] += c; }
  return out.map(c => c.trim());
}
function parseHomes(raw) {
  const homes = [], bad = [], key = (b, l) => `${b}|${l}`.toLowerCase(), seen = new Set(D.homes.map(h => key(h.block, h.lot)));
  raw.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = splitLine(line), [b, l, owner] = cells; if (/^(block|blk)/i.test(b) && /^lot/i.test(l || '') && !/\d/.test(b + l)) return;
    const block = b.replace(/^(block|blk)\.?\s*/i, ''), lot = (l || '').replace(/^lot\.?\s*/i, ''), money = (cells[3] || '').replace(/[₱,\s]/g, '').replace(/^(php|-)$/i, '') || '0', no = `Line ${i + 1}: `;
    if (!block || !lot || !owner) bad.push(no + 'needs a block, lot and owner');
    else if (cells.length > 5 && cells.slice(5).some(Boolean)) bad.push(no + 'has extra columns. Put quotes around amounts or names that contain commas');
    else if (!/^\d+(\.\d{1,2})?$/.test(money)) bad.push(no + 'balance is not a number');
    else if (cells[4] && !/^\S+@\S+\.\S+$/.test(cells[4])) bad.push(no + 'email is not valid. Put quotes around amounts that contain commas');
    else if (seen.has(key(block, lot))) bad.push(no + `Block ${block} Lot ${lot} is already listed`);
    else { seen.add(key(block, lot)); homes.push({ block, lot, owner, balance: cents(money), email: (cells[4] || '').toLowerCase() }); }
  });
  return { homes, bad };
}
function preview() {
  const box = $('#imP'), raw = $('#imL')?.value; if (!box) return; if (!raw.trim()) { box.innerHTML = ''; return; }
  const { homes, bad } = parseHomes(raw), total = homes.reduce((a, h) => a + h.balance, 0);
  box.innerHTML = `<div class="note"><b>${homes.length} homes ready</b>, ${peso(total)} unpaid in total.${homes[0] ? `<br>First: Block ${esc(homes[0].block)} Lot ${esc(homes[0].lot)}, ${esc(homes[0].owner)}` : ''}${bad.length ? `<p style="margin:10px 0 0"><b>${bad.length} to fix</b><br>${bad.slice(0, 5).map(esc).join('<br>')}${bad.length > 5 ? '<br>and more' : ''}</p>` : ''}</div>`;
}

// ---- dialogs ----
const MONTHS = 'January,February,March,April,May,June,July,August,September,October,November,December'.split(',');
function villageFields(p, v) {
  return `${input(p + 'N', 'name', 'Village name', `value="${esc(v.name)}" required`)}${input(p + 'C', 'city', 'City or province', `value="${esc(v.city)}"`)}${input(p + 'D', 'dues', 'Monthly dues in pesos', `type="number" min="1" step="0.01" inputmode="decimal" value="${v.dues / 100}" required`)}${input(p + 'B', 'directors', 'Number of directors', `type="number" min="1" value="${v.directors}" required`)}<label for="${p}F">Fiscal year ends in<select id="${p}F" name="fiscalEnd">${MONTHS.map((m, i) => `<option value="${i + 1}" ${v.fiscalEnd === i + 1 ? 'selected' : ''}>${m}</option>`).join('')}</select></label>${input(p + 'S', 'slots', 'Clubhouse times, separated by commas', `value="${esc(v.slots.join(', '))}" placeholder="Leave empty if there is no clubhouse"`)}<label for="${p}P">Where to pay dues<textarea id="${p}P" name="payTo" rows="3" maxlength="500" placeholder="GCash number and name, or bank account of the association">${esc(v.payTo)}</textarea></label>`;
}
function villageDialog() {
  dialog(`<h2>${t('Your villages', 'Mga village ninyo')}</h2>${list(villages.map(v => row(esc(v.name), `${esc(v.city)}${v.homes === undefined ? '' : `, ${v.homes} ${t('homes', 'bahay')}`}`, v.id === ui.village ? `<span class="tag">${t('Open now', 'Bukas ngayon')}</span>` : btn(t('Open', 'Buksan'), 'pick', v.id, 'g'))), '')}${role === 'board' ? `<div class="acts">${btn('Village setup', 'goSetup')}${api.isDemo || me?.canAddVillage ? btn('Add a village', 'addVillage', '', 'g') : ''}</div>` : ''}<p class="soft" style="margin-top:18px">${me ? esc(me.email) : ''}</p>${btn(t('Log out', 'Mag-log out'), 'logout', '', 'g')}`);
}
const payFields = (h, ms) => `${input('pyA', 'amount', t('Amount in pesos', 'Halaga sa piso'), `type="number" min="1" step="0.01" inputmode="decimal" value="${Math.max(h.balance, D.duesPerMonth) / 100}" required`)}${select('pyM', 'method', t('Paid with', 'Paraan ng bayad'), ms)}${input('pyR', 'reference', t('Reference number', 'Reference number'), role === 'resident' ? 'required' : 'placeholder="Not needed for cash"')}`;
function dialog(html) { $('#dlg').innerHTML = html + `<div class="acts">${btn(t('Close', 'Isara'), 'close', '', 'g')}</div>`; if (!$('#dlg').open) $('#dlg').showModal(); }
function homeDialog(x) {
  const h = D.homes.find(h => h.id === x), can = months(h) > 2;
  ui.openHome = x;
  dialog(`<h2>${label(x)}</h2><p>${esc(h.owner)}<br>${h.email ? esc(h.email) : 'No email yet, so they cannot log in'}<br><b>${h.balance > 0 ? peso(h.balance) + ' unpaid' : h.balance < 0 ? peso(-h.balance) + ' credit' : 'Paid up'}</b>${h.standing === 'delinquent' ? ', declared delinquent' : ''}</p>${h.balance > 0 ? `<div class="acts" style="margin-bottom:16px">${btn(`Send reminder (${h.reminders} sent)`, 'remind', x, 'g')}${btn('Copy reminder message', 'copyReminder', x, 'g')}${can ? btn('Open delinquency case', 'openCase', x, 'g') : ''}</div>` : ''}<form data-do="payBoard" data-id="${x}"><h3>Record a payment</h3>${payFields(h, ['Cash', ...methods.filter(m => m !== 'Cash')])}<button class="b">Save payment</button></form><details style="margin-top:20px"><summary>Edit owner or email</summary><form data-do="owner" data-id="${x}" style="margin-top:12px">${input('owN', 'owner', 'Owner', `value="${esc(h.owner)}" required`)}${input('owE', 'email', 'Login email', `type="email" value="${esc(h.email)}" autocomplete="off"`)}<p class="soft"><small>Changing the email ends the old person's access to this home.</small></p><button class="b">Save owner</button></form></details>`);
}

// ---- actions ----
async function send(fn, msg) { try { await fn(); D = await api.load(role); render(); toast(msg); return true; } catch (e) { toast(e.message); return false; } }
const post = (path, body, msg) => send(() => api.post(path, body, role), msg);
const cents = v => Math.round(Number(v) * 100);
async function sync() { if (offline() || !ui.queue.length) return; for (const v of new Set(ui.queue.map(e => e.villageId))) { const batch = ui.queue.filter(e => e.villageId === v); await api.postTo(v, '/gate-entries', { entries: batch.map(({ villageId, ...e }) => e) }, 'guard'); const sent = new Set(batch.map(e => e.clientId)); ui.queue = ui.queue.filter(e => !sent.has(e.clientId)); keep(); } }
async function logEntry(e, msg) { ui.queue.push({ villageId: ui.village, clientId: api.newKey(), at: new Date().toISOString(), ...e }); ui.checked = null; keep(); if (offline()) { render(); toast(t('Saved on this phone', 'Naitago sa phone')); return true; }
  // The entry is already safe on this phone, so a failed send is never shown as a failed entry.
  try { await sync(); D = ui.gates[ui.village] = await api.load('guard'); keep(); if (login) return true; render(); toast(msg); }
  catch { if (!login) render(); toast(t('Saved on this phone. It will send by itself.', 'Naitago sa phone. Kusa itong ipapadala.')); }
  return true;
}
setInterval(async () => {
  if (login || role !== 'guard' || offline() || !ui.queue.length) return;
  try { await sync(); if (!/INPUT|SELECT/.test(document.activeElement?.tagName)) await send(async () => {}, t('Waiting entries sent', 'Naipadala na ang mga entry')); } catch {}
}, 30000);
const A = {
  role: x => { location.hash = `${x}-${TABS[x][0][0]}`; }, lang() { ui.fil = !ui.fil; keep(); login ? renderLogin() : render(); },
  filter(x) { ui.filter = x; render(); }, openHome: homeDialog, close: () => $('#dlg').close(),
  confirmPay: x => post(`/payments/${x}/confirm`, {}, 'Payment confirmed'), rejectPay: x => post(`/payments/${x}/reject`, {}, 'Payment rejected'), voidPay: x => post(`/payments/${x}/void`, {}, 'Payment voided, balance restored'),
  remind: async x => { if (await post(`/homes/${x}/reminders`, {}, api.isDemo ? 'Reminder counted. Nothing is sent in the demo.' : 'Reminder sent')) homeDialog(x); },
  openCase: async x => { if (await post(`/homes/${x}/cases`, {}, 'Case opened')) { $('#dlg').close(); location.hash = 'board-cases'; } },
  hearing: x => post(`/cases/${x}/hearing`, {}, 'Hearing recorded'), grace: x => post(`/cases/${x}/grace`, {}, '60-day grace period started'),
  skip: () => post('/demo/skip', { days: 15 }, 'Demo clock moved 15 days'), async reset() { ui.queue = []; ui.drafts = {}; ui.gates = {}; ui.checked = null; try { await api.post('/demo/reset', {}, role); ui.village = 'v1'; keep(); await refresh(); toast('Sample villages reset'); } catch (e) { toast(e.message); } },
  askDeactivate(x) { const m = D.members.find(m => m.id === x); dialog(`<h2>Deactivate ${esc(m.name)}?</h2><p>${esc(m.email)} will be logged out and can no longer use this role in ${esc(D.village.name)}. Past records stay, and you can activate the account again.</p>${btn('Deactivate', 'deactivate', x)}`); },
  async deactivate(x) { if (await send(() => api.patch(`/members/${x}`, { active: false }, role), 'Account deactivated')) $('#dlg').close(); },
  activate: x => send(() => api.patch(`/members/${x}`, { active: true }, role), 'Account activated'),
  goSetup() { $('#dlg').close(); location.hash = 'board-setup'; }, villages: villageDialog,
  async pick(x) { $('#dlg').close(); if (x !== ui.village) await openVillage(x); },
  addVillage: () => dialog(`<form data-do="village"><h2>Add a village</h2>${villageFields('nv', { name: '', city: '', dues: 100000, directors: 5, fiscalEnd: 12, slots: ['Morning', 'Afternoon', 'Evening'] })}<button class="b">Create village</button></form>`),
  moveReq: (x, n) => send(() => api.patch(`/requests/${x}`, { status: n }, role), 'Request updated'), filing: (x, n) => send(() => api.patch(`/filings/${x}`, { done: !!n }, role), 'Filing updated'),
  ballot: (x, n) => post(`/polls/${x}/ballots`, { homeId: myHome(), option: Number(n) }, t('Vote counted', 'Nabilang ang boto')),
  openPay() { dialog(`<form data-do="payResident"><p class="soft">${label(myHome())}</p><h2>${t('Send your payment details', 'Ipadala ang detalye ng bayad')}</h2><p>${t('Pay the association first, then enter the reference number. The treasurer checks it.', 'Magbayad muna sa asosasyon, tapos ilagay ang reference number. Iche-check ito ng treasurer.')}</p><div class="note pre">${D.village.payTo ? esc(D.village.payTo) : t('Ask your HOA office where to pay.', 'Itanong sa HOA office kung saan magbabayad.')}</div>${payFields(D.homes.find(h => h.id === myHome()), methods.filter(m => m !== 'Cash'))}<button class="b">${t('Send for checking', 'Ipadala')}</button></form>`); },
  cancelPass: x => post(`/passes/${x}/cancel`, {}, t('Pass cancelled', 'Kanselado ang pass')),
  async copyPass(x) { const p = D.passes.find(p => p.id === x); try { await navigator.clipboard.writeText(`Gate pass for ${p.name}: ${p.code}. ${labelText(p.homeId)}, ${date(p.date)}. Show this code to the guard.`); toast(t('Copied. Paste it in Messenger or SMS.', 'Nakopya. I-paste sa Messenger o SMS.')); } catch { toast(`Code: ${p.code}`); } },
  async copyReminder(x) {
    const h = D.homes.find(h => h.id === x), n = months(h);
    const msg = `Hi ${h.owner}! Friendly reminder from ${D.village.name}: ${labelText(x)} has ${peso(h.balance)} in unpaid dues (${n} ${n === 1 ? 'month' : 'months'}).${D.village.payTo ? `\n\nYou can pay here:\n${D.village.payTo}` : ''}\n\nPlease send us the reference number after you pay. If you already did, thank you and please ignore this.`;
    try { await navigator.clipboard.writeText(msg); toast('Copied. Paste it in Messenger, Viber or SMS.'); } catch { toast('Copying is blocked in this browser.'); }
  },
  scan: openScanner,
  pickHome(x) { ui.home = { ...ui.home, [ui.village]: x }; payKey = api.newKey(); keep(); render(); },
  passMove(x, n) { const p = D.passes.find(p => p.id === x); logEntry({ passId: x, name: p.name, kind: p.kind, homeId: p.homeId, direction: n }, n === 'in' ? t('Entry logged', 'Naitala ang pasok') : t('Exit logged', 'Naitala ang labas')); },
  async offline() { ui.offline = !ui.offline; keep(); if (ui.offline) render(); else await send(sync, 'Back online, entries sent'); }, sync: () => send(sync, 'Entries sent'),
};
const settingsFrom = f => ({ name: f.name.trim(), city: f.city.trim(), dues: cents(f.dues), directors: Number(f.directors), fiscalEnd: Number(f.fiscalEnd), payTo: f.payTo.trim(), slots: f.slots.split(',').map(s => s.trim()).filter(Boolean) });
const F = {
  async settings(f) { const ok = await send(() => api.patch('/settings', settingsFrom(f), role), 'Settings saved'); if (ok) { villages = await api.villages(); render(); } return ok; },
  async village(f) { try { const v = await api.createVillage(settingsFrom(f), role); await openVillage(v.id); location.hash = 'board-setup'; toast('Village created. Now add its homes.'); return true; } catch (e) { toast(e.message); return false; } },
  async importHomes(f) { const r = parseHomes(f.list); if (r.bad.length || !r.homes.length) { toast(r.homes.length ? 'Fix the marked lines first.' : 'Paste at least one home.'); return false; } const ok = await post('/homes/import', { homes: r.homes }, `${r.homes.length} homes added`); if (ok) villages = await api.villages(); return ok; },
  payBoard: (f, x) => post('/payments', { homeId: x, amount: cents(f.amount), method: f.method, reference: f.reference.trim(), idempotencyKey: payKey }, 'Payment saved'),
  payResident: f => post('/payments', { homeId: myHome(), amount: cents(f.amount), method: f.method, reference: f.reference.trim(), idempotencyKey: payKey }, t('Sent to the treasurer', 'Naipadala sa treasurer')),
  member: f => post('/members', { ...f, email: f.email.trim().toLowerCase(), position: f.role === 'board' ? f.position : '' }, `Account added for ${f.name.trim()}`),
  owner: (f, x) => send(() => api.patch(`/homes/${x}`, { owner: f.owner.trim(), email: f.email.trim().toLowerCase() }, role), 'Owner details saved'),
  expense: f => post('/expenses', { ...f, amount: cents(f.amount) }, 'Expense saved'), decision: (f, x) => post(`/cases/${x}/decision`, { yesVotes: Number(f.yesVotes) }, 'Board vote recorded'),
  notice: f => post('/notices', f, 'Notice posted'), poll: f => post('/polls', f, 'Voting is open'), pass: f => post('/passes', { ...f, homeId: myHome() }, t('Pass created', 'Nagawa ang pass')),
  request: f => post('/requests', { ...f, homeId: myHome() }, t('Sent to the board', 'Naipadala sa board')), booking: f => post('/bookings', { ...f, homeId: myHome() }, t('Clubhouse booked', 'Na-book ang clubhouse')),
  walkin: f => logEntry({ ...f, direction: 'in' }, t('Entry logged', 'Naitala ang pasok')),
  check(f) { const code = f.code.trim().toUpperCase(); ui.checked = { pass: D.passes.find(p => p.code === code) }; delete ui.drafts[draft('gateCode')]; keep(); render(); },
};

// ---- QR scanner ----
let camera = null;
function stopCamera() { camera?.getTracks().forEach(tr => tr.stop()); camera = null; }
function readQR(source, w, h) {
  const k = Math.min(1, 720 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(source, 0, 0, c.width, c.height);
  return window.jsQR?.(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data?.trim().toUpperCase();
}
function scanned(code) {
  if (!/^[A-Z0-9]{6}$/.test(code)) { $('#scanNote').textContent = t('That QR is not a visitor pass.', 'Hindi visitor pass ang QR na iyan.'); return false; }
  navigator.vibrate?.(80); $('#dlg').close(); F.check({ code }); scrollTo(0, 0); return true;
}
async function openScanner() {
  dialog(`<h2>${t('Scan the visitor QR', 'I-scan ang QR ng bisita')}</h2><video id="cam" playsinline muted hidden></video><p id="scanNote" role="status">${t('Opening the camera…', 'Binubuksan ang camera…')}</p><label for="qrPhoto">${t('Or take a photo of the QR', 'O kunan ng litrato ang QR')}<input id="qrPhoto" type="file" accept="image/*" capture="environment"></label>`);
  const note = $('#scanNote'), video = $('#cam');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    if (!video.isConnected || !$('#dlg').open) return stream.getTracks().forEach(tr => tr.stop());
    camera = stream; video.srcObject = stream; video.hidden = false; await video.play();
    note.textContent = t('Point the camera at the QR.', 'Itapat ang camera sa QR.');
    let last = '';
    const look = () => {
      if (camera !== stream) return;
      if (video.videoWidth) { const code = readQR(video, video.videoWidth, video.videoHeight); if (code && code !== last) { last = code; if (scanned(code)) return; } }
      setTimeout(look, 150);
    };
    look();
  } catch { stopCamera(); if (note.isConnected) note.textContent = t('The camera is not available. Allow it in your browser, take a photo below, or type the code.', 'Hindi mabuksan ang camera. Payagan ito sa browser, kumuha ng litrato sa ibaba, o i-type ang code.'); }
}
async function scanPhoto(file) {
  const url = URL.createObjectURL(file), img = new Image();
  try { img.src = url; await img.decode(); const code = readQR(img, img.naturalWidth, img.naturalHeight); if (code) scanned(code); else $('#scanNote').textContent = t('No QR found. Move closer and try again.', 'Walang nakitang QR. Lumapit at subukan muli.'); }
  catch { $('#scanNote').textContent = t('That photo could not be read.', 'Hindi mabasa ang litrato.'); } finally { URL.revokeObjectURL(url); }
}

// ---- render and events ----
let timer; function toast(m) { const el = $('#toast'); el.textContent = m; if ($('#dlg').open) $('#dlg').append(el); else document.body.append(el); clearTimeout(timer); timer = setTimeout(() => el.textContent = '', 3500); }
function restore(root) { root.querySelectorAll('input[id]:not([type=file]),select[id],textarea[id]').forEach(el => { if (draft(el.id) in ui.drafts) el.value = ui.drafts[draft(el.id)]; }); preview(); }
function filterHomes() { const q = ($('#homeSearch')?.value || '').trim().toLowerCase(); document.querySelectorAll('.h').forEach(b => b.classList.toggle('dim', (ui.filter !== 'all' && b.dataset.k !== ui.filter) || !b.dataset.q.includes(q))); }
function render() {
  document.documentElement.lang = ui.fil && !staff() ? 'fil' : 'en';
  $('#roles').innerHTML = roles().map(r => `<button data-do="role" data-id="${r}" aria-pressed="${r === role}">${{ board: 'Board', resident: 'Resident', guard: 'Guard', admin: 'Admin' }[r]}</button>`).join('');
  $('#roles').hidden = roles().length < 2;
  $('#lang').textContent = ui.fil ? 'English' : 'Filipino'; $('#lang').hidden = staff();
  $('#village').innerHTML = `${esc(D.village.name)} <span aria-hidden="true">▾</span>`;
  const full = D; if (role === 'resident' && D.myHomeIds.length) D = forHome(full);
  const picker = role === 'resident' ? homePicker() : '';
  let view; try { view = (role === 'resident' && !D.myHomeIds.length ? `<section class="wrap"><h1>${t('No home linked yet', 'Wala pang nakakabit na bahay')}</h1><p>${t('The board still needs to add homes to this village.', 'Kailangan munang ilagay ng board ang mga bahay.')}</p></section>` : V[tab]()); } finally { D = full; }
  $('#main').innerHTML = picker + view + (api.isDemo ? '<p class="wrap soft" style="margin-top:28px"><small>Sample village, names and figures. Changes stay in this browser. <a href="#login">See the login screen</a></small></p>' : '');
  $('#tabs').innerHTML = TABS[role].filter(x => !x[3]).map(([k, en, fil]) => `<a href="#${role}-${k}" ${k === tab ? 'aria-current="page"' : ''}>${t(en, fil)}</a>`).join(''); $('#tabs').hidden = TABS[role].length < 2; $('#tabs').style.display = TABS[role].length < 2 ? 'none' : '';
  restore($('#main')); filterHomes(); drawQR();
}
function drawQR() { if (window.qrcode) document.querySelectorAll('[data-qr]').forEach(el => { const q = window.qrcode(0, 'M'); q.addData(el.dataset.qr); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0 }); }); }
async function refresh() { D = null; villages = []; api.setVillage(ui.village); await route(); }
async function openVillage(x) { ui.village = x; ui.checked = null; ui.filter = 'all'; keep(); await refresh(); }
const ROLES = Object.keys(TABS);
const roles = () => api.isDemo ? ROLES : ROLES.filter(r => me?.memberships.some(m => m.villageId === ui.village && m.role === r));
const showError = m => { $('#main').innerHTML = `<section class="wrap"><p>${esc(m)}</p>${btn(t('Try again', 'Subukan muli'), 'retry')}${me ? ' ' + btn(t('Log out', 'Mag-log out'), 'logout', '', 'g') : ''}</section>`; };
async function route() {
  const [r, k] = location.hash.slice(1).split('-');
  if (r === 'reset') return openLogin('', 'reset');
  if (r === 'login' && (api.isDemo || !me)) return openLogin();
  login = null; document.body.classList.remove('signin');
  const cached = () => ui.gates[ui.village];
  if (!api.isDemo && !me) {
    try { me = ui.me = await api.me(); keep(); }
    catch (e) { if (e.status === 401) return openLogin(); if (!ui.me || !cached()) return showError(e.message); me = ui.me; }
  }
  try {
    if (!villages.length) {
      try { villages = await api.villages(); } catch (e) { if (e.status === 401 || !cached()) throw e; villages = [cached().village]; }
      if (!villages.length) throw new Error(t('No village is linked to your account yet. Ask your HOA board to add your email.', 'Wala pang village sa account ninyo. Hilingin sa HOA board na idagdag ang email ninyo.'));
      if (!villages.some(v => v.id === ui.village)) ui.village = villages[0].id;
      api.setVillage(ui.village); keep();
    }
    const allowed = roles(); if (!allowed.length) throw new Error('Your account has no role in this village yet.');
    const nr = allowed.includes(r) ? r : allowed[0], changed = nr !== role || !D;
    const nt = TABS[nr].some(x => x[0] === k) ? k : TABS[nr][0][0];
    let data = D;
    try {
      if (nr === 'guard' && ui.offline && cached()) data = cached(); else if (changed || nr === 'guard') data = await api.load(nr);
      if (nr === 'guard') { ui.gates[ui.village] = data; keep(); }
    } catch (e) { if (nr !== 'guard' || e.status === 401 || !cached()) throw e; data = cached(); }
    if (login) return;
    D = data; role = nr; tab = nt; render(); scrollTo(0, 0);
  } catch (e) { if (!login) showError(e.message); }
}

// ---- sign in ----
function openLogin(note = '', step = 'login') { login = { step, email: login?.email || '', note }; renderLogin(); }
const password = (id, label, auto) => `<label for="${id}">${label}<span class="pw"><input id="${id}" name="password" type="password" autocomplete="${auto}" ${auto === 'new-password' ? 'minlength="8"' : ''} maxlength="128" required>${btn(t('Show', 'Ipakita'), 'showPassword', id, 'g', `aria-label="${t('Show password', 'Ipakita ang password')}"`)}</span></label>`;
const LOGIN = {
  login: () => `<h1>${t('Log in to your village', 'Mag-log in sa village ninyo')}</h1><form data-do="login">${input('lgE', 'email', 'Email', `type="email" autocomplete="username" maxlength="254" value="${esc(login.email)}" required`)}${password('lgP', 'Password', 'current-password')}<button class="b">${t('Log in', 'Mag-log in')}</button></form><div class="acts">${btn(t('Forgot password?', 'Nakalimutan ang password?'), 'loginStep', 'forgot', 'g')}</div>${api.isDemo ? `<p class="soft" style="margin-top:14px"><small>Demo: use any email with the password demo1234.</small></p>${btn('Back to the demo', 'backToDemo', '', 'g')}` : ''}`,
  forgot: () => `<h1>${t('Reset your password', 'I-reset ang password')}</h1><p>${t('Enter your email and we will send you instructions.', 'Ilagay ang email at magpapadala kami ng instructions.')}</p><form data-do="forgot">${input('lgE', 'email', 'Email', `type="email" autocomplete="username" maxlength="254" value="${esc(login.email)}" required`)}<button class="b">${t('Send instructions', 'Ipadala')}</button></form><div class="acts">${btn(t('Back to login', 'Bumalik sa login'), 'loginStep', 'login', 'g')}</div>`,
  sent: () => `<h1>${t('Check your email', 'Tingnan ang email ninyo')}</h1><p>${t('If this email is registered, password instructions are on the way to', 'Kung nakarehistro ang email na ito, may parating na instructions sa')} <b>${esc(login.email)}</b>.</p><div class="acts">${btn(t('Back to login', 'Bumalik sa login'), 'loginStep', 'login', 'g')}${api.isDemo ? btn('Open the reset screen (demo)', 'loginStep', 'reset', 'g') : ''}</div>`,
  reset: () => `<h1>${t('Choose a new password', 'Pumili ng bagong password')}</h1><form data-do="reset">${password('lgN', t('New password, at least 8 characters', 'Bagong password, 8 characters pataas'), 'new-password')}<button class="b">${t('Save password', 'I-save ang password')}</button></form>`,
};
function renderLogin() {
  document.documentElement.lang = ui.fil ? 'fil' : 'en'; document.body.classList.add('signin');
  $('#lang').hidden = false; $('#lang').textContent = ui.fil ? 'English' : 'Filipino';
  $('#main').innerHTML = `<div class="field"><div class="wrap door"><div class="card">${login.note ? `<p class="note">${esc(login.note)}</p>` : ''}${LOGIN[login.step]()}</div><div class="street" aria-hidden="true">${['paid', 'due', 'paid', 'late', 'paid'].map(k => `<span class="h ${k}">${house(0)}</span>`).join('')}</div></div></div>`;
  $('.card input')?.focus();
}
function forget() { me = null; D = null; villages = []; ui.me = null; ui.gates = {}; ui.drafts = {}; ui.checked = null; keep(); }
api.onExpired(() => { me = null; D = null; villages = []; openLogin(t('Please log in again.', 'Mag-log in po ulit.')); });
Object.assign(A, {
  retry: route, loginStep(x) { login.email = $('#lgE')?.value.trim() || login.email; openLogin('', x); },
  showPassword(x) { const el = $('#' + x), show = el.type === 'password'; el.type = show ? 'text' : 'password'; const b = el.nextElementSibling; b.textContent = show ? t('Hide', 'Itago') : t('Show', 'Ipakita'); b.setAttribute('aria-label', show ? t('Hide password', 'Itago ang password') : t('Show password', 'Ipakita ang password')); el.focus(); },
  backToDemo() { location.hash = 'board-homes'; },
  async logout() {
    if (ui.queue.length) return toast(t('Send the waiting gate entries first.', 'Ipadala muna ang mga nakabinbing entry.'));
    try { await api.logout(); } catch (e) { if (e.status !== 401) return toast(e.message); }
    $('#dlg').close(); if (!api.isDemo) forget(); location.hash === '#login' ? openLogin() : location.hash = 'login';
  },
});
Object.assign(F, {
  async forgot(f) { const email = f.email.trim().toLowerCase(); try { await api.forgotPassword(email); login.email = email; openLogin('', 'sent'); return true; } catch (e) { toast(e.message); return false; } },
  async reset(f) { try { await api.resetPassword(f.password); history.replaceState(null, '', '#login'); openLogin(t('Password saved. You can log in now.', 'Na-save ang password. Puwede na kayong mag-log in.')); return true; } catch (e) { toast(e.message); return false; } },
  async login(f) {
    const email = f.email.trim().toLowerCase();
    try {
      const user = await api.login(email, f.password);
      if (ui.me && ui.me.email !== user.email) forget();
      me = ui.me = user; D = null; villages = []; login = null; keep();
      if (location.hash === '#login') location.hash = 'start'; else await route();
      return true;
    } catch (e) { toast(e.message); $('#lgP')?.select(); return false; }
  },
});
document.addEventListener('click', e => { const b = e.target.closest('button[data-do]'); if (b) A[b.dataset.do](b.dataset.id, b.dataset.n); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('button.b'), ids = [...f.elements].map(x => x.id).filter(Boolean), inDlg = f.closest('dialog');
  b.disabled = true; const old = { ...ui.drafts }; ids.forEach(i => delete ui.drafts[draft(i)]);
  const ok = await F[f.dataset.do](Object.fromEntries(new FormData(f)), f.dataset.id); b.disabled = false;
  if (ok === false) ui.drafts = old; else if (inDlg) { payKey = api.newKey(); $('#dlg').close(); }
  keep();
});
document.addEventListener('input', e => { if (e.target.id === 'homeSearch') return filterHomes(); if (e.target.type === 'file' || login) return; if (e.target.id && !e.target.closest('#dlg')) { ui.drafts[draft(e.target.id)] = e.target.value; keep(); } if (e.target.id === 'imL') preview(); });
document.addEventListener('change', async e => { if (e.target.id === 'qrPhoto' && e.target.files[0]) return scanPhoto(e.target.files[0]); if (e.target.id !== 'imF' || !e.target.files[0]) return; const box = $('#imL'); box.value = await e.target.files[0].text(); box.dispatchEvent(new Event('input', { bubbles: true })); });
$('#dlg').addEventListener('close', () => { stopCamera(); ui.openHome = null; document.body.append($('#toast')); });
addEventListener('hashchange', () => { if ($('#dlg').open) $('#dlg').close(); route(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && camera) $('#dlg').close(); }); addEventListener('load', drawQR);
addEventListener('online', () => !login && role === 'guard' && send(sync, 'Back online')); addEventListener('offline', () => !login && role === 'guard' && render());
route();
