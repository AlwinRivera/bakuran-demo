import * as api from './api.js';
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const peso = c => (c < 0 ? '−₱' : '₱') + (Math.abs(c) / 100).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const date = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }); };
const time = s => new Date(s).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

// ---- state ----
const ui = read('bakuran-ui', { fil: false, drafts: {}, queue: [], offline: false });
ui.filter = 'all'; ui.openHome = null; ui.checked = null;
let D, role = 'board', tab = 'homes', payKey = api.newKey();
const keep = () => save('bakuran-ui', { fil: ui.fil, drafts: ui.drafts, queue: ui.queue, offline: ui.offline, gate: ui.gate });
const t = (en, fil) => ui.fil && role !== 'board' ? fil : en;
const TABS = {
  board: [['homes', 'Homes'], ['money', 'Money'], ['cases', 'Cases'], ['community', 'Community'], ['filings', 'Filings']],
  resident: [['home', 'Home', 'Bahay'], ['visitors', 'Visitors', 'Bisita'], ['requests', 'Requests', 'Hiling'], ['votes', 'Votes', 'Boto']],
  guard: [['gate', 'Gate', 'Gate']],
};
const label = x => { const h = D.homes.find(h => h.id === x); return h ? `Block ${h.block} Lot ${h.lot}` : 'Unknown home'; };
const months = h => Math.ceil(h.balance / D.duesPerMonth);
const offline = () => ui.offline || !navigator.onLine;

// ---- small pieces ----
const btn = (text, act, x = '', cls = 'b', extra = '') => `<button type="button" class="${cls}" data-do="${act}" data-id="${esc(x)}" ${extra}>${text}</button>`;
const input = (id, name, text, attrs = '') => `<label for="${id}">${text}<input id="${id}" name="${name}" ${attrs}></label>`;
const select = (id, name, text, opts) => `<label for="${id}">${text}<select id="${id}" name="${name}">${opts.map(o => { const [v, l] = [].concat(o, o); return `<option value="${esc(v)}">${esc(l)}</option>`; }).join('')}</select></label>`;
const list = (rows, empty) => rows.length ? `<ul class="list">${rows.join('')}</ul>` : `<p class="soft">${empty}</p>`;
const row = (title, sub, end = '') => `<li><div><strong>${title}</strong><small>${sub}</small></div>${end}</li>`;
const house = n => `<svg viewBox="0 0 60 50" aria-hidden="true"><path class="w" d="M9 22h42v27H9z"/><path class="s" d="M36 22h15v27H36z"/><path class="r" d="M3 24 17 5h27l13 19z"/><path class="d" d="M17 31h10v18H17z"/>${n ? `<text x="43" y="42" text-anchor="middle" font-size="15" font-weight="800" fill="#5c0a2d">${n}</text>` : '<path class="d" d="M39 30h8v8h-8z"/>'}</svg>`;
const methods = [['GCash'], ['Maya'], ['Bank transfer'], ['Cash']].map(m => m[0]);
const spend = () => { const g = {}; D.expenses.forEach(e => g[e.category] = (g[e.category] || 0) + e.amount); const all = Object.entries(g).sort((a, b) => b[1] - a[1]), max = all[0]?.[1] || 1; return `<div class="bars">${all.map(([k, v]) => `<div><span>${esc(k)}<b class="amt">${peso(v)}</b></span><i style="width:${v / max * 100}%"></i></div>`).join('')}</div>`; };
const pollCard = p => `<div class="case"><h3>${esc(p.title)}</h3><p class="soft">${p.turnout} of ${D.homes.length} ${t('homes voted', 'bahay ang bumoto')}. ${t('Closes', 'Magsasara')} ${date(p.closes)}.</p>${p.tally ? p.options.map((o, i) => `<p>${esc(o)}: <b>${p.tally[i]}</b></p>`).join('') : role === 'resident' && !p.hasVoted ? `<div class="acts">${p.options.map((o, i) => btn(esc(o), 'ballot', p.id, i ? 'g' : 'b', `data-n="${i}"`)).join('')}</div>` : `<p class="tag">${p.hasVoted && role === 'resident' ? t('Your home has voted.', 'Nakaboto na ang bahay ninyo.') + ' ' : ''}${t('Results show when voting closes.', 'Lalabas ang resulta pagsara ng botohan.')}</p>`}</div>`;

// ---- screens ----
const V = {
  homes() {
    const paid = D.homes.filter(h => h.balance <= 0).length, late = D.homes.filter(h => months(h) > 2).length, due = D.homes.length - paid - late;
    const pend = D.payments.filter(p => p.status === 'pending');
    return `<div class="field"><div class="wrap"><h1>${paid} of ${D.homes.length} homes are paid up</h1><p class="soft">${peso(D.homes.reduce((a, h) => a + Math.max(0, h.balance), 0))} still unpaid. Tap a house to record a payment. The number is months owed.</p>
    <div class="chips">${[['all', 'All'], ['paid', `Paid ${paid}`], ['due', `1–2 months ${due}`], ['late', `3 or more ${late}`]].map(([k, l]) => `<button data-do="filter" data-id="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join('')}<input id="homeSearch" type="search" placeholder="Find owner or lot" aria-label="Find owner or lot"></div>
    <div class="map">${[1, 2, 3, 4].map(b => `<div class="block"><b>Block ${b}</b>${D.homes.filter(h => h.block === b).map(h => { const m = Math.max(0, months(h)), k = m > 2 ? 'late' : m ? 'due' : 'paid'; return `<button class="h ${k}" data-do="openHome" data-id="${h.id}" data-k="${k}" data-q="${esc(`${h.owner} block ${h.block} lot ${h.lot}`.toLowerCase())}" aria-label="Block ${b} Lot ${h.lot}, ${esc(h.owner)}, ${m ? m + ' months owed' : 'paid'}">${house(m)}${h.lot}</button>`; }).join('')}</div>`).join('')}</div></div></div>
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
    <section class="wrap cols"><div><h2>Votes</h2>${D.polls.map(pollCard).join('')}</div><form data-do="poll"><h2>Start a yes or no vote</h2>${input('poT', 'title', 'Question', 'required')}${input('poC', 'closes', 'Closes on', `type="date" min="${D.today}" required`)}<button class="b">Open voting</button></form></section>`;
  },
  filings() {
    const left = Math.round((new Date(D.filingDue) - new Date(D.today)) / 864e5);
    return `<div class="field"><div class="wrap"><p class="soft">Annual report for ${D.fiscalYear}, due ${date(D.filingDue)}</p><div class="big">${left} days left</div><p>Due 90 days after a fiscal year ending December 31.</p></div></div><section class="wrap">${list(D.filings.map(f => row(esc(f.title), f.done ? 'Done' : 'Not done yet', btn(f.done ? 'Undo' : 'Mark done', 'filing', f.id, f.done ? 'g' : 'b', `data-n="${f.done ? '' : 1}"`))), '')}${api.isDemo ? `<div class="acts" style="margin-top:28px">${btn('Reset sample data', 'reset', '', 'g')}</div>` : ''}</section>`;
  },
  home() {
    const h = D.homes.find(h => h.id === D.myHomeId), pend = D.payments.find(p => p.status === 'pending');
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
    <section class="wrap cols"><form data-do="booking"><h2>${t('Book the clubhouse', 'Mag-book ng clubhouse')}</h2>${input('bkD', 'date', t('Date', 'Petsa'), `type="date" min="${D.today}" required`)}${select('bkS', 'slot', t('Time', 'Oras'), ['Morning', 'Afternoon', 'Evening'])}<button class="b">${t('Book', 'I-book')}</button></form><div><h2>${t('Your bookings', 'Mga booking ninyo')}</h2>${list(D.bookings.map(b => row(date(b.date), esc(b.slot))), t('No bookings.', 'Walang booking.'))}</div></section>`;
  },
  votes() { return `<section class="wrap"><h1>${t('One home, one vote', 'Isang bahay, isang boto')}</h1><p class="soft">${t('Your answer is never shown with your name.', 'Hindi ipapakita ang sagot kasama ang pangalan ninyo.')}</p>${D.polls.map(pollCard).join('')}</section>`; },
  gate() {
    const c = ui.checked, qd = new Map(ui.queue.map(e => [e.passId, e.direction]));
    const st = p => qd.has(p.id) ? (qd.get(p.id) === 'in' ? 'inside' : 'used') : p.status;
    const today = D.passes.filter(p => p.date === D.today && ['active', 'inside'].includes(st(p)));
    const p = c?.pass, s = p && st(p), ok = p && p.date === D.today && ['active', 'inside'].includes(s);
    return `<div class="field gate"><div class="wrap cols"><form data-do="check"><h1>${t('Check a pass', 'Tingnan ang pass')}</h1><input id="gateCode" name="code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123" aria-label="Pass code" required><button class="b">${t('Check code', 'I-check')}</button></form><div>${c ? `<div class="pass"><div class="code">${ok ? t('Pass is good', 'Valid ang pass') : t('Do not admit yet', 'Huwag munang papasukin')}</div>${p ? `<b>${esc(p.name)}, ${esc(p.kind)}</b><span>${label(p.homeId)}, ${date(p.date)}</span>` : ''}${ok ? `<button class="b" style="background:#9c1149;color:#fff" data-do="passMove" data-id="${p.id}" data-n="${s === 'inside' ? 'out' : 'in'}">${s === 'inside' ? t('Record exit', 'Itala ang labas') : t('Let in', 'Papasukin')}</button>` : `<span>${p ? t('This pass is for another day, used or cancelled.', 'Ibang araw, nagamit na o kanselado ang pass.') : t('Code not found. Call the home.', 'Walang ganitong code. Tawagan ang bahay.')}</span>`}</div>` : ''}<p>${offline() ? t('Offline. Entries are saved on this phone.', 'Offline. Nakatago ang entries sa phone na ito.') : t('Online', 'Online')}${ui.queue.length ? ` ${ui.queue.length} ${t('waiting to send.', 'hindi pa naipapadala.')}` : ''}</p>${api.isDemo ? btn(ui.offline ? 'Reconnect (demo)' : 'Go offline (demo)', 'offline', '', 'g') : ui.queue.length ? btn('Send now', 'sync', '', 'g') : ''}</div></div></div>
    <section class="wrap cols"><form data-do="walkin"><h2>${t('Delivery or walk-in', 'Delivery o walk-in')}</h2><p class="soft">${t('Never charge deliveries a gate fee.', 'Huwag singilin ng gate fee ang delivery.')}</p>${input('wkN', 'name', t('Name or company', 'Pangalan o kumpanya'), 'required')}${select('wkK', 'kind', t('Type', 'Uri'), ['Delivery', 'Walk-in', 'Utility'])}${select('wkH', 'homeId', t('Going to', 'Pupunta sa'), D.homes.map(h => [h.id, label(h.id)]))}<button class="b">${t('Log entry', 'Itala ang pasok')}</button></form>
    <div><h2>${t('Expected today', 'Inaasahan ngayon')}</h2>${list(today.map(p => row(esc(p.name), `${label(p.homeId)}, ${esc(p.kind)}`, btn(st(p) === 'inside' ? t('Record exit', 'Labas') : t('Let in', 'Papasukin'), 'passMove', p.id, st(p) === 'inside' ? 'g' : 'b', `data-n="${st(p) === 'inside' ? 'out' : 'in'}"`))), t('No one expected.', 'Walang inaasahan.'))}<h2 style="margin-top:28px">${t('Gate log', 'Talaan')}</h2>${list([...ui.queue.map(e => ({ ...e, q: 1 })).reverse(), ...D.entries].slice(0, 20).map(e => row(esc(e.name), `${e.direction === 'in' ? t('In', 'Pasok') : t('Out', 'Labas')} ${time(e.at)}, ${label(e.homeId)}${e.q ? ', ' + t('not sent yet', 'hindi pa naipapadala') : ''}`)), '')}</div></section>`;
  },
};

// ---- dialogs ----
const payFields = (h, ms) => `${input('pyA', 'amount', t('Amount in pesos', 'Halaga sa piso'), `type="number" min="1" step="0.01" inputmode="decimal" value="${Math.max(h.balance, D.duesPerMonth) / 100}" required`)}${select('pyM', 'method', t('Paid with', 'Paraan ng bayad'), ms)}${input('pyR', 'reference', t('Reference number', 'Reference number'), role === 'resident' ? 'required' : 'placeholder="Not needed for cash"')}`;
function dialog(html) { $('#dlg').innerHTML = html + `<div class="acts">${btn(t('Close', 'Isara'), 'close', '', 'g')}</div>`; if (!$('#dlg').open) $('#dlg').showModal(); }
function homeDialog(x) {
  const h = D.homes.find(h => h.id === x), can = months(h) > 2;
  ui.openHome = x;
  dialog(`<h2>${label(x)}</h2><p>${esc(h.owner)}<br><b>${h.balance > 0 ? peso(h.balance) + ' unpaid' : h.balance < 0 ? peso(-h.balance) + ' credit' : 'Paid up'}</b>${h.standing === 'delinquent' ? ', declared delinquent' : ''}</p>${h.balance > 0 ? `<div class="acts" style="margin-bottom:16px">${btn(`Send reminder (${h.reminders} sent)`, 'remind', x, 'g')}${can ? btn('Open delinquency case', 'openCase', x, 'g') : ''}</div>` : ''}<form data-do="payBoard" data-id="${x}"><h3>Record a payment</h3>${payFields(h, ['Cash', ...methods.filter(m => m !== 'Cash')])}<button class="b">Save payment</button></form>`);
}

// ---- actions ----
async function send(fn, msg) { try { await fn(); D = await api.load(role); render(); toast(msg); return true; } catch (e) { toast(e.message); return false; } }
const post = (path, body, msg) => send(() => api.post(path, body, role), msg);
const cents = v => Math.round(Number(v) * 100);
async function sync() { if (offline() || !ui.queue.length) return; const batch = [...ui.queue]; await api.post('/gate-entries', { entries: batch }, 'guard'); const sent = new Set(batch.map(e => e.clientId)); ui.queue = ui.queue.filter(e => !sent.has(e.clientId)); keep(); }
async function logEntry(e, msg) { ui.queue.push({ clientId: api.newKey(), at: new Date().toISOString(), ...e }); ui.checked = null; keep(); if (offline()) { render(); toast(t('Saved on this phone', 'Naitago sa phone')); return true; } return send(sync, msg); }
const A = {
  role: x => { location.hash = `${x}-${TABS[x][0][0]}`; }, lang() { ui.fil = !ui.fil; keep(); render(); },
  filter(x) { ui.filter = x; render(); }, openHome: homeDialog, close: () => $('#dlg').close(),
  confirmPay: x => post(`/payments/${x}/confirm`, {}, 'Payment confirmed'), rejectPay: x => post(`/payments/${x}/reject`, {}, 'Payment rejected'), voidPay: x => post(`/payments/${x}/void`, {}, 'Payment voided, balance restored'),
  remind: async x => { if (await post(`/homes/${x}/reminders`, {}, api.isDemo ? 'Reminder counted. Nothing is sent in the demo.' : 'Reminder sent')) homeDialog(x); },
  openCase: async x => { if (await post(`/homes/${x}/cases`, {}, 'Case opened')) { $('#dlg').close(); location.hash = 'board-cases'; } },
  hearing: x => post(`/cases/${x}/hearing`, {}, 'Hearing recorded'), grace: x => post(`/cases/${x}/grace`, {}, '60-day grace period started'),
  skip: () => post('/demo/skip', { days: 15 }, 'Demo clock moved 15 days'), reset: () => { ui.queue = []; ui.drafts = {}; ui.checked = null; keep(); post('/demo/reset', {}, 'Sample data reset'); },
  moveReq: (x, n) => send(() => api.patch(`/requests/${x}`, { status: n }, role), 'Request updated'), filing: (x, n) => send(() => api.patch(`/filings/${x}`, { done: !!n }, role), 'Filing updated'),
  ballot: (x, n) => post(`/polls/${x}/ballots`, { option: Number(n) }, t('Vote counted', 'Nabilang ang boto')),
  openPay() { dialog(`<form data-do="payResident"><h2>${t('Send your payment details', 'Ipadala ang detalye ng bayad')}</h2><p>${t('Pay the association first, then enter the reference number. The treasurer checks it.', 'Magbayad muna sa asosasyon, tapos ilagay ang reference number. Iche-check ito ng treasurer.')}</p>${payFields(D.homes.find(h => h.id === D.myHomeId), methods.filter(m => m !== 'Cash'))}<button class="b">${t('Send for checking', 'Ipadala')}</button></form>`); },
  cancelPass: x => post(`/passes/${x}/cancel`, {}, t('Pass cancelled', 'Kanselado ang pass')),
  async copyPass(x) { const p = D.passes.find(p => p.id === x); try { await navigator.clipboard.writeText(`Gate pass for ${p.name}: ${p.code}. ${label(p.homeId)}, ${date(p.date)}. Show this code to the guard.`); toast(t('Copied. Paste it in Messenger or SMS.', 'Nakopya. I-paste sa Messenger o SMS.')); } catch { toast(`Code: ${p.code}`); } },
  passMove(x, n) { const p = D.passes.find(p => p.id === x); logEntry({ passId: x, name: p.name, kind: p.kind, homeId: p.homeId, direction: n }, n === 'in' ? t('Entry logged', 'Naitala ang pasok') : t('Exit logged', 'Naitala ang labas')); },
  async offline() { ui.offline = !ui.offline; keep(); if (ui.offline) render(); else await send(sync, 'Back online, entries sent'); }, sync: () => send(sync, 'Entries sent'),
};
const F = {
  payBoard: (f, x) => post('/payments', { homeId: x, amount: cents(f.amount), method: f.method, reference: f.reference.trim(), idempotencyKey: payKey }, 'Payment saved'),
  payResident: f => post('/payments', { amount: cents(f.amount), method: f.method, reference: f.reference.trim(), idempotencyKey: payKey }, t('Sent to the treasurer', 'Naipadala sa treasurer')),
  expense: f => post('/expenses', { ...f, amount: cents(f.amount) }, 'Expense saved'), decision: (f, x) => post(`/cases/${x}/decision`, { yesVotes: Number(f.yesVotes) }, 'Board vote recorded'),
  notice: f => post('/notices', f, 'Notice posted'), poll: f => post('/polls', f, 'Voting is open'), pass: f => post('/passes', f, t('Pass created', 'Nagawa ang pass')),
  request: f => post('/requests', f, t('Sent to the board', 'Naipadala sa board')), booking: f => post('/bookings', f, t('Clubhouse booked', 'Na-book ang clubhouse')),
  walkin: f => logEntry({ ...f, direction: 'in' }, t('Entry logged', 'Naitala ang pasok')),
  check(f) { const code = f.code.trim().toUpperCase(); ui.checked = { pass: D.passes.find(p => p.code === code) }; delete ui.drafts.gateCode; keep(); render(); },
};

// ---- render and events ----
let timer; function toast(m) { const el = $('#toast'); el.textContent = m; if ($('#dlg').open) $('#dlg').append(el); else document.body.append(el); clearTimeout(timer); timer = setTimeout(() => el.textContent = '', 3500); }
function restore(root) { root.querySelectorAll('input[id],select[id],textarea[id]').forEach(el => { if (!el.closest('#dlg') && el.id in ui.drafts) el.value = ui.drafts[el.id]; }); }
function filterHomes() { const q = ($('#homeSearch')?.value || '').trim().toLowerCase(); document.querySelectorAll('.h').forEach(b => b.classList.toggle('dim', (ui.filter !== 'all' && b.dataset.k !== ui.filter) || !b.dataset.q.includes(q))); }
function render() {
  document.documentElement.lang = ui.fil && role !== 'board' ? 'fil' : 'en';
  $('#roles').innerHTML = Object.keys(TABS).map(r => `<button data-do="role" data-id="${r}" aria-pressed="${r === role}">${{ board: 'Board', resident: 'Resident', guard: 'Guard' }[r]}</button>`).join('');
  $('#lang').textContent = ui.fil ? 'English' : 'Filipino'; $('#lang').hidden = role === 'board';
  $('#main').innerHTML = V[tab]() + (api.isDemo ? '<p class="wrap soft" style="margin-top:28px"><small>Sample village, names and figures. Changes stay in this browser.</small></p>' : '');
  $('#tabs').innerHTML = TABS[role].map(([k, en, fil]) => `<a href="#${role}-${k}" ${k === tab ? 'aria-current="page"' : ''}>${t(en, fil)}</a>`).join(''); $('#tabs').hidden = TABS[role].length < 2; $('#tabs').style.display = TABS[role].length < 2 ? 'none' : '';
  restore($('#main')); filterHomes(); drawQR();
}
function drawQR() { if (window.qrcode) document.querySelectorAll('[data-qr]').forEach(el => { const q = window.qrcode(0, 'M'); q.addData(el.dataset.qr); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 6, margin: 0 }); }); }
async function route() {
  const [r, k] = location.hash.slice(1).split('-'); const nr = TABS[r] ? r : 'board', changed = nr !== role || !D;
  const nt = TABS[nr].some(x => x[0] === k) ? k : TABS[nr][0][0];
  try {
    if (nr === 'guard' && ui.offline && ui.gate) D = ui.gate; else if (changed || nr === 'guard') D = await api.load(nr);
    if (nr === 'guard') { ui.gate = D; keep(); }
  } catch (e) { if (nr === 'guard' && ui.gate) D = ui.gate; else { $('#main').innerHTML = `<p class="wrap">${esc(e.message)}</p>`; return; } }
  role = nr; tab = nt; render(); scrollTo(0, 0);
}
document.addEventListener('click', e => { const b = e.target.closest('button[data-do]'); if (b) A[b.dataset.do](b.dataset.id, b.dataset.n); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('button.b'), ids = [...f.elements].map(x => x.id).filter(Boolean), inDlg = f.closest('dialog');
  b.disabled = true; const old = { ...ui.drafts }; ids.forEach(i => delete ui.drafts[i]);
  const ok = await F[f.dataset.do](Object.fromEntries(new FormData(f)), f.dataset.id); b.disabled = false;
  if (ok === false) ui.drafts = old; else if (inDlg) { payKey = api.newKey(); $('#dlg').close(); }
  keep();
});
document.addEventListener('input', e => { if (e.target.id === 'homeSearch') return filterHomes(); if (e.target.id && !e.target.closest('#dlg')) { ui.drafts[e.target.id] = e.target.value; keep(); } });
$('#dlg').addEventListener('close', () => { ui.openHome = null; document.body.append($('#toast')); });
addEventListener('hashchange', route); addEventListener('load', drawQR);
addEventListener('online', () => role === 'guard' && send(sync, 'Back online')); addEventListener('offline', () => role === 'guard' && render());
route();
