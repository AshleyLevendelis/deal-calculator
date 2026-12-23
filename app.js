(function () {
  var DEALS = 'deal-analyser:deals', DEAL = 'deal-analyser:deal';
  var THEME = 'deal-analyser:theme', EXPLAIN = 'deal-analyser:explanations', PERSONA = 'deal-analyser:persona';
  var LETTING = 'deal-analyser:lettingType', ONBOARDED = 'deal-analyser:onboarded';
  var $ = function (id) { return document.getElementById(id); };
  var gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
  var gbp2 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 2 });
  var money = function (v) { return (v <= -0.5 ? '−' : '') + gbp.format(Math.abs(v)); };
  var money2 = function (v) { return (v <= -0.005 ? '−' : '') + gbp2.format(Math.abs(v)); };
  function fmt(f, v) {
    if (v == null) return '—';
    if (typeof v === 'string') return v;
    if (f === 'gbp') return money(v);
    if (f === 'gbp2') return money2(v);
    if (f === 'pct') return (v * 100).toFixed(1).replace(/^-(?=0\.0$)/, '').replace('-', '−') + '%';
    if (f === 'months') return (Math.round(v * 10) / 10) + ' months';
    return String(v);
  }
  function load(k, d) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }   // false: the phone's storage is full
  function tone(el, v) {
    el.classList.remove('good', 'bad');
    if (typeof v === 'number' && v !== 0) el.classList.add(v > 0 ? 'good' : 'bad');
  }
  // The person's own targets and stamp duty setting (Settings and the Calculator). Applied before anything is drawn;
  // every verdict, colour and label then reads them from calc.js.
  var TARGETS_STORE = 'deal-analyser:targets', TAX_STORE = 'deal-analyser:tax';
  Calc.setTargets(load(TARGETS_STORE, null) || {}); Calc.setTax(load(TAX_STORE, null) || {});
  function flipPct() { return Calc.targets().flip + '%'; }
  // Flip net profit: green at the flip target or more, amber ('ok') from 5 points under it, red below. A mark goes with
  // each colour (✓ ~ ✗) so it does not rely on colour alone. flipCls turns the verdict into the colour class.
  function flipOkPct() { return Calc.flipOkFrom() + '%'; }
  function flipCls(m) { var v = Calc.flipVerdict(m); return v === 'ok' ? 'amber' : v || ''; }
  function roiPct() { return Calc.targets().roi + '%'; }
  function flipMarginText(m) { var t = fmt('pct', m), v = Calc.flipVerdict(m); return v === 'good' ? t + ' ✓' : v === 'bad' ? t + ' ✗' : v === 'ok' ? t + ' ~' : t; }
  function setVerdict(el, m) { el.classList.remove('good', 'bad', 'amber'); var c = flipCls(m); if (c) el.classList.add(c); }
  function flipNote(v) { return v === 'good' ? ' (meets the ' + flipPct() + ' target)' : v === 'ok' ? ' (OK: between ' + flipOkPct() + ' and the ' + flipPct() + ' target)' : v === 'bad' ? ' (thin, below ' + flipOkPct() + ')' : ''; }
  // ROI on cash left in: green at the target (50% to start) or more, red below. A tick or cross goes with the colour so it does not rely on colour alone.
  function cashRoiText(r) { var t = fmt('pct', r), v = Calc.cashRoiVerdict(r); return typeof r === 'number' ? (v === 'good' ? t + ' \u2713' : v === 'bad' ? t + ' \u2717' : t) : t; }
  function setCashRoi(el, r) { el.classList.remove('good', 'bad', 'amber'); var v = Calc.cashRoiVerdict(r); if (v) el.classList.add(v); }
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // ---- Settings: theme, explanations, persona, letting type -------------------------------------------
  function theme() { return load(THEME, 'system'); }
  function applyTheme() {
    var t = theme();
    if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  }
  function explanationsOn() { var v = load(EXPLAIN, null); return v == null ? load(PERSONA, '') === 'new' : !!v; }
  var PERSONAS = [
    ['new', "I'm new to property", 'Plain-English explanations next to every result.'],
    ['invest', 'I invest already', 'Just the numbers, laid out to scan fast.'],
    ['source', 'I source deals for clients', 'Branded deal packs to send to clients.']
  ];
  // The setup answers change the app (design 10, 7 Oct 2026; the rules are in prefs.js): your letting type's strategies go
  // first in every strategy list, the Calculator opens on its way out, and a sourcer gets the deal pack.
  function preferredCalcs(ids) { return Prefs.order(load(LETTING, ''), ids || STRATS.map(function (x) { return x.key; })); }
  function clientReportsOn() { return Prefs.clientReports(load(PERSONA, '')); }
  // Open the Calculator where your letting type points (main screen, that way out chosen). false for not sure / none.
  function openPreferred() { var o = Prefs.opening(load(LETTING, '')); if (!o) return false; calcKey = o.calc; store(STRAT_KEY, calcKey); setLet(o.exit); return true; }

  // The deal is only what the person has typed. Every calculator reads it, so a value entered once
  // appears in every calculator that has that field. Anything not typed shows the sheet's example.
  var deal = load(DEAL, {});
  var current = null, nodes = {};
  // The figures reused on every deal (legal costs, LTV...). Stored apart from the deal, applied under whatever is typed.
  var USUAL_KEY = 'deal-analyser:usual', usual = load(USUAL_KEY, {});
  function eff(d) { return Calc.withUsual(d, usual); }

  // A note on a saved deal (viewing booked, what the agent said...), kept with the deal on this phone.
  function noteArea(initial, onChange) {
    var ta = h('textarea', 'note-input'); ta.rows = 3; ta.placeholder = 'Viewing booked, what the agent said, things to check...'; ta.value = initial || '';
    ta.setAttribute('aria-label', 'Notes'); ta.addEventListener('input', function () { onChange(ta.value); }); return ta;
  }
  function ledgerRow(label, value, cls) {
    var row = h('div', 'lg-stat'); row.appendChild(h('span', '', label)); row.appendChild(h('b', 'fig' + (cls ? ' ' + cls : ''), value)); return row;
  }
  // ---- Calculators list --------------------------------------------------------------------------
  function exampleCount(c, only) {
    var n = 0; c.layout.forEach(function (sec) { sec.items.forEach(function (it) {
      var id = it.field ? it.field.id : null;
      if (only && only.indexOf(id) < 0) return;
      if (id && !Object.prototype.hasOwnProperty.call(deal, id) && !(Object.prototype.hasOwnProperty.call(usual, id) && usual[id] !== '')) n++;
    }); });
    return n;
  }
  // ---- The Calculator tab: one screen, a strategy picker, the result, then the figures ------------------------
  // The design's picker plus HMO BTL and SA BTL, which it leaves out. "brr" is the flip calculator read as a refinance.
  var STRATS = [
    { key: 'brr', name: 'BRR & flip', calc: 'flip' }, { key: 'recycle', name: 'Max price', calc: 'recycle' },
    { key: 'btl', name: 'BTL', calc: 'btl' }, { key: 'hmo', name: 'HMO BTL', calc: 'hmo' }, { key: 'sabtl', name: 'SA BTL', calc: 'sabtl' },
    { key: 'r2rhmo', name: 'R2R HMO', calc: 'r2rhmo' }, { key: 'r2rsa', name: 'R2R SA', calc: 'r2rsa' }
  ];
  // One plain sentence per strategy, so the abbreviations never have to be known.
  var STRAT_HELP = {
    recycle: 'Max price: the most you can pay and still get all your money back when you refinance.',
    brr: 'Five figures give both answers: what a refinance leaves in the deal (BRR) and the profit if you sell (flip). Add a strategy below for the rental return.',
    btl: 'BTL (buy to let): a normal rental bought with a mortgage.',
    hmo: 'HMO BTL: a house let by the room, bought with a mortgage.',
    sabtl: 'SA BTL: serviced accommodation (nightly lets), bought with a mortgage.',
    r2rhmo: 'R2R HMO (rent to rent): you rent the house and let it by the room.',
    r2rsa: 'R2R SA (rent to rent): you rent the house and run it as nightly lets.',
    bridging: 'Bridging: a short-term loan used to buy and refurbish.'
  };
  // BRR: after the refinance, how it will be let. Chosen from a dropdown; the rental figures asked for follow the choice.
  var LET_KEY = 'deal-analyser:brrlet', brrLet = load(LET_KEY, 'none');
  if (!Calc.BRR_LETTING.hasOwnProperty(brrLet)) brrLet = 'none';
  function setLet(v) { brrLet = v; store(LET_KEY, v); }
  // The three refinance calculators now live inside BRR. Anything that points at one of them lands there with its letting type chosen.
  function goCalc(id) {
    var l = id === 'flip' ? 'btl' : id === 'hmobrr' ? 'hmo' : id === 'sabrr' ? 'sa' : null;
    if (l) { setLet(l); location.hash = '#c/brr'; } else location.hash = '#c/' + id;
  }
  var STRAT_KEY = 'deal-analyser:strategy', calcKey = load(STRAT_KEY, null), offerText = '';
  function stratByKey(k) { return STRATS.filter(function (x) { return x.key === k; })[0]; }
  // What each strategy shows up top: a one-line description, the headline figure and three result rows.
  var RESULTS = {
    btl: { desc: 'A standard mortgaged rental', hero: { key: 'roi', kind: 'roi', cap: 'Return on money in' }, rows: [['Monthly profit', 'monthly', 'gbp2', true], ['Money in', 'totalIn', 'gbp'], ['Breakeven', 'breakeven', 'months']] },
    hmo: { desc: 'Let by the room, with a mortgage', hero: { key: 'roi', kind: 'roi', cap: 'Return on money in' }, rows: [['Monthly profit', 'monthly', 'gbp2', true], ['Money in', 'totalIn', 'gbp'], ['Breakeven', 'breakeven', 'months']] },
    sabtl: { desc: 'Nightly lets, with a mortgage', hero: { key: 'roi', kind: 'roi', cap: 'Return on money in' }, rows: [['Monthly profit', 'monthly', 'gbp2', true], ['Money in', 'totalIn', 'gbp'], ['Breakeven', 'breakeven', 'months']] },
    sabrr: { desc: 'Refurb, refinance, nightly lets', hero: { key: 'roi', kind: 'cashroi', cap: 'ROI on cash left in' }, rows: [['Left in after refinance', 'cashLeft', 'gbp'], ['Monthly profit', 'monthly', 'gbp2', true], ['New mortgage', 'newMortgage', 'gbp']] },
    r2rhmo: { desc: 'Rent it, let by the room', hero: { key: 'roi', kind: 'roi', cap: 'Return on money in' }, rows: [['Monthly profit', 'monthly', 'gbp2', true], ['Money in', 'totalIn', 'gbp'], ['Breakeven', 'breakeven', 'months']] },
    r2rsa: { desc: 'Rent it, run as serviced accommodation', hero: { key: 'roi', kind: 'roi', cap: 'Return on money in' }, rows: [['Monthly profit', 'monthly', 'gbp2', true], ['Money in', 'totalIn', 'gbp'], ['Breakeven', 'breakeven', 'months']] },
    bridging: { desc: 'Short-term loan to buy and refurb', hero: { key: 'totalCost', kind: 'cost', cap: 'Total cost of the loan' }, rows: [['Interest', 'totalInterest', 'gbp'], ['Net advance', 'netAdvance', 'gbp'], ['Repaid at the end', 'redemption', 'gbp']] }
  };
  // BRR result: before a letting type is chosen it is the refinance on its own (cash left in or pulled out);
  // once one is chosen it is the return on the cash left in, with the rent figures behind it.
  function heroOf(def, v) {
    var val = v[def.key];
    if (def.kind === 'cashleft') {
      var ck = typeof val === 'number' ? Calc.cashKind(val) : null;
      return { text: ck === 'out' ? '\u2212' + money(Math.abs(Math.round(val))) : ck ? money(Math.round(val)) : '\u2014', cls: ck === 'in' ? 'amber' : ck ? 'good' : '',
        cap: ck === 'in' ? 'Cash left in after the refinance' : ck === 'out' ? 'Cash pulled out by the refinance (minus = pulled out)' : ck === 'even' ? 'All your money back in the refinance' : '' };
    }
    if (def.kind === 'cost') return { text: fmt('gbp', val), cls: '', cap: def.cap };
    if (def.kind === 'flip') { var fv = Calc.flipVerdict(val); return { text: fmt('pct', val), cls: typeof val !== 'number' ? '' : val < 0 ? 'bad' : flipCls(val), cap: def.cap + (fv ? ' \u2014' + flipNote(fv).replace(/[()]/g, '') : '') }; }
    if (typeof val === 'string' && val.charAt(0) === '\u221e') return { text: '\u221e', cls: 'good', cap: 'No cash left in' };
    if (def.kind === 'cashroi') {
      var cv = Calc.cashRoiVerdict(val);
      return { text: typeof val === 'number' ? fmt('pct', val) : '\u2014', cls: cv || '', cap: def.cap + (cv === 'good' ? ' \u2014 meets the ' + roiPct() + ' target' : cv === 'bad' ? ' \u2014 below the ' + roiPct() + ' target' : '') };
    }
    if (typeof val !== 'number') return { text: '\u2014', cls: '', cap: def.cap };
    return { text: fmt('pct', val), cls: val < 0 ? 'bad' : val < 0.08 ? 'amber' : 'good', cap: def.cap };
  }
  function fieldDef(calc, id) {
    for (var i = 0; i < calc.layout.length; i++) for (var k = 0; k < calc.layout[i].items.length; k++) { var it = calc.layout[i].items[k]; if (it.field && it.field.id === id) return it.field; }
    return null;
  }
  var FLIP_CALC = Calc.find('flip');
  // A worked-out figure shown among the inputs, so nothing in the sum is hidden: stamp duty is not typed, but it is seen.
  // It is filled by update() like a working row ('p' = from the primary screen's flip calculator).
  function readonlyRow(card, k, src) {
    var row = h('div', 'lg-stat ro-row'), lab = h('span', '', k.label), note = k.id === 'sdlt' ? 'Worked out for ' + Calc.taxLabel().short + ' (' + Calc.taxLabel().tax + ')' : k.note;
    if (note) lab.appendChild(h('small', '', note));
    var val = h('b', 'fig ro-val'); row.appendChild(lab); row.appendChild(val); card.appendChild(row);
    nodes.calcs.push([k, val, row, src]);
  }
  // ---- The Live ledger (design 6c "Verdict docked"): the Calculator's primary screen ---------------------------
  // One screen: a pinned answer, the four ways out side by side, the deal with sliders, how the chosen way out does, the
  // detail folded into cards, and a plain-words verdict docked above the buttons. Every number comes from
  // Calc.ledger; this file only draws it. The DOM is built once and refreshLedger() updates figures in place, so a slider
  // being dragged or a number being typed is never rebuilt under the finger.
  // How it is paid for (Ashley, 15 Oct 2026): no funding to start with, so the BRR results show on their own; Mortgage or
  // Bridging is chosen if wanted. An older phone that had bridging on keeps it.
  var BRIDGE_KEY = 'deal-analyser:brrBridge', FUND_KEY2 = 'deal-analyser:fundMode', ledgerStart = null, holdT = null, holdI = null;
  var fundMode = load(FUND_KEY2, null); if (fundMode !== 'cash' && fundMode !== 'mortgage' && fundMode !== 'bridge') fundMode = load(BRIDGE_KEY, false) ? 'bridge' : 'cash';
  var bridgeOn = fundMode === 'bridge';
  function setFund(m) { fundMode = m; bridgeOn = m === 'bridge'; store(FUND_KEY2, m); }
  function fundFromDeal(d) {                                         // a saved deal remembers how it was paid for (older ones: mortgage or bridge)
    if (d.fund === 'cash' || d.fund === 'mortgage' || d.fund === 'bridge') setFund(d.fund); else if (typeof d.bridge === 'boolean') setFund(d.bridge ? 'bridge' : 'mortgage');
  }
  var DEAL_ORDER = ['endValue', 'refurb', 'legal', 'otherUpfront', 'purchasePrice'];   // design 7a
  var DEAL_ROWS = {
    endValue: { range: [80000, 400000], levels: [1000, 200, 50], nudge: 1000, grow: 10000 },
    purchasePrice: { range: [50000, 300000], levels: [1000, 200, 50], nudge: 500, grow: 10000 },
    refurb: { range: [0, 120000], levels: [500, 100, 25], nudge: 250, grow: 10000 },
    legal: { range: [0, 10000], levels: [100, 20, 5], nudge: 50, grow: 1000 },
    otherUpfront: { range: [0, 20000], levels: [50, 20, 5], nudge: 100, grow: 1000 }
  };
  var RENT_RANGE = { monthlyRent: [300, 3000, 25], mortgageRate: [2, 10, 0.05], mgmtPct: [0, 20, 0.5], voidsPct: [0, 20, 0.5], rooms: [1, 10, 1], roomRate: [200, 1200, 5],
    furnishing: [0, 20000, 250], maintPct: [0, 20, 0.5], council: [0, 400, 1], utilities: [0, 800, 5], other: [0, 800, 5], nightlyRate: [40, 400, 5], occupancyPct: [30, 100, 1],
    commPct: [0, 30, 0.5], maintOnMortgagePct: [0, 30, 0.5], channel: [0, 100, 1], maintOnRentPct: [0, 20, 0.5], insurance: [0, 200, 1], depositPct: [5, 50, 1], ltv: [50, 85, 1] };
  var EXIT_CARDS = [['none', 'Flip'], ['btl', 'BTL'], ['hmo', 'HMO'], ['sa', 'SA']];
  var EXIT_NAME = Calc.EXIT_NAMES;
  // The bridge's five figures (design 1b): net loan in a 60%-140% window like the money sliders, the rest in fixed ranges
  // (a typed figure may go past the top). levels: the step, then finer steps when the finger slides down.
  var BRIDGE_ROWS = { bridgeNet: { window: true, range: [0, 300000], levels: [500, 100, 25], nudge: 500, grow: 10000 }, bridgeRatePct: { range: [0, 2], levels: [0.01, 0.01, 0.01] },
    bridgeMonths: { range: [1, 24], levels: [1, 1, 1] }, bridgeArrangePct: { range: [0, 5], levels: [0.05, 0.01, 0.01] }, bridgeExitPct: { range: [0, 3], levels: [0.05, 0.01, 0.01] }, bridgeLegal: { range: [0, 5000], levels: [50, 10, 5] }, bridgeValuation: { range: [0, 2000], levels: [25, 5, 1] }, bridgeBroker: { range: [0, 5000], levels: [50, 10, 5] } };
  var BRIDGE_IDS = Calc.BRIDGE_FIGS.map(function (f) { return f[0]; });
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function isInf(v) { return typeof v === 'string' && v.charAt(0) === '∞'; }
  function cashText(v) { return Calc.cashKind(v) === 'out' ? '−' + money(Math.abs(Math.round(v))) : money(Math.round(v)); }
  function signedMoney(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + money(Math.abs(Math.round(v))); }
  function minusMoney(v) { return (v < 0 ? '−' : '') + money(Math.abs(v)); }
  function pctText(v) { return typeof v === 'number' && isFinite(v) ? fmt('pct', v) : isInf(v) ? '∞' : '—'; }
  function tickOf(verdict) { return verdict === 'good' ? ' ✓' : verdict === 'bad' ? ' ✗' : ''; }
  function isTyped(id) { return Object.prototype.hasOwnProperty.call(deal, id) || (Object.prototype.hasOwnProperty.call(usual, id) && usual[id] !== ''); }
  function holdEnd() { clearTimeout(holdT); clearInterval(holdI); }
  // The option picker (restyle, 15 Oct 2026): the calculator's ink-filled segmented track. opts: [[key, label]]. More than four
  // options scroll sideways with the scrollbar hidden and the chosen pill brought into view.
  function segPicker(opts, value, onPick, o) {
    o = o || {};
    var seg = h('div', 'segmented s6' + (opts.length > 4 ? ' seg-scroll' : '') + (o.cls ? ' ' + o.cls : '')), btns = [];
    seg.setAttribute('role', 'group'); if (o.label) seg.setAttribute('aria-label', o.label);
    var show = function (b) { if (seg.scrollWidth > seg.clientWidth) seg.scrollLeft = Math.max(0, b.offsetLeft - (seg.clientWidth - b.offsetWidth) / 2); };
    opts.forEach(function (x) {
      var b = h('button', '', x[1]); b.type = 'button'; b.setAttribute('aria-pressed', String(x[0] === value));
      b.onclick = function () { if (x[0] === value) return; value = x[0]; btns.forEach(function (y) { y.setAttribute('aria-pressed', String(y === b)); }); show(b); onPick(x[0]); };
      btns.push(b); seg.appendChild(b);
    });
    setTimeout(function () { btns.forEach(function (b) { if (b.getAttribute('aria-pressed') === 'true') show(b); }); }, 0);
    return seg;
  }
  // Buy | Rent to rent, in the pinned panel's title row (design 10a). Buy is the calculator; Rent to rent is the same screen
  // with the R2R panel, picker and figures. The last kind used (HMO or SA) is remembered for the session.
  var r2rKind = null;
  function modeSwitch(mode) {
    var seg = segPicker([['buy', 'Buy'], ['r2r', 'Rent to rent']], mode, function (m) {
      location.hash = m === 'buy' ? '#c/brr' : '#c/' + (r2rKind || preferredCalcs(Object.keys(R2R_MODES))[0]);
    }, { cls: 'mode-seg', label: 'Buy or rent to rent' });
    return seg;
  }
  function setFig(id, v) { deal[id] = v; store(DEAL, deal); refreshLedger(); }
  function refreshLedger() {
    if (nodes.r2r) { refreshR2R(); return; }
    if (!nodes.ledger) return;
    var L = Calc.ledger(eff(deal), fundMode), X = L.exits[brrLet] || L.exits.none;
    nodes.ledger.forEach(function (f) { f(L, X); });
  }

  // A number that can be tapped and typed over. While it has focus its text is left alone; figures still update around it.
  function numBox(o) {
    var input = h('input', o.cls || ''); input.setAttribute('inputmode', o.decimal ? 'decimal' : 'numeric'); input.setAttribute('autocomplete', 'off'); input.placeholder = '0';
    if (o.label) input.setAttribute('aria-label', o.label); if (o.id) input.id = o.id;
    input.addEventListener('focus', function () { setTimeout(function () { try { input.select(); } catch (e) {} }, 0); });
    input.addEventListener('input', function () {
      var raw = o.decimal ? input.value.replace(/[^0-9.]/g, '') : input.value.split('.')[0].replace(/[^0-9]/g, ''), dot = raw.indexOf('.');
      if (dot >= 0) raw = raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, '');       // "£125,000.50" pasted into a whole-pound box is 125,000
      if (input.value !== raw) input.value = raw;                      // letters and symbols never stay in the box
      input.classList.remove('ex'); o.set(o.decimal ? raw : (Number(raw) || 0));
    });
    input.addEventListener('blur', function () { input.value = o.show(o.get()); });
    input._sync = function () { if (document.activeElement !== input) input.value = o.show(o.get()); input.classList.toggle('ex', !!o.example && o.example()); };
    return input;
  }
  // The small − and + beside a slider: one step a tap, repeating while held.
  function nudge(dir, o, cls) {
    var b = h('button', 'nudge' + (cls ? ' ' + cls : ''), dir < 0 ? '−' : '+'); b.type = 'button'; b.setAttribute('aria-label', (dir < 0 ? 'Less: ' : 'More: ') + o.label);
    var bump = function () { var v = Number((Math.round((o.get() + dir * o.step) / o.step) * o.step).toFixed(4)); o.set(Math.max(minOf(o), Math.min(o.max(), v))); };
    b.addEventListener('pointerdown', function () { holdEnd(); bump(); holdT = setTimeout(function () { holdI = setInterval(bump, 70); }, 380); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, holdEnd); });
    b.addEventListener('click', function (e) { if (e.detail === 0) bump(); });            // keyboard (Enter / Space) has no pointer
    return b;
  }
  // The precision slider (design 6c). The finger is tracked by the wrapper exactly as before: dragging is relative (nothing
  // jumps on touch), sliding the finger DOWN gives finer steps, and at full speed it snaps to magnets (the start figure, the
  // recycle price). A tap with no movement jumps to that point. What is drawn is new: a 20px track, a fill, a 34px thumb,
  // a value bubble while the finger is on it, and a green glow with a small vibration whenever it settles on a magnet.
  // A visually hidden range input keeps it reachable by keyboard and screen readers; its arrow keys step like − and +.
  function scrubber(o) {
    var wrap = h('div', 'scrub'), r = h('input'); r.type = 'range'; r.className = 'scrub-in'; r.min = minOf(o); r.step = 'any'; r.setAttribute('aria-label', o.label);
    var track = h('div', 'scrub-track'), fill = h('i', 'scrub-fill'), thumb = h('div', 'scrub-thumb'), bubble = h('div', 'scrub-bubble');
    track.appendChild(fill); bubble.hidden = true;
    wrap.appendChild(r); wrap.appendChild(track); wrap.appendChild(thumb); wrap.appendChild(bubble);
    var rt = function (v, st) { return Number((Math.round(v / st) * st).toFixed(4)); };
    var clampV = function (v) { return Math.max(minOf(o), Math.min(o.max(), v)); };
    var magnet = function (v) { var s = o.snaps ? o.snaps() : [], span = o.max() - minOf(o); for (var i = 0; i < s.length; i++) if (s[i] != null && Math.abs(v - s[i]) <= span * 0.015) return s[i]; return null; };
    var snapT = null;
    // The snap tick: a short buzz (phones that allow it), the thumb glows and the caller can say what it snapped to.
    wrap._snap = function (to) {
      try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
      wrap.classList.add('snapped'); if (o.onSnap) o.onSnap(to);
      clearTimeout(snapT); snapT = setTimeout(function () { wrap.classList.remove('snapped'); if (o.onSnap) o.onSnap(null); }, 900);
    };
    // Where a value sits along the track: the thumb's centre runs from 20px in at the left to 20px in at the right.
    wrap._at = function (v) { var lo = minOf(o), span = (o.max() - lo) || 1, p = Math.max(0, Math.min(1, (v - lo) / span)); return 'calc(20px + (100% - 40px) * ' + p.toFixed(4) + ')'; };
    var sc = null;
    wrap.addEventListener('pointerdown', function (e) {
      e.preventDefault(); try { wrap.setPointerCapture(e.pointerId); } catch (x) {}
      scrubbing = true;
      var b = wrap.getBoundingClientRect();
      sc = { x: e.clientX, y: e.clientY, lastX: e.clientX, v: o.get(), w: b.width || 1, left: b.left, moved: false, level: 0, snapAt: magnet(o.get()) };   // starting on a magnet is not arriving at it
      wrap.classList.add('dragging'); bubble.hidden = false; wrap._sync();
      if (o.onLevel) o.onLevel(0);
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!sc) return;
      var dx = e.clientX - sc.lastX; sc.lastX = e.clientX; if (Math.abs(e.clientX - sc.x) > 3) sc.moved = true; if (!sc.moved) return;
      var dy = Math.abs(e.clientY - sc.y), level = dy < 40 ? 0 : dy < 100 ? 1 : 2, span = o.max() - minOf(o);
      sc.v = clampV(sc.v + dx / sc.w * span * [1, 0.25, 0.08][level]);
      var out = rt(sc.v, o.levels[level]);
      if (level === 0) { var m = magnet(sc.v); if (m != null) { out = m; if (sc.snapAt !== m) { sc.snapAt = m; wrap._snap(m); } } else sc.snapAt = null; }   // once per entry
      if (sc.level !== level) { sc.level = level; if (o.onLevel) o.onLevel(level); }
      o.set(clampV(out));
    });
    var end = function (e) {
      if (!sc) return;
      if (!sc.moved && e.type === 'pointerup') { var v = minOf(o) + Math.max(0, Math.min(1, (e.clientX - sc.left) / sc.w)) * (o.max() - minOf(o)), m = magnet(v); if (m != null) wrap._snap(m); o.set(m != null ? m : clampV(rt(v, o.levels[0]))); }
      sc = null; scrubbing = false; wrap.classList.remove('dragging'); bubble.hidden = true; if (o.onLevel) o.onLevel(null);
      if (o.onEnd) o.onEnd();                                  // e.g. let the slider's window move now the finger is off
    };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
    var step = function (dir) { var v = Number((Math.round((o.get() + dir * o.step) / o.step) * o.step).toFixed(4)); o.set(clampV(v)); if (o.onEnd) o.onEnd(); };
    r.addEventListener('keydown', function (e) {
      var dir = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (dir) { e.preventDefault(); step(dir); }
    });
    r.addEventListener('input', function () { o.set(clampV(rt(Number(r.value), o.levels[0]))); });   // assistive tech setting a value
    wrap._sync = function () {
      var v = o.get(), at = wrap._at(v);
      r.min = minOf(o); r.max = o.max(); r.value = v; if (o.bubble) r.setAttribute('aria-valuetext', o.bubble(v));
      fill.style.width = at; thumb.style.left = at; bubble.style.left = at;
      if (!bubble.hidden && o.bubble) bubble.textContent = o.bubble(v);
    };
    return wrap;
  }
  // A slider's top that is never a ceiling: it starts at the usual top or 1.5 times the figure the deal opened with, and
  // once the figure reaches it (and the finger is off the slider) it stretches to 1.5 times the figure, up to 4 times the usual
  // top. Typing is never limited. (Used by the rent sliders; the money sliders use valueWindow.)
  var scrubbing = false;
  function minOf(o) { return typeof o.min === 'function' ? o.min() : o.min; }
  // The money sliders (end value, price, refurb, legal) cover a window round the figure: 60% to 140% of it,
  // so a step means the same share of the figure at 150k or 1.5m. When the figure is left near either end (or typed
  // outside), the window moves to centre on it once the finger is off. A figure of 0 uses the usual range.
  function valueWindow(cfg, start, get) {
    var u = cfg.grow, fit = function (v) { v = Number(v) || 0; return v > 0 ? [Math.max(0, Math.floor(v * 0.6 / u) * u), Math.ceil(v * 1.4 / u) * u] : cfg.range.slice(); };
    var w = fit(start);
    return { lo: function () { return Math.min(w[0], get()); }, hi: function () { return Math.max(w[1], get()); },
      settle: function () { if (scrubbing) return; var v = get(), edge = (w[1] - w[0]) * 0.1; if (v < w[0] + edge || v > w[1] - edge) { var n = fit(v); if (n[0] !== w[0] || n[1] !== w[1]) w = n; } } };
  }
  function stretchTop(base, start, unit, get) {
    var up = function (v) { return Math.ceil(v / unit) * unit; }, top = Math.max(base, up(1.5 * (Number(start) || 0)));
    return { hi: function () { return Math.max(top, get()); },
      grow: function () { if (!scrubbing && get() >= top * 0.97) top = Math.max(top, Math.min(up(get() * 1.5), base * 4)); } };   // never runs away: at most 4x the usual top unless typed
  }
  function statRow(label, cls) { var row = h('div', 'lg-stat'), l = h('span', '', label), v = h('b', 'fig ' + (cls || '')); row.appendChild(l); row.appendChild(v); return { row: row, label: l, val: v }; }
  // A result tile under "How {exit} does": the figure in its verdict colour, the label underneath.
  function tile(label) { var t = h('div', 'lg-tile'), v = h('b', 'fig'), l = h('span', '', label); t.appendChild(v); t.appendChild(l); return { el: t, val: v, label: l }; }
  function blankTiles(T) { Object.keys(T).forEach(function (k) { T[k].val.textContent = '—'; T[k].val.className = 'fig faint'; }); }
  // The verdict strip's targets: shut to start with, then open or shut as last left for the rest of the session.
  var TARGETS_KEY = 'deal-analyser:targetsOpen', targetsOpen = false;
  try { targetsOpen = !!sessionStorage.getItem(TARGETS_KEY); } catch (e) {}
  // Design 8a: the page under the exit tiles shows Figures (everything you enter) or Results (the answer). Figures to
  // start with, then whichever was last chosen for the rest of the session (not per deal).
  var VIEW_KEY = 'deal-analyser:ledgerView', ledgerView = 'figures';
  try { ledgerView = sessionStorage.getItem(VIEW_KEY) === 'results' ? 'results' : 'figures'; } catch (e) {}
  // "Your own money in": the rows (deposit, stamp duty, legal, other costs, refurb, furnishing, bridging when above 0, the
  // mortgage and the total), a one-line summary and the caption. Drawn in the fold under Figures and the card under Results.
  function ownMoney(R, rowsEl, sumEl, capEl, exitKey) {
    R.push(function (L) {                                               // 11 Oct 2026: the same split as How you'll pay
      var F = Calc.funding(L, exitKey);
      sumEl.textContent = money(F.own) + ' yours · ' + money(F.loan.amount) + ' borrowed';
      capEl.textContent = ''; rowsEl.classList.add('fund11-rows'); fundingRows(rowsEl, F, L);
    });
  }
  // Where the money comes from, as rows that add up (Calc.funding): every cost, the total to pay, less the loan, then your
  // own money; a note on what the loan is and, for a bridge, what is repaid at the end. Used by How you'll pay and Results.
  function fundingRows(el, F, L) {
    el.innerHTML = '';
    var row = function (label, value, cls) { var r = h('div', 'fund11-row' + (cls ? ' ' + cls : '')); r.appendChild(h('span', '', label)); r.appendChild(h('b', 'fig', value)); el.appendChild(r); return r; };
    F.rows.forEach(function (r) { row(r[0], money(r[1])); });
    row('Total to pay', money(F.total), 'f-sum');
    var dep = num(L.ps.depositPct), P0 = num(L.ps.purchasePrice);
    var loanLab = F.loan.kind === 'bridge' ? 'Bridging loan (the net the lender sends)' : 'Mortgage (' + (100 - dep) + '% of the price)';
    if (F.loan.amount > 0) row('Less: ' + loanLab, '−' + money(F.loan.amount), 'f-less');
    row('From your own money', money(F.own), 'f-own');
    var note = F.loan.kind === 'bridge'
      ? 'At the end you repay ' + money(F.loan.repay) + ' (the net plus ' + money(F.loan.interest) + ' rolled-up interest' + (F.loan.exit > 0 ? ' and a ' + money(F.loan.exit) + ' exit fee' : '') + '), out of the refinance or the sale.' + (F.over > 0 ? ' The loan is ' + money(F.over) + ' more than you need.' : '')
      : F.loan.amount > 0 ? 'Your money covers the ' + dep + '% deposit (' + money(P0 * dep / 100) + ') and every cost above; the mortgage pays the rest of the price.' : '';
    if (note) el.appendChild(h('p', 'fund11-note', note));
  }
  // A fold card under "More detail": a header that opens it (only one open at a time) with a one-line summary when closed.
  var openFold = null, folds = [];
  // The How you'll pay card's Breakdown: shut to start with, then as last left for the rest of the session.
  var FUND_KEY = 'deal-analyser:fundOpen', fundOpen = false;
  try { fundOpen = !!sessionStorage.getItem(FUND_KEY); } catch (e) {}
  function fold(key, title) {
    var card = h('section', 'lg-fold'), head = h('button', 'fold-head'), txt = h('span', 'fold-txt'), tt = h('b', '', title), sum = h('small'), sign = h('span', 'fold-sign');
    head.type = 'button'; txt.appendChild(tt); txt.appendChild(sum); head.appendChild(txt); head.appendChild(sign); card.appendChild(head);
    var body = h('div', 'fold-body'); card.appendChild(body);
    var tot = h('span', 'fold-tot'); head.insertBefore(tot, sign);
    var f = { key: key, card: card, body: body, sum: sum, title: tt, head: head, sign: sign, tot: tot };
    head.onclick = function () { openFold = openFold === key ? null : key; folds.forEach(drawFold); };
    folds.push(f); drawFold(f); return f;
  }
  function drawFold(f) { var on = openFold === f.key; f.body.hidden = !on; f.sign.textContent = on ? '−' : '+'; f.head.setAttribute('aria-expanded', on); f.card.classList.toggle('open', on); }

  // The verdict strip, inside a pinned panel: one row (score, verdict, Targets), tapped open to show a chip per target.
  // Returns draw(verdict). Shared by the Calculator and Rent to rent.
  function verdictStrip(pin) {
    var strip = h('div', 'vstrip'), sbtn = h('button', 'vs-row'), score = h('span', 'vs-score'), vtxt = h('span', 'vs-txt'), vtitle = h('span'), vdet = h('span', 'vs-detail'), vlab = h('span', 'vs-lab');
    var chipsBox = h('div', 'vs-chips');
    sbtn.type = 'button'; vtxt.appendChild(vtitle); vtxt.appendChild(vdet); sbtn.appendChild(score); sbtn.appendChild(vtxt); sbtn.appendChild(vlab);
    var shead = h('div', 'vs-head'); shead.appendChild(sbtn);
    var tfoot = h('div', 'vs-foot'), tsum = h('span', 'vs-sum'), tlink = h('button', 'vs-link', 'Edit targets →'); tlink.type = 'button'; tlink.onclick = openTargets;
    tfoot.appendChild(tsum); tfoot.appendChild(tlink);
    strip.appendChild(shead); strip.appendChild(chipsBox); strip.appendChild(tfoot); pin.appendChild(strip);
    var drawStrip = function (vd) {
      var any = vd.targets.length > 0, open = any && targetsOpen;
      strip.className = 'vstrip ' + vd.tone; score.textContent = vd.score == null ? '–' : vd.score + '/' + vd.of;
      vtitle.textContent = vd.title; vdet.textContent = ' · ' + vd.detail;
      vlab.hidden = !any; vlab.textContent = open ? 'Hide ▴' : 'Targets ▾';
      sbtn.setAttribute('aria-expanded', open); sbtn.disabled = !any;
      chipsBox.hidden = !open; tfoot.hidden = !open; tsum.textContent = Calc.targetsSummary(); chipsBox.innerHTML = '';
      vd.targets.forEach(function (t, i) {
        // ✓ green when met, ~ amber for an OK flip (still a miss), ✗ red otherwise
        var tn = (vd.tones && vd.tones[i]) || (vd.hits[i] ? 'good' : 'bad'), c = h('span', 'vs-chip'), m = h('span', 'vs-mark ' + tn, tn === 'good' ? '✓' : tn === 'amber' ? '~' : '✗');
        m.setAttribute('aria-label', vd.hits[i] ? 'Met:' : tn === 'amber' ? 'Nearly:' : 'Missed:'); c.appendChild(m); c.appendChild(h('span', '', t)); chipsBox.appendChild(c);
      });
    };
    var lastVerdict = null;
    sbtn.onclick = function () { targetsOpen = !targetsOpen; try { sessionStorage.setItem(TARGETS_KEY, targetsOpen ? '1' : ''); } catch (e) {} if (lastVerdict) drawStrip(lastVerdict); };
    return function (vd) { lastVerdict = vd; drawStrip(vd); };
  }

  // Design 8a / 8b: the Figures | Results switch and its two views, added to the page. Returns { fig, res, set(view, scroll) }.
  // The choice is kept for the session; switching scrolls so the switch sits just under the pinned panel.
  function viewSwitch(page) {
    var sw = h('div', 'lg-switch'), figView = h('div', 'lg-view lg-figures'), resView = h('div', 'lg-view lg-results'), swBtns = {};
    sw.setAttribute('role', 'group'); sw.setAttribute('aria-label', 'Show');
    var setView = function (v, scroll) {
      ledgerView = v; try { sessionStorage.setItem(VIEW_KEY, v); } catch (e) {}
      figView.hidden = v !== 'figures'; resView.hidden = v !== 'results';
      Object.keys(swBtns).forEach(function (k) { swBtns[k].setAttribute('aria-pressed', k === v); });
      if (scroll) { var pinEl = page.querySelector('.pin'); window.scrollTo(0, Math.max(0, sw.getBoundingClientRect().top + window.scrollY - (pinEl ? pinEl.offsetHeight : 0) - 8)); }
    };
    [['figures', 'Figures'], ['results', 'Results']].forEach(function (o) {
      var b = h('button', '', o[1]); b.type = 'button'; b.onclick = function () { if (ledgerView !== o[0]) setView(o[0], true); }; sw.appendChild(b); swBtns[o[0]] = b;
    });
    page.appendChild(sw); page.appendChild(figView); page.appendChild(resView);
    return { fig: figView, res: resView, set: setView };
  }

  function renderLedger(box) {
    var R = []; nodes.ledger = R; folds = [];
    var exit = Calc.BRR_LETTING.hasOwnProperty(brrLet) ? brrLet : 'none', isLet = exit !== 'none';
    var L0 = Calc.ledger(eff(deal), fundMode);
    current = Calc.find(L0.exits[exit].calcId);
    if (!ledgerStart) { ledgerStart = {}; DEAL_ORDER.forEach(function (id) { ledgerStart[id] = num(L0.ps[id]); }); var bf0 = Calc.bridgeFigures(eff(deal)); BRIDGE_IDS.forEach(function (id) { ledgerStart[id] = bf0[id]; ledgerStart['typed:' + id] = Object.prototype.hasOwnProperty.call(deal, id); }); }
    var cur = function (id) { return num(Calc.stateFor(FLIP_CALC, eff(deal))[id]); };
    var exitName = EXIT_CARDS.filter(function (e) { return e[0] === exit; })[0][1];
    if (!(openFold === 'let' && isLet) && !(openFold === 'bridgeWork' && bridgeOn)) openFold = null;   // the letting figures, or the bridge's How it adds up

    // ---- 1. the pinned answer ----
    var pin = h('div', 'pin'), head = h('div', 'pin-head'), right = h('span', 'pin-right'), resetAll = h('button', 'pin-reset', 'Reset'), savePin = h('button', 'pin-save', 'Save');
    resetAll.type = 'button'; savePin.type = 'button'; savePin.onclick = saveDeal;
    head.appendChild(h('span', 'pin-title', 'Calculator')); head.appendChild(modeSwitch('buy')); head.appendChild(savePin); pin.appendChild(head);
    right.appendChild(resetAll); right.appendChild(h('span', 'pin-exit', EXIT_NAME[exit]));
    var resetIds = bridgeOn ? DEAL_ORDER.concat(BRIDGE_IDS) : DEAL_ORDER, now = function (id) { return BRIDGE_IDS.indexOf(id) >= 0 ? Calc.bridgeFigures(eff(deal))[id] : cur(id); };
    resetAll.onclick = function () {
      resetIds.forEach(function (id) { if (BRIDGE_IDS.indexOf(id) >= 0 && !ledgerStart['typed:' + id]) delete deal[id]; else deal[id] = ledgerStart[id]; });
      store(DEAL, deal); refreshLedger();
    };
    R.push(function () { resetAll.hidden = !resetIds.some(function (id) { return now(id) !== ledgerStart[id]; }); });
    var eye = h('div', 'pin-eye'), eyeRow = h('div', 'pin-eyerow'); eyeRow.appendChild(eye); eyeRow.appendChild(right); pin.appendChild(eyeRow);
    var heroRow = h('div', 'pin-row'), hero = h('div', 'pin-fig fig'), side = h('div', 'pin-side'), sideFig = h('div', 'pin-side-fig fig'), sideCap = h('div', 'pin-side-cap');
    side.appendChild(sideFig); side.appendChild(sideCap); heroRow.appendChild(hero); heroRow.appendChild(side); pin.appendChild(heroRow);
    var bar = h('div', 'pin-bar'), barA = h('i', 'a'), barB = h('i', 'b'); bar.appendChild(barA); bar.appendChild(barB); pin.appendChild(bar);
    var caps = h('div', 'pin-caps'), capL = h('span'), capR = h('span'); caps.appendChild(capL); caps.appendChild(capR); pin.appendChild(caps);
    var tag = h('div', 'pin-tag'); pin.appendChild(tag);
    box.appendChild(pin);
    R.push(function (L, X) {
      var v = X.v, loan = num(v.newMortgage), tin = num(v.totalIn), big = Math.max(tin, loan) || 1;
      tag.hidden = !bridgeOn; tag.textContent = bridgeOn ? 'Includes ' + money(L.bridgeCost) + ' bridging' : '';
      if (!Calc.dealEntered(L.ps)) {                                   // no end value or no price: nothing to show yet
        eye.textContent = 'No deal entered yet'; hero.textContent = '—'; hero.className = 'pin-fig fig faint';
        sideFig.textContent = '—'; sideFig.className = 'pin-side-fig fig faint'; sideCap.textContent = 'Add end value and price';
        barA.style.width = '0%'; barB.style.width = '0%'; capL.textContent = isLet ? 'Lender pays —' : 'Sale price —'; capR.textContent = '';
        return;
      }
      if (isLet) {
        var k = Calc.cashKind(v.cashLeft), out = v.cashLeft <= 0;
        eye.textContent = k === 'in' ? 'Left in after the refinance' : k === 'out' ? 'Pulled out by the refinance' : 'All your money back';
        hero.textContent = cashText(v.cashLeft); hero.className = 'pin-fig fig ' + (k === 'in' ? 'amber' : 'good');
        sideFig.textContent = out ? '∞' : pctText(v.roi); sideFig.className = 'pin-side-fig fig ' + (Calc.cashRoiVerdict(v.roi) || '');
        sideCap.textContent = out ? 'You pull out more than you put in' : 'ROI on cash left in';
        capR.textContent = X.recyclePrice == null ? 'No price gets all your money back' : 'Buy at ' + money(X.recyclePrice) + ' or less';
      } else {
        var fv = flipCls(v.margin);
        eye.textContent = 'Flip profit'; hero.textContent = minusMoney(Math.round(v.profit)); hero.className = 'pin-fig fig ' + (v.profit < 0 ? 'bad' : fv || '');
        sideFig.textContent = pctText(v.margin); sideFig.className = 'pin-side-fig fig ' + (fv || ''); sideCap.textContent = 'of end value · ' + flipPct() + ' target';
        // A flip is sold, not refinanced (11 Oct 2026): the bar is the sale price, the cost in grey and the profit green
        // (or the loss red), and the captions name them. No lender here.
        var sale = num(L.ps.endValue), top = Math.max(sale, tin) || 1;
        barA.className = 'a fcost'; barA.style.width = (Math.min(sale, tin) / top * 100).toFixed(1) + '%';
        barB.className = 'b ' + (sale >= tin ? 'out' : 'cost'); barB.style.width = (Math.abs(sale - tin) / top * 100).toFixed(1) + '%';
        capL.textContent = 'Sale price ' + money(sale); capR.textContent = 'Cost ' + money(tin);
        return;
      }
      barA.className = 'a';
      barA.style.width = (Math.min(loan, tin) / big * 100).toFixed(1) + '%'; barB.style.width = (Math.abs(tin - loan) / big * 100).toFixed(1) + '%';
      barB.className = 'b ' + (tin > loan ? 'in' : 'out');
      capL.textContent = 'Lender pays ' + money(loan);
    });

    // ---- the verdict strip, inside the pinned panel: one row, tap for the targets ----
    var drawVerdict = verdictStrip(pin);
    R.push(function (L, X) { drawVerdict(Calc.dealVerdict(exit, X.v, L.ps)); });

    // ---- 2. the four exits, side by side ----
    var exits = h('div', 'lg-exits');
    EXIT_CARDS.forEach(function (ec) {
      var key = ec[0], on = key === exit, b = h('button', 'exit-tile' + (on ? ' on' : '')), big = h('span', 'big fig');
      b.type = 'button'; b.setAttribute('aria-pressed', on); b.appendChild(h('span', 'nm', ec[1])); b.appendChild(big);
      b.onclick = function () { if (on) return; setLet(key); renderCalculator(); };
      R.push(function (L) {
        var v = L.exits[key].v, vd = key === 'none' ? flipCls(v.margin) : Calc.cashRoiVerdict(v.roi), none = !Calc.dealEntered(L.ps);
        big.textContent = none ? '—' : pctText(key === 'none' ? v.margin : v.roi); big.className = 'big fig ' + (none ? 'faint' : vd || '');
        b.setAttribute('aria-label', ec[1] + ', ' + (key === 'none' ? 'margin ' : 'ROI ') + big.textContent);
      });
      exits.appendChild(b);
    });
    box.appendChild(exits);

    // ---- 8a: Figures | Results ----
    var page = box, VS = viewSwitch(page), figView = VS.fig, resView = VS.res, setView = VS.set; box = figView;

    // ---- 3. the deal: one card per figure ----
    var dh = h('div', 'lg-hrow'), clr = h('button', 'clear-pill'); clr.type = 'button';
    clr.appendChild(h('span', 'x', '×')); clr.appendChild(document.createTextNode('Clear figures'));
    // Empties end value, price, refurb and any other costs (legal and the rest stay), ready for a new deal. Reset brings them back.
    clr.onclick = function () { ['endValue', 'purchasePrice', 'refurb', 'otherUpfront'].forEach(function (id) { deal[id] = 0; }); store(DEAL, deal); store(OPEN_KEY, ''); refreshLedger(); };
    dh.appendChild(h('p', 'lg-h', 'The deal')); dh.appendChild(clr); box.appendChild(dh);
    DEAL_ORDER.forEach(function (id) {
      if (id === 'purchasePrice') {                                   // stamp duty sits in its own card, just above the price
        var tc = h('section', 'lg-card tax-card'), tv = h('b', 'fig'); tc.appendChild(taxBlock(tv)); box.appendChild(tc);
        R.push(function (L, X) { tv.textContent = money(X.own.sdlt); });
      }
      var cfg = DEAL_ROWS[id], f = fieldDef(FLIP_CALC, id), card = h('section', 'lg-card deal-card'), isPrice = id === 'purchasePrice', recP = null, hint = null, snapTo = null;
      var win = valueWindow(cfg, ledgerStart[id], function () { return cur(id); }), lo = win.lo, hi = win.hi;
      var lab = h('label', 'lg-label', f.label); lab.setAttribute('for', 'lg-' + id); card.appendChild(lab);
      var numWrap = h('div', 'lg-num'); numWrap.appendChild(h('span', 'cur', '£'));
      var box1 = numBox({ id: 'lg-' + id, cls: 'big-num fig', label: f.label, get: function () { return cur(id); }, show: function (v) { return v ? v.toLocaleString('en-GB') : ''; },
        set: function (v) { setFig(id, v); }, example: function () { return !isTyped(id); } });
      numWrap.appendChild(box1); card.appendChild(numWrap);
      var o = { label: f.label, get: function () { return cur(id); }, set: function (v) { setFig(id, v); }, min: lo, max: hi, step: cfg.nudge, levels: cfg.levels,
        snaps: function () { return [isPrice ? recP : null, ledgerStart[id]]; }, onLevel: function (lv) { hint = lv; drawSub(); }, onEnd: refreshLedger,
        bubble: function (v) { return money(v); }, onSnap: function (to) { snapTo = to; drawSub(); } };
      var l2 = h('div', 'lg-l2'), sl = scrubber(o), mark = null; l2.appendChild(nudge(-1, o)); l2.appendChild(sl); l2.appendChild(nudge(1, o)); card.appendChild(l2);
      if (isPrice) { mark = h('div', 'rec-mark'); sl.appendChild(mark); }
      var l3 = h('div', 'lg-l3'), sub = h('span', 'lg-sub'), reset = h('button', 'lg-reset'); reset.type = 'button'; l3.appendChild(sub); l3.appendChild(reset); card.appendChild(l3);
      reset.onclick = function () { setFig(id, ledgerStart[id]); };
      // The recycle price as its own full-width button below the slider, so nothing tappable sits in the slider's way.
      var recBtn = null, recTxt = null;
      if (isPrice) {
        recBtn = h('button', 'rec-btn'); recBtn.type = 'button'; recBtn.appendChild(h('i', 'rec-tick'));
        // A let shows the recycle price (all your money back at the refinance); a flip shows the flip price (your flip
        // target margin when you sell). 11 Oct 2026, Ashley: the recycle price on a flip read as a good price for a flip.
        var rs = h('span', 'rec-txt'); rs.appendChild(h('span', 'rec-eye', isLet ? 'Recycle price' : 'Flip price')); recTxt = h('b', 'rec-amt fig'); rs.appendChild(recTxt);
        rs.appendChild(h('span', 'rec-note', isLet ? 'Pay this or less to get every pound back' : 'Pay this or less for a ' + flipPct() + ' margin when you sell'));
        var set = h('span', 'rec-set', 'Use price'); recBtn.appendChild(rs); recBtn.appendChild(set);
        card.appendChild(recBtn);
        recBtn.onclick = function () { if (recP != null) { setFig(id, recP); sl._snap(recP); } };
      }
      var subBase = '';
      var drawSub = function () {
        var snapped = hint == null && snapTo != null;
        sub.classList.toggle('good', snapped);
        sub.textContent = hint != null ? ['Slide your finger down for finer steps', 'Finer: ' + money(cfg.levels[1]) + ' steps', 'Finest: ' + money(cfg.levels[2]) + ' steps'][hint]
          : snapped ? (isPrice && snapTo === recP ? (isLet ? '✓ Snapped to the recycle price' : '✓ Snapped to the flip price') : '✓ Snapped to the starting figure') : subBase;
      };
      box.appendChild(card);
      R.push(function (L, X) {
        var c = cur(id), d = c - ledgerStart[id];
        win.settle(); box1._sync(); sl._sync();
        subBase = id === 'endValue' ? (isLet ? 'Lender pays ' + L.ltv + '% = ' + money(num(X.v.newMortgage)) : 'What you sell it for after the works') : id === 'otherUpfront' ? 'Survey, valuation, broker: anything else up front' : ''; drawSub();
        reset.hidden = d === 0; reset.textContent = signedMoney(d) + ' from ' + money(ledgerStart[id]) + ' ↺';
        if (isPrice) {
          recP = Calc.dealEntered(L.ps) ? (isLet ? X.recyclePrice : X.flipPrice) : null;
          var p = recP == null ? -1 : (recP - lo()) / ((hi() - lo()) || 1), show = p >= 0 && p <= 1;
          mark.hidden = !show; recBtn.hidden = recP == null;
          if (show) mark.style.left = sl._at(recP);
          // Already at the recycle price (to the nearest £1): the pill is hidden (its space kept, so nothing moves) and the
          // card is not a button until the price moves again.
          var atRec = recP != null && Math.round(c) === Math.round(recP);
          set.style.visibility = atRec ? 'hidden' : ''; recBtn.disabled = atRec;
          if (recP != null) { recTxt.textContent = money(recP); recBtn.setAttribute('aria-label', (isLet ? 'Recycle price ' : 'Flip price ') + money(recP) + (atRec ? '. The price is set to it' : '. Use price')); }
        }
      });
    });

    // ---- 4. how you'll pay (design 11a, 7 Oct 2026): one card with the Mortgage | Bridging switch, the Lender pays /
    // Deposit tiles, the bridge figures when bridging is on, and your own money in as its answer ----
    box.appendChild(h('p', 'lg-h', 'How you’ll pay'));
    var fund = h('section', 'lg-card fund11'), swSlot = h('div', 'fund11-sw'), bridgeSlot = h('div', 'fund11-bridge'), ownSlot = h('div', 'fund11-own');
    box.appendChild(fund);
    // Lender pays and Deposit are one figure (design 2b; Ashley, 15 Oct 2026): moving either sets the other, and calc.js
    // works out the deposit as 100% less the lender's share. Both boxes and the slider write ltv and depositPct together.
    var ltvNow = function () { return num(Calc.stateFor(FLIP_CALC, eff(deal)).ltv); };
    var setLink = function (lend) {
      if (lend === '' || lend == null || !isFinite(Number(lend))) return;
      lend = Math.max(0, Math.min(100, Number(Number(lend).toFixed(2))));
      deal.ltv = lend; deal.depositPct = Number((100 - lend).toFixed(2)); store(DEAL, deal); refreshLedger();
    };
    var linkEx = function () { return !isTyped('ltv') && !isTyped('depositPct'); };
    var chips;
    if (fundMode === 'cash') {
      // No funding: you buy with your own cash. A let still needs the share the lender pays at the REFINANCE; a flip has nothing to ask.
      if (isLet) {
        chips = h('div', 'lg-chips one');
        var cchip = h('div', 'lg-chip'), camt = h('div', 'amt'), cw = h('div', 'pct'), clab = h('label', '', 'Lender pays at the refinance'); clab.setAttribute('for', 'lg-ltv');
        var cinp = numBox({ id: 'lg-ltv', decimal: true, label: 'Lender pays percent', get: ltvNow, show: function (v) { return String(v); }, set: function (v) { if (v !== '') setFig('ltv', v); }, example: function () { return !isTyped('ltv'); } });
        cw.appendChild(cinp); cw.appendChild(h('span', '', '%')); cchip.appendChild(clab); cchip.appendChild(cw); cchip.appendChild(camt); chips.appendChild(cchip);
        R.push(function (L) { cinp._sync(); camt.textContent = '= ' + money(num(L.ps.endValue) * L.ltv / 100) + ' refinance'; });
      }
    } else if (isLet) {
      chips = h('div', 'lk2b');
      var lkTop = h('div', 'lk2b-top'), lkAmt = h('div', 'lk2b-amt');
      var side = function (id, label, cls, get, set) {
        var c = h('div', 'lk2b-side ' + cls), lab = h('label', '', label), w = h('div', 'pct'); lab.setAttribute('for', 'lg-' + id);
        var inp = numBox({ id: 'lg-' + id, decimal: true, label: label + ' percent', get: get, show: function (v) { return String(v); }, set: set, example: linkEx });
        w.appendChild(inp); w.appendChild(h('span', '', '%')); c.appendChild(lab); c.appendChild(w); lkTop.appendChild(c); return inp;
      };
      var iL = side('ltv', 'Lender pays', 'acc', ltvNow, setLink);
      var iD = side('depositPct', 'Deposit', 'amb', function () { return Number((100 - ltvNow()).toFixed(2)); }, function (v) { if (v !== '') setLink(100 - Number(v)); });
      var lo = { label: 'Lender pays', get: ltvNow, set: setLink, min: 0, max: function () { return 100; }, step: 1, levels: [1, 1, 1], snaps: function () { return []; }, onEnd: refreshLedger,
        bubble: function (v) { return Math.round(v) + '% · ' + Math.round(100 - v) + '%'; } };
      var lkL2 = h('div', 'lg-l2'), lkSl = scrubber(lo); lkL2.appendChild(nudge(-1, lo, 'sm')); lkL2.appendChild(lkSl); lkL2.appendChild(nudge(1, lo, 'sm'));
      var aL = h('span', 'acc'), aD = h('span', 'amb'); lkAmt.appendChild(aL); lkAmt.appendChild(aD);
      chips.appendChild(lkTop); chips.appendChild(lkL2); chips.appendChild(lkAmt);
      R.push(function (L, X) {
        iL._sync(); iD._sync(); lkSl._sync();
        aL.textContent = '= ' + money(num(L.ps.purchasePrice) * L.ltv / 100) + ' of the price'; aD.textContent = '= ' + money(X.own.deposit) + ' from you';
      });
    } else {
      // A flip is not refinanced, so it has no "Lender pays" tile (11 Oct 2026); its deposit is still linked to the lender's share.
      chips = h('div', 'lg-chips one');
      var chip = h('div', 'lg-chip'), amt = h('div', 'amt'), w = h('div', 'pct'), lab = h('label', '', 'Deposit'); lab.setAttribute('for', 'lg-depositPct');
      var inp = numBox({ id: 'lg-depositPct', decimal: true, label: 'Deposit percent', get: function () { return Number((100 - ltvNow()).toFixed(2)); }, show: function (v) { return String(v); },
        set: function (v) { if (v !== '') setLink(100 - Number(v)); }, example: linkEx });
      w.appendChild(inp); w.appendChild(h('span', '', '%')); chip.appendChild(lab); chip.appendChild(w); chip.appendChild(amt); chips.appendChild(chip);
      R.push(function (L, X) { inp._sync(); amt.textContent = '= ' + money(X.own.deposit) + ' of the price'; });
    }
    // Mortgage payments (11a, second hand-off): interest-only at the shared mortgageRate (the letting figures' own rate, so
    // a change here changes the profit too). Until the refinance: on the price less the deposit (or the bridge instead);
    // after it: on the refinance, the same figure the lets already take off the monthly profit. Shows only, no new maths.
    var mortSlot = h('div', 'fund11-mort'), letOf = function (L) { return brrLet !== 'none' && L.exits[brrLet] ? L.exits[brrLet] : L.exits.btl; };
    var mh = h('div', 'fund11-mh'), mr = h('span', 'fund11-rate'), rLab = h('label', '', 'Interest-only at'); rLab.setAttribute('for', 'lg-mortRate11');
    var rateBox = numBox({ id: 'lg-mortRate11', decimal: true, label: 'Mortgage rate percent', get: function () { return letOf(Calc.ledger(eff(deal), fundMode)).state.mortgageRate; }, show: function (v) { return String(v); },
      set: function (v) { setFig('mortgageRate', v); }, example: function () { return !isTyped('mortgageRate'); } });
    mr.appendChild(rLab); mr.appendChild(rateBox); mr.appendChild(h('span', '', '%'));
    mh.appendChild(h('span', 'fund11-l', 'Mortgage payments')); mh.appendChild(mr); mortSlot.appendChild(mh);
    var mTiles = h('div', 'fund11-mt'), mTile = function (lab, cls) { var t = h('div', 'fund11-mtile'), v = h('b', 'fig' + (cls ? ' ' + cls : '')), s = h('small'); t.appendChild(h('span', '', lab)); t.appendChild(v); t.appendChild(s); mTiles.appendChild(t); return { v: v, s: s }; };
    var mNow = mTile(isLet ? 'Until the refinance' : 'While you own it'), mAfter = mTile('After the refinance', 'amber'), mYear = h('p', 'fund11-my');
    if (!isLet) { mAfter.v.parentNode.hidden = true; mYear.hidden = true; mTiles.classList.add('one'); }   // a flip is sold, not refinanced
    mortSlot.appendChild(mTiles); mortSlot.appendChild(mYear);
    var ioMonth = function (m, r) { return m * r / 1200; };            // calc.js interestOnly, worked the same way (no calc.js change)
    var perMonth = function (el, x) { el.textContent = money(x); el.appendChild(h('span', 'mo', ' /mo')); };
    R.push(function (L, X) {
      var E = letOf(L), rate = num(E.state.mortgageRate), loan0 = X.own.mortgage, refi = num(E.v.newMortgage);
      rateBox._sync();
      if (fundMode === 'cash') { mNow.v.textContent = 'No loan'; mNow.s.textContent = 'You buy with your own cash until the refinance'; }
      else if (bridgeOn) { mNow.v.textContent = 'Bridge instead'; mNow.s.textContent = 'Bridge interest is in its cost above'; }
      else { perMonth(mNow.v, ioMonth(loan0, rate)); mNow.s.textContent = 'On ' + money(loan0) + ' borrowed at purchase'; }
      perMonth(mAfter.v, ioMonth(refi, rate)); mAfter.s.textContent = 'On ' + money(refi) + ' after the refinance';
      mYear.textContent = money(ioMonth(refi, rate) * 12) + ' a year after the refinance. Already taken off your monthly profit.';
    });
    fund.appendChild(swSlot); if (chips && !bridgeOn) fund.appendChild(chips); fund.appendChild(bridgeSlot); if (!(fundMode === 'cash' && !isLet)) fund.appendChild(mortSlot); fund.appendChild(ownSlot);
    // Your own money in: the total, a stacked bar (one colour per kind of cost, zero costs left out), a Breakdown that
    // lists the same rows (open or shut kept for the session) and the caption.
    // 11 Oct 2026 (Ashley: "exactly what I would pay from my money and what I would have to borrow"): your own money and
    // the loan side by side, a two-part bar, and a Breakdown that adds up: everything you pay, less the loan, is yours.
    var oh = h('div', 'fund11-oh'), ol = h('div'), oTot = h('b', 'fund11-total fig'), oBtn = h('button', 'fund11-btn'), oBar = h('div', 'fund11-bar'), oRows = h('div', 'fund11-rows'), oCap = h('div', 'fund11-cap');
    var lnBox = h('div', 'fund11-loan'), lnLab = h('span', 'fund11-l'), lnVal = h('b', 'fund11-loanv fig'); lnBox.appendChild(lnLab); lnBox.appendChild(lnVal);
    oBtn.type = 'button'; ol.appendChild(h('span', 'fund11-l', 'Your own money in')); ol.appendChild(oTot); oh.appendChild(ol); oh.appendChild(lnBox);
    var oFoot = h('div', 'fund11-foot'); oFoot.appendChild(oCap); oFoot.appendChild(oBtn);
    ownSlot.appendChild(oh); ownSlot.appendChild(oBar); ownSlot.appendChild(oFoot); ownSlot.appendChild(oRows);
    var drawOpen = function () { oRows.hidden = !fundOpen; oBtn.textContent = fundOpen ? 'Hide' : 'Breakdown'; oBtn.setAttribute('aria-expanded', fundOpen); };
    oBtn.onclick = function () { fundOpen = !fundOpen; try { sessionStorage.setItem(FUND_KEY, fundOpen ? '1' : ''); } catch (e) {} drawOpen(); };
    drawOpen();
    R.push(function (L) {
      var F = Calc.funding(L, exit), share = F.own + F.loan.amount || 1;
      oTot.textContent = money(F.own); lnLab.textContent = F.loan.kind === 'bridge' ? 'Bridging loan' : 'Mortgage'; lnVal.textContent = money(F.loan.amount); lnBox.style.display = F.loan.kind === 'cash' ? 'none' : '';
      oBar.innerHTML = '';
      if (L.bridge) {                                                  // design 1b: what your own money pays for, part by part
        var own = L.exits[exit].own, parts = Calc.ownParts(own);
        parts.forEach(function (pt) { var seg = h('i', 'fund11-seg sg-' + pt.key); seg.style.width = (pt.share * 100).toFixed(2) + '%'; seg.title = (pt.key === 'deposit' ? 'Price less the net loan' : pt.label) + ' ' + money(pt.value); oBar.appendChild(seg); });
        oBar.setAttribute('aria-label', 'Your own money ' + money(F.own) + ': ' + parts.map(function (pt) { return (pt.key === 'deposit' ? 'price less the net loan' : pt.label.toLowerCase()) + ' ' + money(pt.value); }).join(', '));
        oCap.textContent = 'The rolled-up interest (' + money(L.bridge.interest) + ') is repaid from the ' + (isLet ? 'refinance.' : 'sale.');
      } else {
        [['own', F.own, 'Your own money'], ['loan', F.loan.amount, F.loan.label]].forEach(function (pt) {
          if (!(pt[1] > 0)) return;
          var seg = h('i', 'fund11-seg k-' + pt[0]); seg.style.width = (pt[1] / share * 100).toFixed(2) + '%'; seg.title = pt[2] + ' ' + money(pt[1]); oBar.appendChild(seg);
        });
        oBar.setAttribute('aria-label', 'Your own money ' + money(F.own) + ', ' + F.loan.label.toLowerCase() + ' ' + money(F.loan.amount));
        oCap.textContent = 'Total to pay ' + money(F.total) + (F.loan.amount > 0 ? ': ' + money(F.own) + ' from you, ' + money(F.loan.amount) + ' from the mortgage.' : ', all from you.');
      }
      oBar.setAttribute('role', 'img');
      fundingRows(oRows, F, L);
    });

    // ---- 5. how the chosen exit does ----
    resView.appendChild(h('p', 'lg-h', 'How ' + exitName + ' does'));
    var tiles = h('div', 'lg-tiles'); resView.appendChild(tiles);
    if (isLet) {
      var T = { income: tile('Monthly income'), expenses: tile('Monthly expenses'), monthly: tile('Monthly profit (target ' + money(Calc.MONTHLY_PROFIT_TARGET) + ')'), annual: tile('Annual profit (target ' + money(Calc.MONTHLY_PROFIT_TARGET * 12) + ')'),
        back: tile('Months to get money back (green\u00a0≤\u00a0' + Calc.targets().payback + ', amber\u00a0≤\u00a0' + Calc.PAYBACK_OK + ')'), roi: tile('ROI on cash left in (target ' + roiPct() + ')'), pay: tile('Most you can pay and get it back in 2 years') };
      ['income', 'expenses', 'monthly', 'annual', 'back', 'roi', 'pay'].forEach(function (k) { tiles.appendChild(T[k].el); });
      R.push(function (L) {
        if (!Calc.dealEntered(L.ps)) { blankTiles(T); return; }
        var v = L.exits[exit].v, mv = Calc.monthlyProfitVerdict(v.monthly), bv = Calc.paybackVerdict(v.breakeven, v.cashLeft);
        T.income.val.textContent = money2(v.monthly + v.expenses); T.expenses.val.textContent = '−' + money2(v.expenses);
        T.monthly.val.textContent = money2(v.monthly) + tickOf(mv); T.monthly.val.className = 'fig ' + (mv || '');
        T.annual.val.textContent = money(v.annual) + tickOf(mv); T.annual.val.className = 'fig ' + (mv || '');
        T.back.val.textContent = v.cashLeft <= 0 ? 'All back already' : typeof v.breakeven === 'number' && isFinite(v.breakeven) ? fmt('months', v.breakeven) : 'Never at this rent'; T.back.val.className = 'fig ' + bv;
        var rv = Calc.cashRoiVerdict(v.roi); T.roi.val.textContent = pctText(v.roi) + tickOf(rv); T.roi.val.className = 'fig ' + (rv || '');
        T.pay.val.textContent = v.paybackPrice == null ? '—' : money(v.paybackPrice);
      });
    } else {
      var F = { tin: tile('Total in'), sell: tile('Sell for'), ret: tile('Return on money in') };
      ['tin', 'sell', 'ret'].forEach(function (k) { tiles.appendChild(F[k].el); });
      R.push(function (L) { if (!Calc.dealEntered(L.ps)) { blankTiles(F); return; } var v = L.exits.none.v; F.tin.val.textContent = money(v.totalIn); F.sell.val.textContent = money(num(L.ps.endValue)); F.ret.val.textContent = pctText(v.flipRoi); });
    }

    // ---- 6. more detail: only the letting figures now (design 11a) ----
    if (isLet) box.appendChild(h('p', 'lg-h', 'More detail'));
    if (isLet) {
      var lf = fold('let', exitName + ' figures'), EC = Calc.find(Calc.BRR_LETTING[exit]), shown = [];
      var val = function (id) { return Calc.ledger(eff(deal), fundMode).exits[exit].state[id]; };
      Calc.simplePlan('brr', exit).rental.forEach(function (id) {
        var f = fieldDef(EC, id); if (!f) return;
        shown.push(f);
        var rr = RENT_RANGE[id] || [0, 1000, 1], sp = rr[2], rtop = stretchTop(rr[1], val(id), Math.max(sp, rr[1] / 10), function () { return num(val(id)); }), hi = rtop.hi;
        var lv = [sp, sp / 5, sp / 25].map(function (q) { return sp < 1 ? Math.max(q, 0.01) : Math.max(q, 1); });
        var o = { label: f.label, get: function () { return num(val(id)); }, set: function (v) { setFig(id, v); }, min: rr[0], max: hi, step: sp, levels: lv, snaps: function () { return [f.def]; }, onEnd: refreshLedger,
          bubble: function (v) { return (f.unit === '£' ? '£' : '') + v + (f.unit === '%' ? '%' : ''); } };
        var row = h('div', 'rent-row'), l1 = h('div', 'rent-l1'), lab = h('label', '', f.label); lab.setAttribute('for', 'lg-' + id);
        if (/per month|per night|per room/.test(f.note || '')) lab.appendChild(h('span', 'unit', ' · ' + f.note.replace('per room, per month', 'per room/month')));
        var w = h('div', 'rent-in'), inp = numBox({ id: 'lg-' + id, decimal: true, label: f.label, get: function () { return val(id); }, show: function (v) { return String(v); }, set: function (v) { setFig(id, v); }, example: function () { return !isTyped(id); } });
        if (f.unit === '£') w.appendChild(h('span', '', '£')); w.appendChild(inp); if (f.unit === '%') w.appendChild(h('span', '', '%'));
        l1.appendChild(lab); l1.appendChild(w); row.appendChild(l1);
        var l2 = h('div', 'lg-l2'), sl = scrubber(o); l2.appendChild(nudge(-1, o, 'sm')); l2.appendChild(sl); l2.appendChild(nudge(1, o, 'sm')); row.appendChild(l2);
        lf.body.appendChild(row);
        R.push(function () { rtop.grow(); inp._sync(); sl._sync(); });
      });
      R.push(function (L) {
        var st = L.exits[exit].state;
        lf.sum.textContent = shown.slice(0, 2).map(function (f) { var v = st[f.id]; return f.label + ' ' + (f.unit === '£' ? money2(num(v)).replace(/\.00$/, '') : v + (f.unit === '%' ? '%' : '')); }).join(' · ');
      });
    }
    var oc = h('section', 'lg-card own-card'), ocHead = h('div', 'own-card-head'), ocSum = h('small'), ocRows = h('div'), ocCap = h('div', 'own-cap');
    ocHead.appendChild(h('b', '', 'Your own money in')); ocHead.appendChild(ocSum); oc.appendChild(ocHead); oc.appendChild(ocRows); oc.appendChild(ocCap); resView.appendChild(oc);
    ownMoney(R, ocRows, ocSum, ocCap, exit);
    var back = h('button', 'lg-back', '← Change the figures'); back.type = 'button'; back.onclick = function () { setView('figures', true); }; resView.appendChild(back);
    var pf = { body: bridgeSlot };                                    // the bridge figures sit in the How you'll pay card
    var seg = h('div', 'segmented lg-seg');
    [['cash', 'No funding'], ['mortgage', 'Mortgage'], ['bridge', 'Bridging']].forEach(function (m) {
      var b = h('button', '', m[1]); b.type = 'button'; b.setAttribute('aria-pressed', fundMode === m[0]);
      b.onclick = function () { if (fundMode === m[0]) return; setFund(m[0]); renderCalculator(); };
      seg.appendChild(b);
    });
    swSlot.appendChild(seg);
    if (bridgeOn) {
      // ---- the bridge (design 1b, 14 Oct 2026): five figures, each typed or slid; the gross loan is worked out ----
      var bfig = function (id) { return Calc.bridgeFigures(eff(deal))[id]; };
      Calc.BRIDGE_FIGS.forEach(function (f) {
        var id = f[0], cfg = BRIDGE_ROWS[id], pound = f[2] === '£', months = f[2] === 'mo', hint = null, snapTo = null;
        var win = cfg.window ? valueWindow(cfg, ledgerStart[id], function () { return bfig(id); }) : null;
        var o = { label: f[1], get: function () { return bfig(id); }, set: function (v) { setFig(id, v); },
          min: win ? win.lo : cfg.range[0], max: win ? win.hi : function () { return Math.max(cfg.range[1], bfig(id)); }, step: cfg.levels[0], levels: cfg.levels,
          snaps: function () { return [ledgerStart[id]]; }, onLevel: function (lv) { hint = lv; drawSub(); }, onEnd: refreshLedger,
          bubble: function (v) { return pound ? money(v) : months ? Math.round(v) + (Math.round(v) === 1 ? ' month' : ' months') : String(Number(Number(v).toFixed(2))) + '%'; }, onSnap: function (to) { snapTo = to; drawSub(); } };
        var row = h('div', 'rent-row b1-row'), l1 = h('div', 'rent-l1'), lab = h('label', '', f[1]); lab.setAttribute('for', 'lg-' + id);
        var w = h('div', 'rent-in'), inp = numBox({ id: 'lg-' + id, decimal: !pound && !months, label: f[1], get: function () { return bfig(id); },
          show: function (v) { return pound ? (v ? Number(v).toLocaleString('en-GB') : '') : String(v); }, set: function (v) { setFig(id, v); }, example: function () { return !isTyped(id); } });
        if (pound) w.appendChild(h('span', '', '£')); w.appendChild(inp); if (!pound) w.appendChild(h('span', '', months ? ' mo' : '%'));
        l1.appendChild(lab); l1.appendChild(w); row.appendChild(l1);
        var l2 = h('div', 'lg-l2'), sl = scrubber(o); l2.appendChild(nudge(-1, o, 'sm')); l2.appendChild(sl); l2.appendChild(nudge(1, o, 'sm')); row.appendChild(l2);
        var sub = h('div', 'b1-sub'); row.appendChild(sub); pf.body.appendChild(row);
        var subBase = '', drawSub = function () {
          var snapped = hint == null && snapTo != null; sub.classList.toggle('good', snapped);
          sub.textContent = hint != null ? ['Slide your finger down for finer steps', 'Finer: ' + o.bubble(cfg.levels[1]) + ' steps', 'Finest: ' + o.bubble(cfg.levels[2]) + ' steps'][hint]
            : snapped ? '✓ Snapped to the starting figure' : subBase;
        };
        R.push(function (L) {
          var b = L.bridge, P0 = num(L.ps.purchasePrice);
          if (win) win.settle(); inp._sync(); sl._sync();
          subBase = id === 'bridgeNet' ? (isTyped('bridgeNet') ? 'The cash sent at completion.' + (P0 > 0 ? ' Covers ' + Math.round(b.net / P0 * 100) + '% of the price' : '') : 'The cash sent at completion: ' + Calc.BRIDGE_NET_PCT + '% of the price until you change it')
            : id === 'bridgeRatePct' ? 'Per month, compounding. ' + money(b.interestMo) + ' in the first month, all rolled up and repaid at the end'
            : id === 'bridgeArrangePct' ? 'Paid upfront: ' + money(b.arrangement) + ' (a share of the net loan)'
            : id === 'bridgeExitPct' ? 'Paid when you repay: ' + money(b.exit) + ' (a share of the net loan)'
            : id === 'bridgeMonths' ? 'How long you’ll have the bridge. Interest is charged for each month' : 'Paid upfront';
          drawSub();
        });
      });
      // the gross loan: worked out, never typed
      var gt = h('div', 'b1-gross'), gl = h('div'), gSub = h('small'), gr = h('div', 'b1-gross-r'), gVal = h('b', 'fig');
      gl.appendChild(h('span', 'b1-t', 'Gross loan')); gl.appendChild(gSub); gr.appendChild(gVal); gr.appendChild(h('span', 'b1-wo', 'Worked out'));
      gt.appendChild(gl); gt.appendChild(gr); pf.body.appendChild(gt);
      // the answer: what the bridge costs, what the lender sends, the interest a month, what you repay
      var ans = h('div', 'b1-ans'), at = h('div', 'b1-ans-top'), al = h('div'), aCost = h('b', 'b1-cost fig'), aPct = h('span', 'b1-pct');
      al.appendChild(h('span', 'b1-l', 'Cost of the bridge')); al.appendChild(aCost); at.appendChild(al); at.appendChild(aPct); ans.appendChild(at);
      var a3 = h('div', 'b1-three'), col = function (lab) { var c = h('div'), v = h('b', 'fig'); c.appendChild(h('span', '', lab)); c.appendChild(v); a3.appendChild(c); return v; };
      var aSend = col('Lender sends'), aMo = col('Interest a month'), aRepay = col('You repay'); ans.appendChild(a3); pf.body.appendChild(ans);
      var msgs = h('div', 'b1-msgs'); pf.body.appendChild(msgs);
      // How it adds up: one fold, opened like the letting figures (only one open at a time)
      var bw = fold('bridgeWork', 'How it adds up'); bw.card.classList.add('b1-fold'); pf.body.appendChild(bw.card);
      R.push(function (L) {
        var b = L.bridge, P0 = num(L.ps.purchasePrice), mo = b.months + (b.months === 1 ? ' month' : ' months');
        gVal.textContent = money(b.gross); gSub.textContent = money(b.net) + ' + ' + mo + ' of interest (' + money(b.interest) + ')';
        aCost.textContent = money(b.cost); aPct.textContent = b.costPct == null ? 'Enter the net loan' : pctText(b.costPct) + ' of the net loan, over ' + mo;
        aSend.textContent = money(b.net); aMo.textContent = money(b.interestMo); aRepay.textContent = money(b.repay);
        msgs.innerHTML = '';
        if (!(b.net > 0)) msgs.appendChild(h('p', 'b1-msg', 'Enter the net loan: the cash the lender sends at completion.'));
        if (b.rate > 3) msgs.appendChild(h('p', 'b1-msg', 'Above 3% a month is very high for a bridge: check it is per month, not per year.'));
        bw.sum.textContent = 'Interest ' + money(b.interest) + ' · fees ' + money(b.fees);
        bw.body.innerHTML = '';
        [['Net loan', money(b.net)], ['Interest (' + b.rate + '% a month, compounding, × ' + mo + ' on ' + money(b.net) + ')', money(b.interest)],
          ['Gross loan (net + interest)', money(b.gross), 'solid strong'], ['Exit fee (paid when you repay)', money(b.exit)], ['You repay at the end', money(b.repay), 'solid strong'],
          ['Arrangement fee', money(b.arrangement)], ['Legal fees', money(b.legal)], ['Valuation fee', money(b.valuation)], ['Broker fee', money(b.broker)],
          ['Total cost of the bridge (interest + fees)', money(b.cost), 'solid strong'], ['Price less the net loan (your deposit)', money(Math.max(0, P0 - b.net))]].forEach(function (r) {
          var st = statRow(r[0], ''); if (r[2]) st.row.className += ' ' + r[2]; st.val.textContent = r[1]; bw.body.appendChild(st.row);
        });
      });
    }
    folds.forEach(function (f) { if (!f.card.parentNode) box.appendChild(f.card); });   // the bridge's fold sits in its card
    var hb = h('p', 'lg-foot', 'Buying a home to live in? '), hbl = h('button', 'lg-link', 'What you’d pay →'); hbl.type = 'button'; hbl.onclick = function () { location.hash = '#home'; }; hb.appendChild(hbl); page.appendChild(hb);
    page.appendChild(otherCalcs());
    var ul = h('button', 'text-link', 'Set my usual figures →'); ul.type = 'button'; ul.onclick = function () { location.hash = '#usual'; }; page.appendChild(ul);
    page.appendChild(legalFooter());
    setView(ledgerView, false);

    // ---- no fixed action bar on this screen: Save sits in the panel; only the tab bar stays fixed ----
    var sbar = $('sticky-bar'); sbar.innerHTML = ''; sbar.hidden = true;
    refreshLedger();
  }

  // ---- Rent to rent (design 7b with the 8b Figures | Results switch, 7 Oct 2026) ----------------------------------------
  // The same look as the Calculator: a pinned answer (monthly profit after the rent you pay, ROI on money in, money in
  // and out a month, the 3-target verdict), the two kinds side by side (R2R HMO, R2R SA), then Figures (the money in and
  // the rent you pay as cards, income and running costs folded) or Results (the stat grid and the monthly breakdown).
  // Every figure is the R2R HMO / R2R SA calculator's own (no new maths); fields are its yellow cells, shared by id.
  var R2R_MODES = { r2rhmo: { name: 'R2R HMO', sub: 'By the room', money: ['upfront', 'refurb', 'furnishing', 'otherUpfront'], inc: ['roomRate', 'rooms'], run: ['rentPaid', 'mgmtPct', 'maintOnRentPct', 'council', 'utilities'], incTitle: 'Income' },
    r2rsa: { name: 'R2R SA', sub: 'Nightly stays', money: ['upfront', 'refurb', 'furnishing', 'otherUpfront'], inc: ['nightlyRate', 'units', 'occupancyPct'], run: ['rentPaid', 'commPct', 'maintOnRentPct', 'council', 'utilities', 'channel'], incTitle: 'Income' } };
  // The R2R figures (design 10a): label, range [low, high, step] and the sub line. SA uses its own "units" (passed to the
  // calculator as rooms) so the HMO's four rooms never carry over.
  var R2R_ROWS = {
    upfront: { label: 'Deposit and up-front rent', r: [0, 10000, 50], u: '£', sub: 'Paid to the landlord or agent at the start' },
    refurb: { label: 'Refurb', r: [0, 30000, 250], u: '£' }, furnishing: { label: 'Furnishing', sa: 'Staging and furnishing', r: [0, 20000, 250], u: '£' },
    otherUpfront: { label: 'Any other costs', r: [0, 10000, 50], u: '£', sub: 'Licences, agreements, setup' },
    roomRate: { label: 'Room rate', r: [200, 1500, 5], u: '£', sub: 'Per room, a month' }, rooms: { label: 'Rooms', r: [1, 12, 1], u: '' },
    nightlyRate: { label: 'Nightly rate', r: [30, 500, 1], u: '£' }, units: { label: 'Number of units', r: [1, 10, 1], u: '' }, occupancyPct: { label: 'Occupancy', r: [0, 100, 1], u: '%' },
    rentPaid: { label: 'Rent you pay the landlord', r: [0, 5000, 25], u: '£', sub: 'Paid every month' }, mgmtPct: { label: 'Management', r: [0, 30, 0.5], u: '%', sub: 'Of income' },
    commPct: { label: 'Booking commission', r: [0, 30, 0.5], u: '%', sub: 'Of income' }, maintOnRentPct: { label: 'Maintenance', r: [0, 20, 0.5], u: '%', sub: 'Of the rent you pay' },
    council: { label: 'Council tax', r: [0, 500, 1], u: '£', sub: 'A month' }, utilities: { label: 'Utilities', r: [0, 1000, 5], u: '£', sub: 'A month' }, channel: { label: 'Channel manager', r: [0, 200, 1], u: '£', sub: 'A month' } };
  var r2rStart = null;                 // the figures when the screen opened: Reset and the "from" deltas
  function r2rEff(key) { var d = Object.assign({}, eff(deal)); if (key === 'r2rsa') d.rooms = d.units === undefined || d.units === '' ? 1 : d.units; return d; }
  function r2rRun(key) { var c = Calc.find(key), st = Calc.stateFor(c, r2rEff(key)); return { state: st, v: c.compute(st).v }; }
  function refreshR2R() { var k = nodes.r2rKey, cur = r2rRun(k), both = { r2rhmo: r2rRun('r2rhmo'), r2rsa: r2rRun('r2rsa') }; nodes.r2r.forEach(function (f) { f(cur.v, cur.state, both); }); }
  function renderR2R(box, key) {
    var R = []; nodes.r2r = R; nodes.r2rKey = key; folds = []; r2rKind = key;
    var M = R2R_MODES[key], C = Calc.find(key), sa = key === 'r2rsa', all = M.money.concat(M.inc, M.run);
    var cur = function (id) { return id === 'units' ? num(r2rEff(key).rooms) : num(Calc.stateFor(C, r2rEff(key))[id]); };
    if (!r2rStart || r2rStart._key !== key) {
      r2rStart = { _key: key, _typed: {} };
      all.forEach(function (id) { r2rStart[id] = cur(id); r2rStart._typed[id] = Object.prototype.hasOwnProperty.call(deal, id) ? deal[id] : undefined; });
    }
    // Back to the start exactly: a figure that was not typed then is untyped again, so Reset never pushes one kind's
    // example figures (4 rooms) into the other kind or the Calculator (figures are shared by id).
    var restore = function (id) { var t = r2rStart._typed[id]; if (t === undefined) delete deal[id]; else deal[id] = t; };
    var FOLDS = ['r2rMoney', 'r2rIncome', 'r2rCosts']; if (FOLDS.indexOf(openFold) < 0) openFold = null;     // start shut, one open at a time

    // ---- the pinned answer: the same layout as Buy ----
    var pin = h('div', 'pin'), head = h('div', 'pin-head'), right = h('span', 'pin-right'), resetAll = h('button', 'pin-reset', 'Reset'), savePin = h('button', 'pin-save', 'Save');
    resetAll.type = 'button'; savePin.type = 'button'; savePin.onclick = saveDeal;
    head.appendChild(h('span', 'pin-title', 'Calculator')); head.appendChild(modeSwitch('r2r')); head.appendChild(savePin); pin.appendChild(head);
    resetAll.onclick = function () { all.forEach(restore); store(DEAL, deal); refreshLedger(); };
    R.push(function () { resetAll.hidden = !all.some(function (id) { return cur(id) !== r2rStart[id]; }); });
    right.appendChild(resetAll); right.appendChild(h('span', 'pin-exit', M.name));
    var eyeRow = h('div', 'pin-eyerow'); eyeRow.appendChild(h('div', 'pin-eye', 'Monthly profit')); eyeRow.appendChild(right); pin.appendChild(eyeRow);
    var heroRow = h('div', 'pin-row'), hero = h('div', 'pin-fig fig'), side = h('div', 'pin-side'), sideFig = h('div', 'pin-side-fig fig'), sideCap = h('div', 'pin-side-cap', 'ROI on your money in');
    side.appendChild(sideFig); side.appendChild(sideCap); heroRow.appendChild(hero); heroRow.appendChild(side); pin.appendChild(heroRow);
    var tiles = h('div', 'pin-tiles'), mkTile = function (label, cap) { var t = h('div', 'pin-tile'), v = h('b', 'fig'); t.appendChild(h('span', 'pt-l', label)); t.appendChild(v); t.appendChild(h('span', 'pt-c', cap)); tiles.appendChild(t); return v; };
    var tinV = mkTile('Your own money in', 'All up-front costs'), annV = mkTile('Profit a year', 'Monthly profit × 12');
    pin.appendChild(tiles);
    var drawVerdict = verdictStrip(pin);
    box.appendChild(pin);
    R.push(function (v) {
      var mv = Calc.monthlyProfitVerdict(v.monthly), none = num(v.totalIn) <= 0, rv = none ? 'good' : Calc.cashRoiVerdict(v.roi), neg = num(v.monthly) < 0;
      hero.textContent = minusMoney(Math.round(num(v.monthly))); hero.className = 'pin-fig fig ' + (neg ? 'bad' : mv === 'good' ? 'good' : 'amber');
      sideFig.textContent = none ? '∞' : pctText(v.roi); sideFig.className = 'pin-side-fig fig ' + (rv || '');
      tinV.textContent = money(num(v.totalIn)); annV.textContent = minusMoney(Math.round(num(v.annual))); annV.className = 'fig ' + (num(v.annual) < 0 ? 'bad' : '');
      drawVerdict(Calc.r2rVerdict(v));
    });

    // ---- the two kinds, side by side ----
    var modes = h('div', 'r2r-modes');
    preferredCalcs(Object.keys(R2R_MODES)).forEach(function (k) {
      var on = k === key, b = h('button', 'exit-tile r2r-tile' + (on ? ' on' : '')), big = h('span', 'big fig'); b.type = 'button'; b.setAttribute('aria-pressed', on);
      b.appendChild(h('span', 'nm', R2R_MODES[k].name)); b.appendChild(h('span', 'r2r-sub', R2R_MODES[k].sub)); b.appendChild(big);
      b.onclick = function () { if (!on) location.hash = '#c/' + k; };
      R.push(function (v, st, both) { var w = both[k].v, wm = Calc.monthlyProfitVerdict(w.monthly); big.textContent = minusMoney(Math.round(num(w.monthly))) + '/mo'; big.className = 'big fig ' + (num(w.monthly) < 0 ? 'bad' : wm === 'good' ? 'good' : 'amber'); b.setAttribute('aria-label', R2R_MODES[k].name + ', ' + big.textContent + ' profit'); });
      modes.appendChild(b);
    });
    box.appendChild(modes);

    // ---- the figures: three folds, each with its rows, a total on the right and a caption ----
    var fig = h('div', 'r2r-figs'); box.appendChild(fig);
    var figRow = function (fd, id) {
      var d = R2R_ROWS[id], label = sa && d.sa ? d.sa : d.label, rr = d.r, sp = rr[2], top = stretchTop(rr[1], r2rStart[id], Math.max(sp, rr[1] / 10), function () { return cur(id); });
      var lv = [sp, sp / 5, sp / 25].map(function (q) { return sp < 1 ? Math.max(q, 0.01) : Math.max(q, 1); }), pound = d.u === '£', pct = d.u === '%';
      var o = { label: label, get: function () { return cur(id); }, set: function (v) { setFig(id, v); }, min: rr[0], max: top.hi, step: sp, levels: lv, snaps: function () { return [r2rStart[id]]; }, onEnd: refreshLedger,
        bubble: function (v) { return (pound ? '£' : '') + Number(Number(v).toFixed(2)).toLocaleString('en-GB') + (pct ? '%' : ''); } };
      var row = h('div', 'rent-row'), l1 = h('div', 'rent-l1'), lab = h('label', '', label); lab.setAttribute('for', 'lg-' + id);
      var w = h('div', 'rent-in'), inp = numBox({ id: 'lg-' + id, decimal: sp < 1, label: label, get: function () { return cur(id); }, show: function (v) { return pound && v ? v.toLocaleString('en-GB') : String(v); }, set: function (v) { setFig(id, v); }, example: function () { return !isTyped(id); } });
      if (pound) w.appendChild(h('span', '', '£')); w.appendChild(inp); if (pct) w.appendChild(h('span', '', '%'));
      l1.appendChild(lab); l1.appendChild(w); row.appendChild(l1);
      var l2 = h('div', 'lg-l2'), sl = scrubber(o); l2.appendChild(nudge(-1, o, 'sm')); l2.appendChild(sl); l2.appendChild(nudge(1, o, 'sm')); row.appendChild(l2);
      if (d.sub) row.appendChild(h('div', 'b1-sub', d.sub));
      fd.body.appendChild(row);
      R.push(function () { top.grow(); inp._sync(); sl._sync(); });
      return { id: id, label: label, pound: pound };
    };
    var addFold = function (fk, title, ids, summary, total, caption) {
      var fd = fold(fk, title), shown = ids.map(function (id) { return figRow(fd, id); });
      var cap = h('p', 'note r2r-cap'); fd.body.appendChild(cap);
      R.push(function (v, st) {
        fd.sum.textContent = shown.slice(0, 3).map(function (s) { var x = cur(s.id); return s.label + ' ' + (s.pound ? money(x) : s.id === 'rooms' || s.id === 'units' ? x : x + '%'); }).join(' · ');
        total(fd.tot, v, st); cap.textContent = caption(v, st);
      });
      fig.appendChild(fd.card);
    };
    addFold('r2rMoney', 'Money in', M.money, null, function (t, v) { t.textContent = money(num(v.totalIn)); t.className = 'fold-tot'; },
      function () { return 'There’s no purchase, stamp duty or mortgage on rent to rent.'; });
    addFold('r2rIncome', 'Income', M.inc, null, function (t, v) { t.textContent = money(num(v.income)) + '/mo'; t.className = 'fold-tot good'; },
      function (v, st) { return sa ? money(num(st.nightlyRate)) + ' a night × ' + num(st.rooms) + ' × 365 × ' + num(st.occupancyPct) + '% ÷ 12' : num(st.rooms) + ' rooms × ' + money(num(st.roomRate)); });
    addFold('r2rCosts', 'Costs a month', M.run, null, function (t, v) { t.textContent = '−' + money(num(v.expenses)) + '/mo'; t.className = 'fold-tot amber'; },
      function (v) { return 'Monthly profit ' + minusMoney(Math.round(num(v.monthly))) + ' = income less costs.'; });
    folds.forEach(function (f) { drawFold(f); });

    var ul = h('button', 'text-link', 'Set my usual figures →'); ul.type = 'button'; ul.onclick = function () { location.hash = '#usual'; }; box.appendChild(ul);
    box.appendChild(legalFooter('Check your landlord’s consent and the contract before you sign.'));
    var sbar = $('sticky-bar'); sbar.innerHTML = ''; sbar.hidden = true;
    refreshLedger();
  }

  // The calculators with screens of their own (Max price and the mortgaged lets), one tap from the foot of the main screen.
  function otherCalcs() {
    var wrap = h('div', 'other-calcs'); wrap.appendChild(h('p', 'lg-h', 'Other calculators'));
    var row = h('div', 'oc-row');
    ['recycle', 'btl', 'hmo', 'sabtl'].forEach(function (k) { var b = h('button', '', stratByKey(k).name); b.type = 'button'; b.onclick = function () { location.hash = '#c/' + k; }; row.appendChild(b); });
    wrap.appendChild(row); return wrap;
  }
  function renderCalculator() {
    var box = $('v-home'); box.innerHTML = ''; nodes = { calcs: [], banners: [], res: null, mp: null, plan: null, ledger: null };
    var st = stratByKey(calcKey) || stratByKey('brr'); calcKey = st.key;
    var plan = st.key === 'brr' ? Calc.simplePlan('brr', brrLet) : null;
    current = Calc.find(plan ? plan.calcId : st.calc); nodes.plan = plan;
    document.body.classList.add('ledger');
    if (plan) { renderLedger(box); return; }
    if (R2R_MODES[st.key]) { renderR2R(box, st.key); return; }
    nodes.figs = [];
    var recycle = st.key === 'recycle';

    // ---- the pinned answer (restyle 4e): title + Save, the strategy picker, the answer ----
    var pin = h('div', 'pin'), head = h('div', 'pin-head'), savePin = h('button', 'pin-save', 'Save');
    savePin.type = 'button'; savePin.onclick = saveDeal;
    head.appendChild(h('span', 'pin-title', 'Calculator')); head.appendChild(savePin); pin.appendChild(head);
    pin.appendChild(segPicker(preferredCalcs().map(stratByKey).map(function (x) { return [x.key, x.name]; }), st.key, function (k) { location.hash = '#c/' + k; }, { label: 'Strategy', cls: 'pin-seg' }));
    var res = null;
    if (recycle) {
      var top = h('div', 'pin-chiprow'), chip = h('span', 'verdict-chip', ''), ltv = h('span', 'faint', '');
      top.appendChild(chip); top.appendChild(ltv); pin.appendChild(top);
      var hero = h('div', 'pin-fig fig'), cap = h('div', 'pin-cap'); pin.appendChild(hero); pin.appendChild(cap);
      nodes.mp = { chip: chip, ltv: ltv, hero: hero, cap: cap, rows: null };
    } else {
      var hero2 = h('div', 'pin-fig fig'), cap2 = h('div', 'pin-cap'), line = h('p', 'pin-line'); pin.appendChild(hero2); pin.appendChild(cap2); pin.appendChild(line);
      nodes.res = { hero: hero2, cap: cap2, line: line, rows: [], def: RESULTS[st.key] };
    }
    box.appendChild(pin);
    box.appendChild(h('p', 'pg-lede', STRAT_HELP[st.key]));

    // ---- how it does (not Max price: its answer is the panel, its sum is under "How it adds up") ----
    if (!recycle) {
      box.appendChild(h('p', 'lg-h', 'How ' + st.name + ' does'));
      var rc = h('section', 'lg-card');
      nodes.res.rows = nodes.res.def.rows.map(function (r) { var el = ledgerRow(r[0], '', ''); rc.appendChild(el); return { el: el, val: el.querySelector('b'), def: r }; });
      box.appendChild(rc);
    }

    // ---- the figures: the calculator's own slider on each, in cards ----
    var working = [];
    box.appendChild(h('p', 'lg-h', 'Your figures'));
    current.layout.forEach(function (sec) {
      var fig = h('section', 'lg-card'), any = false;
      if (current.layout.length > 1 && !recycle) fig.appendChild(h('p', 'c6-sec', sec.title));
      sec.items.forEach(function (it) {
        if (it.field) { fig.appendChild(buildField(it.field)); any = true; }
        else if (it.note) fig.appendChild(h('p', 'note', it.note));
        else if (it.banner) { var bn = h('div', 'banner', it.banner.text); bn.hidden = true; fig.appendChild(bn); nodes.banners.push([it.banner.id, bn]); }
        else if (it.calc.id === 'sdlt') readonlyRow(fig, it.calc);
        else working.push([sec.title, it.calc]);
      });
      if (any) box.appendChild(fig);
    });
    nodes.note = h('p', 'note fig-note'); box.appendChild(nodes.note);

    if (recycle) {
      box.appendChild(h('p', 'lg-h', 'Test an offer'));
      var oc = h('section', 'lg-card'), orow = h('div', 'rent-row'), l1 = h('div', 'rent-l1'), olab = h('label', '', 'If you pay'); olab.setAttribute('for', 'f-offer'); olab.appendChild(h('span', 'unit', ' · optional'));
      var owrap = h('div', 'rent-in'), oin = h('input'); oin.id = 'f-offer'; oin.setAttribute('inputmode', 'decimal'); oin.setAttribute('autocomplete', 'off'); oin.value = offerText;
      oin.addEventListener('input', function () { offerText = oin.value; update(); }); oin.addEventListener('focus', function () { oin.select(); });
      owrap.appendChild(h('span', '', '£')); owrap.appendChild(oin); l1.appendChild(olab); l1.appendChild(owrap); orow.appendChild(l1); oc.appendChild(orow);
      var ores = ledgerRow('Enter a price to test', '—', ''); ores.classList.add('solid'); oc.appendChild(ores); box.appendChild(oc);
      nodes.mp.offerLabel = ores.querySelector('span'); nodes.mp.offerVal = ores.querySelector('b');
    }
    // the working: every computed row, folded away as "How it adds up" (Max price: its sum)
    folds = [];
    if (working.length || recycle) {
      if (openFold !== 'work') openFold = null;
      var wf = fold('work', 'How it adds up'), last = null; wf.sum.textContent = recycle ? 'The refinance, less every other cost' : '';
      if (recycle) { var rowsBox = h('div'); wf.body.appendChild(rowsBox); nodes.mp.rows = rowsBox; }
      working.forEach(function (w) {
        if (w[0] !== last) { wf.body.appendChild(h('p', 'c6-sec', w[0])); last = w[0]; }
        var k = w[1], row = h('div', 'lg-stat'), lab = h('span'), val = h('b', 'fig');
        if (k.bold) lab.appendChild(h('b', '', k.label)); else lab.textContent = k.label;
        if (k.note) lab.appendChild(h('small', '', k.note));
        row.appendChild(lab); row.appendChild(val); wf.body.appendChild(row); nodes.calcs.push([k, val, row, w[2]]);
      });
      box.appendChild(wf.card);
    }
    var ul = h('button', 'text-link', 'Set my usual figures →'); ul.type = 'button'; ul.onclick = function () { location.hash = '#usual'; }; box.appendChild(ul);

    // ---- the bar above the tabs: only Max price has one ("Use as my offer"); Save lives in the panel ----
    var bar = $('sticky-bar'); bar.innerHTML = ''; bar.className = 'sticky-bar one';
    var go = recycle ? h('button', 'primary', 'Use as my offer') : null;
    if (go) go.onclick = function () {
      var v = current.compute(Calc.stateFor(current, eff(deal))).v;
      if (v.impossible) return;
      deal.purchasePrice = v.maxPrice; store(DEAL, deal); location.hash = '#c/brr';
    };
    if (go) bar.appendChild(go); bar.hidden = !go; nodes.go = go;
    update();
  }

  // ---- a calculator, built from its spec -------------------------------------------------------
  // One figure = one row: label, a typed number, the calculator's slider with its - and + (restyle 4e). The range comes from
  // the shared tables; money figures slide over a 60%-140% window round the figure, the rest over their usual range
  // (stretching if typed higher, never limiting typing).
  function figRange(f) {
    var cfg = DEAL_ROWS[f.id];
    if (cfg) return { money: cfg };
    var rr = RENT_RANGE[f.id]; if (rr) return { rr: rr };
    var top = Math.max(10, Number(f.def) * 3 || 0);
    return { rr: [0, top, top >= 100 ? 5 : 1] };
  }
  function buildField(f) {
    var cur = function () { return num(Calc.stateFor(current, eff(deal))[f.id]); }, start = cur(), rg = figRange(f), pound = f.unit === '£', pct = f.unit === '%';
    var set = function (v) { deal[f.id] = v; store(DEAL, deal); update(); };
    var win = null, top = null, o;
    if (rg.money) {
      win = valueWindow(rg.money, start, cur);
      o = { min: win.lo, max: win.hi, step: rg.money.levels[0], levels: rg.money.levels };
    } else {
      var sp = rg.rr[2]; top = stretchTop(rg.rr[1], start, Math.max(sp, rg.rr[1] / 10), cur);
      o = { min: rg.rr[0], max: top.hi, step: sp, levels: [sp, sp / 5, sp / 25].map(function (q) { return sp < 1 ? Math.max(q, 0.01) : Math.max(q, 1); }) };
    }
    o.label = f.label; o.get = cur; o.set = set; o.snaps = function () { return [start]; };
    o.bubble = function (v) { return (pound ? '£' : '') + Number(Number(v).toFixed(2)).toLocaleString('en-GB') + (pct ? '%' : ''); };
    var row = h('div', 'rent-row'), l1 = h('div', 'rent-l1'), lab = h('label', '', f.label); lab.setAttribute('for', 'f-' + f.id);
    var w = h('div', 'rent-in'), mine = function () { return Object.prototype.hasOwnProperty.call(deal, f.id) || isTyped(f.id); };
    var inp = numBox({ id: 'f-' + f.id, decimal: !pound || rg.money === undefined && rg.rr[2] < 1, label: f.label, get: cur,
      show: function (v) { return pound && v ? Number(v).toLocaleString('en-GB') : String(v); }, set: set, example: function () { return !mine() && f.def !== ''; } });
    if (pound) w.appendChild(h('span', '', '£')); w.appendChild(inp); if (pct) w.appendChild(h('span', '', '%'));
    l1.appendChild(lab); l1.appendChild(w); row.appendChild(l1);
    var l2 = h('div', 'lg-l2'), sl = scrubber(o); l2.appendChild(nudge(-1, o, 'sm')); l2.appendChild(sl); l2.appendChild(nudge(1, o, 'sm')); row.appendChild(l2);
    if (f.note) row.appendChild(h('div', 'b1-sub', f.note));
    nodes.figs.push(function () { if (win) win.settle(); if (top) top.grow(); inp._sync(); sl._sync(); });
    return row;
  }
  // A short, plain sentence for the verdict panel. Built from the calculator's own numbers, not invented copy.
  function verdictSentence(c, v) {
    var roiTxt = fmt('pct', v.roi);
    if (v.cashLeft != null) {
      if (v.moneyOut) return 'You would take more out in the refinance than you put in, so there is nothing left in the deal to measure a return against.';
      return 'Once refinanced, this leaves ' + money(v.cashLeft) + ' in the deal, returning ' + roiTxt + ' a year on that money.'
        + (v.paybackOk ? ' The rent gets that cash back in ' + fmt('months', v.breakeven) + ', inside the 2 years a BRR is allowed.' : '');
    }
    if (typeof v.roi !== 'number') return 'Not enough is entered yet to work out a return.';
    return 'This returns ' + roiTxt + ' a year on the ' + money(v.totalIn) + ' you put in.';
  }
  function update() {
    if (nodes.ledger) { refreshLedger(); return; }
    if (!current || (!nodes.res && !nodes.mp)) return;
    var s = Calc.stateFor(current, eff(deal)), v = current.compute(s).v;
    if (nodes.figs) nodes.figs.forEach(function (f) { f(); });
    nodes.calcs.forEach(function (x) {
      var k = x[0], val = v[k.id];
      x[1].textContent = k.verdict === 'flip' ? flipMarginText(val) : k.verdict === 'cashRoi' ? cashRoiText(val) : fmt(k.fmt, val); if (k.tone) tone(x[1], val);
      if (k.verdict === 'flip') setVerdict(x[1], val);
      if (k.verdict === 'cashRoi') setCashRoi(x[1], val);
      if (k.hideZero) x[2].hidden = !val;
    });
    nodes.banners.forEach(function (x) { x[1].hidden = !v[x[0]]; });
    if (nodes.res) {
      var hv = heroOf(nodes.res.def.hero, v);
      nodes.res.hero.textContent = hv.text; nodes.res.hero.className = 'pin-fig fig ' + hv.cls; nodes.res.cap.textContent = hv.cap;
      nodes.res.rows.forEach(function (r) {
        var val = v[r.def[1]]; r.val.textContent = typeof val === 'string' && val.charAt(0) === '\u221e' ? '\u221e' : fmt(r.def[2], val);
        r.val.className = 'fig'; if (r.def[3]) tone(r.val, val);
        // Nothing left in the deal means nothing to get back, so there is no payback time to show.
        if (r.def[1] === 'breakeven' && typeof v.cashLeft === 'number' && v.cashLeft <= 0) r.val.textContent = '\u2014';
      });
      nodes.res.line.hidden = !explanationsOn() || current.costOnly || !!nodes.res.def.noLine;
      if (!nodes.res.line.hidden) nodes.res.line.textContent = verdictSentence(current, v);
    } else if (nodes.mp) {
      var ok = !v.impossible, mp = nodes.mp, loan = v.newMortgage, refurb = Number(s.refurb) || 0, legal = Number(s.legal) || 0, other = Number(s.otherUpfront) || 0;
      var offer = Number(String(offerText).replace(/[^0-9.]/g, '')) || 0, left = null, kind = null;
      if (offer) { left = Calc.cashLeftAtPrice(s, offer).cashLeft; kind = Calc.cashKind(left); }
      // With a price entered the chip says what that price does; otherwise it describes the max price.
      var chipText = !ok ? 'Doesn\u2019t recycle' : kind === 'in' ? money(Math.round(left)) + ' left in' : kind === 'out' ? money(Math.round(-left)) + ' pulled out' : 'All capital back';
      mp.chip.textContent = chipText; mp.chip.className = 'verdict-chip ' + (!ok ? 'REJECT' : kind === 'in' ? 'WATCH' : 'PURSUE');
      mp.ltv.textContent = 'at ' + (Number(s.ltv) || 0) + '% LTV';
      mp.hero.textContent = ok ? money(v.maxPrice) : '\u2014'; mp.hero.className = 'pin-fig fig ' + (ok ? 'good' : 'bad');
      mp.cap.textContent = ok ? 'Pay this or less and you leave nothing in the deal' : 'Refurb and costs exceed the refinance \u2014 no price works';
      mp.rows.innerHTML = '';
      mp.rows.appendChild(ledgerRow('End value (GDV)', money(Number(s.endValue) || 0), ''));
      mp.rows.appendChild(ledgerRow('Refinance at ' + (Number(s.ltv) || 0) + '% of end value', money(loan), ''));
      mp.rows.appendChild(ledgerRow('Less refurb', '\u2212' + money(refurb), ''));
      mp.rows.appendChild(ledgerRow('Less legal fees', '\u2212' + money(legal), ''));
      if (other) mp.rows.appendChild(ledgerRow('Less other costs', '\u2212' + money(other), ''));
      mp.rows.appendChild(ledgerRow('Less stamp duty (worked out at this price)', '\u2212' + money(v.sdlt), ''));
      var tot = ledgerRow('Max purchase price', ok ? money(v.maxPrice) : '\u2014', ok ? 'good' : 'bad'); tot.classList.add('solid'); mp.rows.appendChild(tot);
      // The signed figure: plus = cash still in the deal, minus = cash pulled out (e.g. -\u00a3600). Shown in the card and under "Test an offer".
      var signed = left == null ? '\u2014' : (kind === 'out' ? '\u2212' : '') + money(Math.abs(Math.round(left))), tone2 = kind === 'in' ? 'amber' : 'good';
      var sLabel = left == null ? 'Enter a price to test' : 'Cash left in the deal' + (kind === 'out' ? ' (minus = pulled out)' : '');
      if (left != null) { var orow = ledgerRow('Cash left at ' + money(offer), signed, tone2); orow.classList.add('solid'); mp.rows.appendChild(orow); }
      mp.offerLabel.textContent = sLabel; mp.offerVal.textContent = signed; mp.offerVal.className = 'fig ' + (left == null ? '' : tone2);
      if (nodes.go) nodes.go.disabled = !ok;
    }
    if (nodes.note) {
      var n = exampleCount(current); nodes.note.textContent = n ? plural(n, 'figure') + ' still the spreadsheet example (grey italics) \u2014 type over them to use your own. Figures carry across strategies, so you only type a price once.' : 'Every figure here is yours. Figures carry across strategies, so you only type a price once.';
    }
  }

  // ---- saved deals -----------------------------------------------------------------------------
  // A saved deal is the whole shared deal plus the calculator it was saved from.
  function newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  // Every saved deal needs a stable id so it can be ticked for comparison; deals saved before that get one here.
  function getDeals() {
    var list = load(DEALS, []), changed = false;
    list.forEach(function (d) { if (!d.id) { d.id = newId(); changed = true; } if (!d.savedAt) { d.savedAt = Date.now(); changed = true; } });
    if (changed) store(DEALS, list);
    return list;
  }
  // Save (Dec 2026: a sheet of the app's own, not the browser's box). A deal opened from Saved, or saved a moment ago, can be
  // updated in place; before, every Save made another copy. The link is only offered on the kind of screen it was saved from,
  // and "Clear figures" drops it, so a new property never lands on an old deal by accident.
  var OPEN_KEY = 'deal-analyser:openDeal';
  function savedNow() {
    var x = { v: 2, calc: current.id, view: calcKey, mode: R2R_MODES[calcKey] ? 'r2r' : 'buy', letting: brrLet, bridge: bridgeOn, fund: fundMode, data: eff(deal), savedAt: Date.now() };
    if (calcKey === 'r2rsa') x.data.units = r2rEff('r2rsa').rooms;      // SA's own units, kept with the deal
    return x;
  }
  function openedDeal() {
    var id = load(OPEN_KEY, ''), now = { calc: current.id, view: calcKey, letting: brrLet };
    return !id ? null : getDeals().filter(function (d) { return d.id === id && (Calc.savedExit(d) ? !!Calc.savedExit(now) : !Calc.savedExit(now) && d.calc === now.calc); })[0] || null;
  }
  function saveDeal() {
    var was = openedDeal(), nameBox;
    openSheet(function (sheet) {
      sheetHead(sheet, 'Save this deal', 'Cancel', true);
      var full = h('p', 'sv-full'); full.hidden = true; full.setAttribute('role', 'alert');
      var keep = function (list, d) {
        if (!store(DEALS, list)) { full.textContent = 'This phone’s storage for the app is full, so the deal was not saved. Delete a deal you no longer need, then save again.'; full.hidden = false; return; }
        store(OPEN_KEY, d.id); savedNext(d);
      };
      if (was) {
        var up = h('button', 'primary sv-btn', 'Update “' + was.name + '”'); up.type = 'button';
        up.onclick = function () { var list = getDeals(), d = list.filter(function (x) { return x.id === was.id; })[0]; if (!d) return; Object.assign(d, savedNow()); keep(list, d); };
        sheet.appendChild(h('p', 'bs-intro', 'Replace the saved figures with the ones on screen. Its note stays.')); sheet.appendChild(up);
        sheet.appendChild(h('p', 'sv-or', 'Or save it as a new deal'));
      } else sheet.appendChild(h('p', 'bs-intro', 'Give it a name you will recognise, such as the address.'));
      var lab = h('label', 'sv-name'), inp = nameBox = h('input'); lab.appendChild(h('span', '', 'Name')); lab.appendChild(inp);
      inp.id = 'save-name'; inp.type = 'text'; inp.placeholder = 'e.g. 12 Albert Road, Margate'; inp.setAttribute('autocomplete', 'off'); inp.setAttribute('enterkeyhint', 'done');
      var go = h('button', (was ? 'sec' : 'primary') + ' sv-btn', was ? 'Save as a new deal' : 'Save'); go.type = 'button'; go.disabled = true;
      var add = function () { var nm = inp.value.trim(); if (!nm) return; var list = getDeals(), d = Object.assign({ id: newId(), name: nm }, savedNow()); list.unshift(d); keep(list, d); };
      inp.addEventListener('input', function () { go.disabled = !inp.value.trim(); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      go.onclick = add; sheet.appendChild(lab); sheet.appendChild(go); sheet.appendChild(full);
    });
    if (!was) nameBox.focus();
  }
  // After Save: the saved deals, and for sourcers a deal pack (design 12a); Done carries on.
  function savedNext(d) {
    openSheet(function (sheet) {
      sheetHead(sheet, 'Saved', 'Done');
      sheet.appendChild(h('p', 'bs-intro', '“' + d.name + '” is in Saved. What next?'));
      var card = h('div', 'st9-card');
      var row = function (title, sub, go, tag) {
        var b = h('button', 'st9-row st9-link'), tt = h('span', 'st9-txt'); b.type = 'button';
        tt.appendChild(h('b', '', title)); if (tag) tt.firstChild.appendChild(tag); tt.appendChild(h('small', '', sub)); b.appendChild(tt); b.appendChild(h('span', 'st9-chev', '›'));
        b.onclick = function () { closeSettings(); go(); }; card.appendChild(b);
      };
      if (clientReportsOn()) row('Make a deal pack', 'A branded PDF and a link your client can reserve from', function () { Pack.start(d.id); }, Pack.pro('in'));
      row('See your saved deals', 'Compare them, add a note, or open one again', function () { location.hash = '#saved'; });
      sheet.appendChild(card);
    });
  }
  function dealData(d) { return d.v === 2 ? d.data : Calc.migrate(d.calc || 'flip', d.data); }
  function relTime(ms) {
    var days = Math.floor((Date.now() - ms) / 86400000);
    if (days <= 0) return 'today'; if (days === 1) return 'yesterday'; if (days < 30) return plural(days, 'day') + ' ago';
    var months = Math.floor(days / 30); if (months < 12) return plural(months, 'month') + ' ago';
    return plural(Math.floor(months / 12), 'year') + ' ago';
  }
  var sel = {};                                   // ticked saved deals, by id (kept while the app is open)
  var savedAs = '';                               // '' = each deal through the calculator it was saved from
  // Put a saved deal's figures and funding on screen (the Calculator and the deal pack both start here).
  function loadSaved(d) {
    deal = Object.assign({}, dealData(d)); ledgerStart = null; r2rStart = null;
    if (d.calc === 'r2rsa') deal.units = Calc.savedUnits(d);            // saved before SA had its own units: its rooms
    store(DEAL, deal); store(OPEN_KEY, d.id); fundFromDeal(d);
  }
  // Opens on the way out it was saved on, so the Calculator shows the same answer as its card. as = the strategy it is being
  // compared as (Compare > "Run every deal as").
  function openDeal(d, as) {
    var exit = as ? Calc.AS_EXIT[as] || null : Calc.savedExit(d); loadSaved(d);
    if (exit) { setLet(exit); location.hash = '#c/brr'; } else goCalc(as || d.calc);
  }
  // What a saved deal needs for Calc.savedRow / compareDeals.
  function forRow(d) { return { id: d.id, name: d.name, calc: d.calc || 'flip', view: d.view, letting: d.letting, fund: d.fund, bridge: d.bridge, mode: d.mode, data: dealData(d) }; }
  var FUND_WORDS = { cash: '', mortgage: '', bridge: ' with bridging' };
  function renderDeals() {
    var list = getDeals(), box = $('deals'), bar = $('sticky-bar'); box.innerHTML = '';
    box.appendChild(h('p', 'pg-title', 'Your deals'));
    box.appendChild(h('p', 'pg-lede', 'Kept on this phone. Tick two or more to compare.'));
    Object.keys(sel).forEach(function (id) { if (!list.some(function (d) { return d.id === id; })) delete sel[id]; });
    var listBox = h('div', 'd6-list'); box.appendChild(listBox);
    if (!list.length) { listBox.appendChild(h('p', 'note', 'No saved deals yet. Open a calculator and tap Save.')); bar.hidden = true; document.body.classList.remove('has-bar'); return; }
    // Compare is a bottom action bar (restyle 4b): "Compare N deals", or a disabled "Tick 2 or more to compare".
    bar.innerHTML = ''; var go = h('button', 'primary'); go.type = 'button'; bar.appendChild(go); bar.classList.add('one'); bar.hidden = false; document.body.classList.add('has-bar');
    function refreshBar() {
      var n = Object.keys(sel).length; go.textContent = n >= 2 ? 'Compare ' + plural(n, 'deal') : 'Tick 2 or more to compare'; go.disabled = n < 2;
    }
    go.onclick = function () { location.hash = '#saved-compare'; };
    list.forEach(function (d, i) {
      var c = Calc.find(d.calc || 'flip'); if (!c) return;
      var row = c.costOnly || c.solver ? null : Calc.savedRow(forRow(d)), v = row ? null : c.compute(Calc.stateFor(c, dealData(d))).v, card = h('article', 'd6' + (sel[d.id] ? ' on' : '')), top = h('div', 'd6-top');
      // the round tick
      var chk = h('label', 'chk'), tick = h('input'); tick.type = 'checkbox'; tick.checked = !!sel[d.id]; tick.setAttribute('aria-label', 'Compare ' + d.name);
      tick.onchange = function () { if (tick.checked) sel[d.id] = true; else delete sel[d.id]; card.classList.toggle('on', tick.checked); refreshBar(); };
      chk.appendChild(tick); chk.appendChild(h('i')); top.appendChild(chk);
      // the name and what it is
      var open = h('button', 'd6-open'), id = h('span', 'd6-id'), flipExit = !!row && row.exit === 'none';
      id.appendChild(h('b', '', d.name)); id.appendChild(h('small', '', (row ? row.calcName + (FUND_WORDS[row.fund] || '') : c.name) + ' · ' + relTime(d.savedAt || Date.now())));
      // the answer, in its verdict colour, with a plain caption
      var fig = h('span', 'd6-fig'), roi = h('b', 'fig', ''), cap;
      if (!row) { roi.textContent = fmt(c.summary[2][2], v[c.summary[2][1]]); cap = c.summary[2][0]; }
      else if (!row.entered) { roi.textContent = '—'; cap = 'No price or end value'; }
      else if (flipExit) { roi.textContent = flipMarginText(row.margin); roi.className = 'fig ' + flipCls(row.margin); cap = 'of end value'; }
      else if (row.refinance) { roi.textContent = isInf(row.roi) ? '∞' : cashRoiText(row.roi); setCashRoi(roi, row.roi); cap = isInf(row.roi) ? 'No cash left in' : 'ROI on cash left in'; }
      else { roi.textContent = isInf(row.roi) ? '∞' : fmt('pct', row.roi); tone(roi, typeof row.roi === 'number' ? row.roi : null); cap = 'ROI on money in'; }
      fig.appendChild(roi); fig.appendChild(h('small', '', cap));
      open.appendChild(id); open.appendChild(fig); open.onclick = function () { openDeal(d); }; top.appendChild(open); card.appendChild(top);
      // under a dashed rule: the note, the deal pack, delete
      var bot = h('div', 'd6-bot'), nr = h('div', 'd6-note');
      var del = h('button', 'd6-del', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Delete ' + d.name);
      del.onclick = function () { if (confirm('Delete "' + d.name + '"?')) { list.splice(i, 1); store(DEALS, list); delete sel[d.id]; renderDeals(); } };
      var dp = null;
      if (clientReportsOn()) { dp = h('button', 'd6-link rep10', 'Deal pack'); dp.type = 'button'; dp.setAttribute('aria-label', 'Deal pack for ' + d.name); dp.onclick = function () { Pack.start(d.id); }; }
      var drawNote = function (editing) {
        nr.innerHTML = ''; bot.classList.toggle('editing', editing);
        if (editing) {
          var nl = h('label', 'd6-name'), ni = h('input'); nl.appendChild(h('span', '', 'Name')); nl.appendChild(ni); ni.type = 'text'; ni.value = d.name; ni.setAttribute('autocomplete', 'off');
          ni.addEventListener('input', function () { if (ni.value.trim()) { d.name = ni.value.trim(); id.firstChild.textContent = d.name; store(DEALS, list); } });
          nr.appendChild(nl); nr.appendChild(noteArea(d.note, function (x) { d.note = x; store(DEALS, list); }));
          var done = h('button', 'd6-link', 'Done'); done.type = 'button'; done.onclick = function () { drawNote(false); }; nr.appendChild(done);
        } else {
          var nb = h('button', 'd6-note-btn' + (d.note ? ' has' : ''), d.note ? d.note : 'Add a note'); nb.type = 'button'; nb.onclick = function () { drawNote(true); }; nr.appendChild(nb);
        }
        if (dp) dp.hidden = editing;
      };
      bot.appendChild(nr); if (dp) bot.appendChild(dp); bot.appendChild(del); card.appendChild(bot); drawNote(false);
      listBox.appendChild(card);
    });
    refreshBar();
  }

  // ---- compare: the shared deal through every calculator ------------------------------------------
  var sortBy = 'roi';
  var SORTS = [['roi', 'ROI'], ['monthly', 'Monthly profit'], ['moneyIn', 'Money in']];
  function sortRows(rows) {
    var key = {
      roi: function (r) { return -Calc.rank(r.roi); },          // highest ROI first; "no cash left in" ranks top
      monthly: function (r) { return r.monthly == null ? Infinity : -r.monthly; },   // a flip has no monthly profit: last
      moneyIn: function (r) { return r.moneyIn; }               // least money in first
    }[sortBy];
    return rows.slice().sort(function (a, b) { var x = key(a), y = key(b); return x === y ? 0 : x < y ? -1 : 1; });
  }
  // ---- PDF export ----------------------------------------------------------------------------------
  function sortLabel() { return SORTS.filter(function (s) { return s[0] === sortBy; })[0][1]; }
  function today() { return new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function pdfRow(r, sub) {
    var sell = r.exit === 'none';
    return { name: r.name, sub: sub, refinance: r.refinance, roi: fmt('pct', r.roi), monthly: sell ? '-' : money2(r.monthly), annual: sell ? '-' : money(r.annual), moneyIn: money(r.moneyIn),
      extra: sell ? 'Profit ' + money(r.profit) : r.refinance ? 'Left in ' + money(r.cashLeft) : (r.breakeven == null ? '-' : fmt('months', r.breakeven)) };
  }
  function runAsName(k) { return Calc.RUN_AS.filter(function (x) { return x[0] === k; })[0][1]; }
  function savedPdfInput(rows) {
    return {
      title: 'Saved deals comparison', sortLabel: sortLabel(), details: null, flip: null, date: today(), tableTitle: 'SAVED DEALS', nameHeading: 'Deal',
      note: savedAs ? 'Every deal is run as ' + runAsName(savedAs) + ', using the figures saved with each deal.'
        : 'Each deal is worked out the way it was saved, using the figures saved with it. Estimates only.',
      rows: sortRows(rows).map(function (r) { return pdfRow(r, r.calcName + (FUND_WORDS[r.fund] || '')); })
    };
  }
  function exportPdf(input, base) {
    var bytes;
    try { bytes = Pdf.build(input); } catch (e) { alert('Could not create the PDF.'); return; }
    var d = new Date(), pad = function (x) { return (x < 10 ? '0' : '') + x; };
    var name = base + '-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '.pdf';
    var blob = new Blob([bytes], { type: 'application/pdf' });
    function download() {
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    }
    var file = null; try { file = new File([blob], name, { type: 'application/pdf' }); } catch (e) {}
    // On a phone the share sheet lets you save to Files, email or message it; anywhere else it downloads.
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: input.title }).catch(function (e) { if (!e || e.name !== 'AbortError') download(); });
    } else download();
  }
  function stat(label, value, cls) { var d = h('div', 'c6-stat'); d.appendChild(h('small', '', label)); var b = h('b', 'fig ' + (cls || ''), value); d.appendChild(b); return d; }
  // A ranked card (restyle 4c): a rank circle, the name, the ROI big in its verdict colour, then three stats under a dashed rule.
  function cardFor(r, i, sub, onOpen) {
    var card = h('button', 'c6' + (i === 0 ? ' best' : '')), top = h('div', 'c6-top'), nm = h('span', 'c6-nm');
    card.type = 'button';
    top.appendChild(h('span', 'c6-rank', String(i + 1)));
    nm.appendChild(h('b', '', r.name)); if (sub) nm.appendChild(h('small', '', sub)); top.appendChild(nm);
    var right = h('span', 'c6-roi'), sell = r.exit === 'none', big = h('b', 'fig', isInf(r.roi) ? '∞' : r.refinance ? cashRoiText(r.roi) : fmt('pct', r.roi));
    if (r.refinance) setCashRoi(big, r.roi); else tone(big, typeof r.roi === 'number' ? r.roi : isInf(r.roi) ? 1 : 0);
    right.appendChild(big); right.appendChild(h('small', '', sell ? 'Return on money in' : r.refinance ? (isInf(r.roi) ? 'No cash left in' : 'ROI on cash left in') : 'ROI on money in'));
    top.appendChild(right); card.appendChild(top);
    var st = h('div', 'c6-stats');
    st.appendChild(sell ? stat('Profit when sold', money(r.profit), r.profit < 0 ? 'bad' : '') : stat('Monthly profit', money2(r.monthly), r.monthly < 0 ? 'bad' : ''));
    st.appendChild(stat('Money in', money(r.moneyIn)));
    st.appendChild(sell ? stat('Margin', flipMarginText(r.margin), flipCls(r.margin)) : r.refinance ? stat('Left in', cashText(r.cashLeft)) : stat('Breakeven', r.breakeven == null ? '—' : fmt('months', r.breakeven)));
    card.appendChild(st); card.onclick = onOpen;
    return card;
  }
  // ---- compare saved deals: the ticked deals side by side ---------------------------------------------
  function renderSavedCompare() {
    var box = $('v-scompare'); box.innerHTML = '';
    box.appendChild(h('p', 'pg-title', 'Deal against deal'));
    var ticked = getDeals().filter(function (d) { return sel[d.id]; });
    // Max price (and an old Bridging deal) is a tool, not a strategy: it has no monthly profit or ROI to rank.
    var picked = ticked.filter(function (d) { return Calc.calcs.indexOf(Calc.find(d.calc || 'flip')) >= 0; });
    if (picked.length < 2) {
      box.appendChild(h('p', 'pg-lede', 'Tick two or more saved deals first, then tap Compare.' + (ticked.length > picked.length ? ' Max price deals cannot be ranked against strategies: they have no monthly profit or ROI.' : '')));
      var back = h('button', 'primary', 'Go to saved deals'); back.type = 'button'; back.onclick = function () { location.hash = '#saved'; }; box.appendChild(back); return;
    }
    if (ticked.length > picked.length) box.appendChild(h('p', 'note', plural(ticked.length - picked.length, 'Max price deal') + ' left out: a maximum price has no monthly profit or ROI to rank.'));
    box.appendChild(h('p', 'pg-lede', savedAs ? 'Every deal worked out as ' + runAsName(savedAs) + ', with its own figures and funding.' : 'Each deal is worked out the way you saved it. Different strategies measure ROI on different amounts, so pick one strategy for a like-for-like view.'));
    var ctl = h('div', 'c6-ctl');
    ctl.appendChild(h('p', 'c6-lab', 'Run every deal as'));
    ctl.appendChild(segPicker([['', 'Each as saved']].concat(Calc.RUN_AS), savedAs, function (x) { savedAs = x; renderSavedCompare(); }, { label: 'Run every deal as' }));
    ctl.appendChild(h('p', 'c6-lab', 'Rank by'));
    ctl.appendChild(segPicker(SORTS, sortBy, function (x) { sortBy = x; renderSavedCompare(); }, { label: 'Rank by' }));
    box.appendChild(ctl);
    var rows = Calc.compareDeals(picked.map(forRow), savedAs || undefined);
    sortRows(rows).forEach(function (r, i) {
      var d = picked.filter(function (x) { return x.id === r.key; })[0];
      box.appendChild(cardFor(r, i, r.calcName + (FUND_WORDS[r.fund] || ''), function () { openDeal(d, savedAs || undefined); }));
    });
    var eb = h('button', 'sec c6-pdf', 'Download PDF'); eb.type = 'button';
    eb.onclick = function () { exportPdf(savedPdfInput(rows), 'saved-deals-comparison'); };
    box.appendChild(eb);
  }
  // ---- Onboarding (design 10, 7 Oct 2026): who you are, the property and how you let it, then what that changed ----------
  // Shown only on first launch (ONBOARDED not set); both answers are edited afterwards in Settings > About you.
  var onbStep = 0, onbPersona = load(PERSONA, ''), onbLetting = load(LETTING, '');
  var ONB_LETS = [['single', 'Single let', 'One tenant, monthly rent'], ['hmo', 'By the room', 'HMO, rent per room'], ['sa', 'Nightly', 'Serviced accommodation'], ['unsure', 'Not sure yet', 'Try them all']];
  // A page: the two progress bars, a title and lede, a body, and a footer pinned to the bottom of the screen.
  function onbPage(filled, title, lede) {
    var box = h('div', 'in ob10'), bars = h('div', 'ob10-bars');
    for (var i = 0; i < 2; i++) bars.appendChild(h('i', i < filled ? 'on' : ''));
    box.appendChild(bars); box.appendChild(h('h1', 'ob10-h', title)); box.appendChild(h('p', 'ob10-lede', lede));
    var body = h('div', 'ob10-body'), foot = h('div', 'ob10-foot'); box.appendChild(body); box.appendChild(foot);
    return { box: box, body: body, foot: foot };
  }
  function onbButton(cls, text, go) { var b = h('button', cls, text); b.type = 'button'; b.onclick = go; return b; }
  function onbStep1() {
    var pg = onbPage(1, 'How will you use it?', 'This changes what the app shows you. You can change it any time in Settings.');
    var list = h('div', 'ob10-list'); list.setAttribute('role', 'radiogroup'); list.setAttribute('aria-label', 'How will you use it?');
    PERSONAS.forEach(function (p) {
      var on = onbPersona === p[0], b = onbButton('ob10-card', null, function () { onbPersona = p[0]; renderOnboard(); });
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on);
      var top = h('span', 'ob10-top'), r = h('span', 'st9-radio'), tt = h('span', 'tt'); r.appendChild(h('i'));
      tt.appendChild(h('b', '', p[1])); tt.appendChild(h('small', '', p[2])); top.appendChild(r); top.appendChild(tt); b.appendChild(top);
      if (on) {   // the chosen card says what it switches on
        var d = h('span', 'ob10-does');
        Prefs.does(p[0]).forEach(function (x) { var l = h('span', 'ob10-do'); l.appendChild(h('i', '', '✓')); l.appendChild(h('span', '', x)); d.appendChild(l); });
        b.appendChild(d);
      }
      list.appendChild(b);
    });
    pg.body.appendChild(list);
    pg.foot.appendChild(onbButton('ob10-skip', 'Skip', function () { onbPersona = 'invest'; finishOnboarding(); }));
    pg.foot.appendChild(onbButton('ob10-go', 'Continue', function () { if (!onbPersona) onbPersona = 'invest'; onbStep = 1; renderOnboard(); }));
    return pg.box;
  }
  function onbStep2() {
    var pg = onbPage(2, 'Start with the property', 'Two figures are enough to start. Leave either blank to use the example.');
    var card = h('div', 'ob10-figs'), ex = Calc.defaults(Calc.find('flip'));
    [['purchasePrice', 'Purchase price', 'ob-price'], ['endValue', 'End value after any refurb', 'ob-end']].forEach(function (f) {
      var lab = h('label', 'ob10-fig'), row = h('span', 'ob10-num'), input = h('input'); lab.setAttribute('for', f[2]);
      input.id = f[2]; input.setAttribute('inputmode', 'numeric'); input.setAttribute('autocomplete', 'off');
      var tidy = function () { input.value = Number(deal[f[0]]) ? Number(deal[f[0]]).toLocaleString('en-GB') : ''; }; tidy(); input.addEventListener('blur', tidy);   // 125,000 once you leave the box
      input.placeholder = Number(ex[f[0]]).toLocaleString('en-GB');
      // Written to the shared deal on every keystroke, so tapping a letting card (which redraws this step) never loses it.
      input.addEventListener('input', function () {
        var v = input.value.split('.')[0].replace(/[^0-9]/g, ''); if (input.value !== v) input.value = v;
        if (v !== '') deal[f[0]] = v; else delete deal[f[0]]; store(DEAL, deal);
      });
      lab.appendChild(h('span', 'ob10-fl', f[1])); row.appendChild(h('span', 'cur', '£')); row.appendChild(input); lab.appendChild(row); card.appendChild(lab);
    });
    pg.body.appendChild(card);
    pg.body.appendChild(h('h2', 'ob10-q', 'How would you let it?'));
    pg.body.appendChild(h('p', 'ob10-qn', 'The calculator opens on this, and puts these strategies first.'));
    var grid = h('div', 'ob10-lets'); grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', 'How would you let it?');
    ONB_LETS.forEach(function (l) {
      var on = onbLetting === l[0], b = onbButton('ob10-let', null, function () { onbLetting = l[0]; renderOnboard(); });
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on);
      b.appendChild(h('b', '', l[1])); b.appendChild(h('small', '', l[2])); b.appendChild(h('span', 'ob10-tag', 'Opens on ' + Prefs.openingName(l[0])));
      grid.appendChild(b);
    });
    pg.body.appendChild(grid);
    pg.foot.appendChild(onbButton('ob10-skip', 'Back', function () { onbStep = 0; renderOnboard(); }));
    pg.foot.appendChild(onbButton('ob10-go', 'Continue', function () { onbStep = 2; renderOnboard(); }));
    return pg.box;
  }
  // "You're set up": what the answers changed, a branding prompt for sourcers, and the way into the calculator.
  function onbStep3() {
    var pg = onbPage(2, 'You’re set up', 'Here’s what your answers changed. All of it is in Settings if you want it different.');
    var persona = onbPersona || 'invest', expl = load(EXPLAIN, null) == null ? persona === 'new' : !!load(EXPLAIN, null);
    var card = h('div', 'ob10-sum');
    Prefs.summary(persona, onbLetting, expl, { price: deal.purchasePrice, end: deal.endValue }).forEach(function (r) {
      var row = h('div', 'ob10-sr'), tt = h('span', 'tt'); row.appendChild(h('span', 'ob10-mark' + (r.ok ? ' ok' : ''), r.ok ? '✓' : '·'));
      tt.appendChild(h('b', '', r.title)); tt.appendChild(h('small', '', r.sub)); row.appendChild(tt); card.appendChild(row);
    });
    pg.body.appendChild(card);
    if (Prefs.clientReports(persona)) {
      var br = h('div', 'ob10-brand'); br.appendChild(h('b', '', 'Brand your deal packs'));
      br.appendChild(h('p', '', 'Add your logo, colour and contact details once. Every deal pack uses them.'));
      br.appendChild(onbButton('ob10-brand-go', 'Set up branding →', function () { finishOnboarding(); location.hash = '#pack-brand'; }));
      pg.body.appendChild(br);
    }
    pg.foot.appendChild(onbButton('ob10-go wide', 'Open the calculator on ' + Prefs.openingName(onbLetting), function () { finishOnboarding(true); }));
    return pg.box;
  }
  function renderOnboard() {
    var box = $('v-onboard'); box.innerHTML = ''; box.scrollTop = 0;
    box.appendChild(onbStep === 0 ? onbStep1() : onbStep === 1 ? onbStep2() : onbStep3());
  }
  // toCalc === true (the last step's button): open the Calculator where your letting type points. Skip stays where it was.
  function finishOnboarding(toCalc) {
    store(PERSONA, onbPersona || ''); store(LETTING, onbLetting || '');
    if (load(EXPLAIN, null) == null) store(EXPLAIN, onbPersona === 'new');
    store(ONBOARDED, true);
    closeSettings(); $('v-onboard').hidden = true; document.body.classList.remove('locked');
    if (toCalc === true) { if (!openPreferred()) { calcKey = 'brr'; store(STRAT_KEY, calcKey); setLet('btl'); /* not sure: BRR → BTL, as the button says */ } if (location.hash === '#c/brr') route(); else location.hash = '#c/brr'; }
    else route();
  }
  function startOnboarding() {
    onbStep = 0; onbPersona = load(PERSONA, ''); onbLetting = load(LETTING, '');
    $('v-onboard').hidden = false; document.body.classList.add('locked'); renderOnboard();
  }

  // ---- My usual figures: set once, applied to every deal until a deal has its own ----------------------------
  var USUAL_FIELDS = [
    ['Buying costs', [['legal', 'Legal costs', '£', 'Your solicitor, per purchase'], ['otherUpfront', 'Other costs up front', '£', 'Survey, broker, finance fees']]],
    ['Finance', [['ltv', 'Re-mortgage LTV', '%', 'How much of the end value the lender pays out'], ['depositPct', 'Deposit', '%', 'Of the purchase price, on a mortgaged purchase'], ['mortgageRate', 'Mortgage rate', '%', 'Interest rate on your mortgage']]],
    ['Letting', [['mgmtPct', 'Management', '%', 'Letting agent fee, % of rent']]],
    ['Bridging loan', [['bridgeRatePct', 'Interest', '%', 'Per month, on the net loan'], ['bridgeArrangePct', 'Arrangement fee', '%', 'A share of the net loan, paid upfront'], ['bridgeExitPct', 'Exit fee', '%', 'A share of the net loan, paid when you repay'], ['bridgeLegal', 'Bridge legal fees', '£', 'Paid upfront'],
      ['bridgeValuation', 'Valuation fee', '£', 'Paid upfront'], ['bridgeBroker', 'Broker fee', '£', 'Paid upfront']]]];   // design 1b (the net loan is per deal)
  // ---- My usual figures (design 9b, 7 Oct 2026): a pinned header card like the Calculator's answer panel, then the
  // same three groups as cards, each figure with its typed value and the Calculator's − / slider / + . An unset figure
  // shows the spreadsheet example in faint ink with a muted slider ("Example from the spreadsheet"); touching it makes it
  // yours ("Yours", and "Example £X ↺" puts the example back). Saved to USUAL_KEY on every change, as before.
  var USUAL_RANGE = { legal: [0, 5000, 50, [50, 10, 5]], otherUpfront: [0, 10000, 50, [50, 10, 5]], ltv: [50, 85, 1, [1, 1, 1]], depositPct: [5, 40, 1, [1, 1, 1]],
    mortgageRate: [0, 10, 0.05, [0.05, 0.01, 0.01]], mgmtPct: [0, 20, 0.5, [0.5, 0.1, 0.1]],
    bridgeRatePct: [0, 2, 0.01, [0.01, 0.01, 0.01]], bridgeArrangePct: [0, 5, 0.05, [0.05, 0.01, 0.01]], bridgeExitPct: [0, 3, 0.05, [0.05, 0.01, 0.01]], bridgeLegal: [0, 5000, 50, [50, 10, 5]], bridgeValuation: [0, 2000, 25, [25, 5, 1]], bridgeBroker: [0, 5000, 50, [50, 10, 5]] };
  var USUAL_IDS = []; USUAL_FIELDS.forEach(function (g) { g[1].forEach(function (f) { USUAL_IDS.push(f[0]); }); });
  function usualSet(id) { return Object.prototype.hasOwnProperty.call(usual, id) && String(usual[id]).trim() !== ''; }
  function usualCount() { return USUAL_IDS.filter(usualSet).length; }
  function usualExample(id) {
    if (BRIDGE_IDS.indexOf(id) >= 0) return num(Calc.bridgeFigures({})[id]);   // the bridge's examples (design 1b)
    var example = Calc.defaults(Calc.find('flip'))[id];
    if (example === undefined) example = Calc.defaults(Calc.find(id === 'otherUpfront' ? 'recycle' : 'btl'))[id];
    return num(example);
  }
  // ---- Buying a home to live in (#home, 11 Oct 2026, Ashley: "how much money would I need for stamp duty, legal fees,
  // deposit... exactly what I would pay from my money and what I would have to borrow"). Its own figures, kept apart from
  // the investment deal (deal-analyser:home), worked out by Calc.homeBuy. Not a spreadsheet calculator: Ashley's request.
  var HOME_KEY = 'deal-analyser:home';
  var HOME_START = { price: 250000, depositPct: 10, buyer: 'ftb', legal: 1500, survey: 500, fees: 999, other: 0, rate: 4.5, term: 25 };
  var HOME_FIELDS = [
    ['The home', [['price', 'Purchase price', '£', [50000, 1500000, 5000, [5000, 1000, 100]], 'What you agree to pay'],
      ['depositPct', 'Deposit', '%', [0, 100, 1, [1, 1, 1]], '']]],
    ['Buying costs', [['legal', 'Legal costs', '£', [0, 5000, 50, [50, 10, 5]], 'Conveyancing and searches'],
      ['survey', 'Survey', '£', [0, 2000, 50, [50, 10, 5]], 'A survey or valuation on top of the lender’s'],
      ['fees', 'Mortgage fees', '£', [0, 3000, 50, [50, 10, 5]], 'Arrangement and broker fees paid up front'],
      ['other', 'Other costs', '£', [0, 10000, 50, [50, 10, 5]], 'Removals and anything else you pay when you buy']]],
    ['The mortgage', [['rate', 'Interest rate', '%', [0, 10, 0.05, [0.05, 0.01, 0.01]], 'A year, fixed or variable'],
      ['term', 'Term', 'years', [5, 40, 1, [1, 1, 1]], 'How long you take to pay it back']]]];
  function homeFigures() { var hm = Object.assign({}, HOME_START, load(HOME_KEY, {})); if (!hm.region) hm.region = Calc.taxSetting().region || 'eng'; return hm; }
  function renderHome() {
    var box = $('v-buy'); box.innerHTML = ''; box.className = 'u9 hb';
    var R = [], hm = homeFigures(), refresh = function () { var r = Calc.homeBuy(hm); R.forEach(function (f) { f(r); }); };
    var save = function (k, v) { hm[k] = v; store(HOME_KEY, hm); refresh(); };
    // pinned: the money you need, what you borrow, and a bar of the two
    var pin = h('div', 'pin u9-pin'), head = h('div', 'pin-head'), back = h('button', 'pin-back'), reset = h('button', 'u9-clear', 'Start again');
    back.type = 'button'; reset.type = 'button'; back.setAttribute('aria-label', 'Back');
    back.appendChild(h('span', 'chev', '‹')); back.appendChild(h('span', 'pin-title', 'Buying a home')); back.onclick = goBack;
    reset.onclick = function () { store(HOME_KEY, {}); renderHome(); };
    head.appendChild(back); head.appendChild(reset); pin.appendChild(head);
    pin.appendChild(h('div', 'pin-eye', 'Money you need'));
    var row = h('div', 'pin-row'), own = h('div', 'pin-fig fig good'), side = h('div', 'pin-side'), loan = h('div', 'pin-side-fig fig hb-loan'), loanCap = h('div', 'pin-side-cap');
    side.appendChild(loan); side.appendChild(loanCap); row.appendChild(own); row.appendChild(side); pin.appendChild(row);
    var bar = h('div', 'fund11-bar hb-bar'), bOwn = h('i', 'fund11-seg k-own'), bLoan = h('i', 'fund11-seg k-loan'); bar.appendChild(bOwn); bar.appendChild(bLoan); pin.appendChild(bar);
    var cap = h('div', 'hb-cap'); pin.appendChild(cap); box.appendChild(pin);
    R.push(function (r) {
      own.textContent = money(r.own); loan.textContent = money(r.loan); loanCap.textContent = 'Mortgage · ' + (Math.round(r.ltv * 10) / 10) + '% of the price';
      var all = r.own + r.loan || 1; bOwn.style.width = (r.own / all * 100).toFixed(2) + '%'; bLoan.style.width = (r.loan / all * 100).toFixed(2) + '%';
      bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', 'From you ' + money(r.own) + ', borrowed ' + money(r.loan));
      cap.textContent = 'Total to buy ' + money(r.total) + ': ' + money(r.own) + ' from your own money, ' + money(r.loan) + ' borrowed.';
    });
    // who is buying and where (stamp duty depends on both)
    box.appendChild(h('p', 'lg-h', 'Who’s buying'));
    var who = h('section', 'u9-card hb-who');
    var seg = function (label, key, opts) {
      var q = h('div', 'ab10-q'), sg = h('div', 'ab10-seg n' + opts.length); sg.setAttribute('role', 'group'); sg.setAttribute('aria-label', label);
      q.appendChild(h('div', 'ab10-l', label));
      opts.forEach(function (o) {
        var b = h('button', '', o[1]); b.type = 'button';
        b.onclick = function () { save(key, o[0]); [].forEach.call(sg.children, function (x) { x.setAttribute('aria-pressed', x === b); }); };
        b.setAttribute('aria-pressed', hm[key] === o[0]); sg.appendChild(b);
      });
      q.appendChild(sg); who.appendChild(q); return q;
    };
    seg('I am', 'buyer', [['ftb', 'First-time buyer'], ['main', 'Moving home'], ['add', 'Second home']]);
    seg('The home is in', 'region', [['eng', 'England & NI'], ['sco', 'Scotland'], ['wal', 'Wales']]);
    var sdRow = h('div', 'hb-sd'), sdTxt = h('span'), sdVal = h('b', 'fig'); sdRow.appendChild(sdTxt); sdRow.appendChild(sdVal); who.appendChild(sdRow);
    var sdNote = h('p', 'hb-note'); who.appendChild(sdNote);
    R.push(function (r) {
      var t = Calc.taxLabel({ region: hm.region, buyer: hm.buyer });
      sdTxt.textContent = t.tax === 'SDLT' ? 'Stamp duty' : t.tax === 'LBTT' ? 'LBTT (Scotland’s stamp duty)' : 'LTT (Wales’s stamp duty)'; sdVal.textContent = money(r.sdlt);
      sdNote.textContent = hm.buyer === 'ftb' && hm.region === 'wal' ? 'Wales has no first-time buyer relief: worked out as a main home.'
        : hm.buyer === 'add' ? 'A second home pays the higher rates.' : 'Rates as at October 2026. Your conveyancer confirms the final figure.';
    });
    box.appendChild(who);
    // the figures, each typed or slid, as on My usual figures
    HOME_FIELDS.forEach(function (g) {
      box.appendChild(h('p', 'lg-h', g[0]));
      var card = h('section', 'u9-card');
      g[1].forEach(function (f) {
        var id = f[0], unit = f[2], rr = f[3], field = h('div', 'u9-field');
        var show = function (v) { return unit === '£' ? Math.round(v).toLocaleString('en-GB') : String(Number(Number(v).toFixed(2))); };
        var top = h('div', 'u9-top'), txt = h('span', 'u9-txt'), lab = h('label', '', f[1]); lab.setAttribute('for', 'hb-' + id); txt.appendChild(lab);
        var help = h('small', '', f[4]); txt.appendChild(help);
        var val = h('span', 'u9-val'), input = h('input'); input.id = 'hb-' + id; input.setAttribute('inputmode', 'decimal'); input.setAttribute('autocomplete', 'off');
        input.addEventListener('focus', function () { setTimeout(function () { try { input.select(); } catch (e) {} }, 0); });
        input.addEventListener('input', function () { var raw = input.value.replace(/[^0-9.]/g, ''); save(id, raw === '' ? 0 : Number(raw)); });
        input.addEventListener('blur', function () { input.value = show(num(hm[id])); });
        if (unit === '£') val.appendChild(h('span', 'u', '£')); val.appendChild(input); if (unit !== '£') val.appendChild(h('span', 'u', unit === '%' ? '%' : ' ' + unit));
        top.appendChild(txt); top.appendChild(val); field.appendChild(top);
        var o = { label: f[1], get: function () { return num(hm[id]); }, set: function (v) { save(id, Number(Number(v).toFixed(2))); }, min: rr[0], max: function () { return Math.max(rr[1], num(hm[id])); },
          step: rr[2], levels: rr[3], snaps: function () { return [HOME_START[id]]; }, bubble: function (v) { return (unit === '£' ? '£' : '') + show(v) + (unit === '%' ? '%' : unit === 'years' ? ' years' : ''); } };
        var l2 = h('div', 'lg-l2'), sl = scrubber(o); l2.appendChild(nudge(-1, o, 'u9n')); l2.appendChild(sl); l2.appendChild(nudge(1, o, 'u9n')); field.appendChild(l2);
        card.appendChild(field);
        R.push(function (r) {
          if (document.activeElement !== input) input.value = show(num(hm[id])); sl._sync();
          if (id === 'depositPct') help.textContent = '= ' + money(r.deposit) + ' of the price';
        });
      });
      // the mortgage card also says what it costs each month and in all
      if (g[0] === 'The mortgage') {
        var mt = h('div', 'fund11-mt hb-mt'), tileM = function (lab) { var t = h('div', 'fund11-mtile'), v = h('b', 'fig'), s = h('small'); t.appendChild(h('span', '', lab)); t.appendChild(v); t.appendChild(s); mt.appendChild(t); return { v: v, s: s }; };
        var tm = tileM('Monthly repayment'), tt = tileM('Total interest'); card.appendChild(mt);
        var mNote = h('p', 'hb-note'); card.appendChild(mNote);
        R.push(function (r) {
          tm.v.textContent = money(r.monthly); tm.v.appendChild(h('span', 'mo', ' /mo')); tm.s.textContent = 'On ' + money(r.loan) + ' over ' + num(hm.term) + ' years';
          tt.v.textContent = money(r.interest); tt.s.textContent = money(r.totalRepaid) + ' repaid in all';
          mNote.textContent = 'A repayment mortgage: each payment covers the interest and pays some of the loan off.';
        });
      }
      box.appendChild(card);
    });
    // the breakdown that adds up
    box.appendChild(h('p', 'lg-h', 'What you pay, what you borrow'));
    var bd = h('section', 'lg-card hb-bd'), rows = h('div', 'fund11-rows'); bd.appendChild(rows); box.appendChild(bd);
    R.push(function (r) {
      rows.innerHTML = '';
      var line = function (label, value, cls) { var x = h('div', 'fund11-row' + (cls ? ' ' + cls : '')); x.appendChild(h('span', '', label)); x.appendChild(h('b', 'fig', value)); rows.appendChild(x); };
      line('Purchase price', money(r.price));
      r.parts.forEach(function (p) { if (p.key !== 'deposit' && (p.value > 0 || p.key === 'sdlt')) line(p.label, money(p.value)); });
      line('Total to buy', money(r.total), 'f-sum');
      line('Less: Mortgage (' + (Math.round(r.ltv * 10) / 10) + '% of the price)', '−' + money(r.loan), 'f-less');
      line('From your own money', money(r.own), 'f-own');
      rows.appendChild(h('p', 'fund11-note', 'Your own money is the ' + num(hm.depositPct) + '% deposit (' + money(r.deposit) + ') plus every cost above the price.'));
    });
    box.appendChild(h('p', 'u9-note', 'Starting figures are typical examples: change them to yours. Kept on this phone. Estimates only, not financial or legal advice.'));
    refresh();
  }
  function renderUsual() {
    var box = $('v-usual'); box.innerHTML = ''; box.className = 'u9';
    var R = [], refresh = function () { R.forEach(function (f) { f(); }); };
    var save = function (id, v) {
      if (v === '' || v == null) delete usual[id]; else usual[id] = String(v);
      var twin = id === 'ltv' ? 'depositPct' : id === 'depositPct' ? 'ltv' : null;    // linked (Ashley, 15 Oct 2026)
      if (twin) { if (v === '' || v == null) delete usual[twin]; else usual[twin] = String(Number((100 - Number(v)).toFixed(2))); }
      store(USUAL_KEY, usual); refresh();
    };
    // the pinned header card
    var pin = h('div', 'pin u9-pin'), head = h('div', 'pin-head'), back = h('button', 'pin-back'), clear = h('button', 'u9-clear', 'Clear all');
    back.type = 'button'; clear.type = 'button'; back.setAttribute('aria-label', 'Back');
    back.appendChild(h('span', 'chev', '‹')); back.appendChild(h('span', 'pin-title', 'My usual figures')); back.onclick = goBack;
    clear.onclick = function () { usual = {}; store(USUAL_KEY, usual); refresh(); };
    head.appendChild(back); head.appendChild(clear); pin.appendChild(head);
    pin.appendChild(h('div', 'u9-lede', 'Set these once and every new deal starts with them. A figure you type on a deal still wins for that deal.'));
    var count = h('span', 'u9-count'); pin.appendChild(count); box.appendChild(pin);
    R.push(function () { var n = usualCount(); clear.hidden = !n; count.textContent = n ? n + ' of ' + USUAL_IDS.length + ' figures are yours' : 'All figures are spreadsheet examples'; count.classList.toggle('on', !!n); });
    USUAL_FIELDS.forEach(function (g) {
      box.appendChild(h('p', 'lg-h', g[0]));
      var card = h('section', 'u9-card');
      g[1].forEach(function (f) {
        var id = f[0], rr = USUAL_RANGE[id], unit = f[2], ex = usualExample(id), field = h('div', 'u9-field');
        var cur = function () { return usualSet(id) ? num(usual[id]) : ex; };
        var show = function (v) { return unit === '£' ? Math.round(v).toLocaleString('en-GB') : String(Number(Number(v).toFixed(2))); };
        var top = h('div', 'u9-top'), txt = h('span', 'u9-txt'), lab = h('label', '', f[1]); lab.setAttribute('for', 'u-' + id); txt.appendChild(lab); txt.appendChild(h('small', '', f[3]));
        var val = h('span', 'u9-val'), input = h('input'); input.id = 'u-' + id; input.setAttribute('inputmode', 'decimal'); input.setAttribute('autocomplete', 'off');
        input.addEventListener('focus', function () { setTimeout(function () { try { input.select(); } catch (e) {} }, 0); });
        input.addEventListener('input', function () { var raw = input.value.replace(/[^0-9.]/g, ''); save(id, raw === '' ? '' : raw); });   // an empty box goes back to the example
        input.addEventListener('blur', function () { input.value = show(cur()); });
        if (unit === '£') val.appendChild(h('span', 'u', '£')); val.appendChild(input); if (unit === '%') val.appendChild(h('span', 'u', '%'));
        top.appendChild(txt); top.appendChild(val); field.appendChild(top);
        var o = { label: f[1], get: cur, set: function (v) { save(id, Number(Number(v).toFixed(2))); }, min: rr[0], max: function () { return Math.max(rr[1], cur()); }, step: rr[2], levels: rr[3],
          snaps: function () { return [ex]; }, bubble: function (v) { return (unit === '£' ? '£' : '') + show(v) + (unit === '%' ? '%' : ''); } };
        var l2 = h('div', 'lg-l2'), sl = scrubber(o); l2.appendChild(nudge(-1, o, 'u9n')); l2.appendChild(sl); l2.appendChild(nudge(1, o, 'u9n')); field.appendChild(l2);
        var foot = h('div', 'u9-foot'), tag = h('span', 'u9-tag'), reset = h('button', 'u9-reset'); reset.type = 'button';
        reset.onclick = function () { save(id, ''); };
        foot.appendChild(tag); foot.appendChild(reset); field.appendChild(foot); card.appendChild(field);
        R.push(function () {
          var on = usualSet(id);
          if (document.activeElement !== input) input.value = show(cur());
          input.classList.toggle('ex', !on); sl.classList.toggle('ex', !on); sl._sync();
          tag.textContent = on ? 'Yours' : BRIDGE_IDS.indexOf(id) >= 0 ? 'Example figure' : 'Example from the spreadsheet'; tag.classList.toggle('on', on);
          reset.hidden = !on; reset.textContent = 'Example ' + (unit === '£' ? money(ex) : show(ex) + '%') + ' ↺';
        });
      });
      box.appendChild(card);
    });
    box.appendChild(h('p', 'u9-note', 'Deals you have already saved keep the figures they were saved with.'));
    refresh();
  }

  // ---- Redraw the screen in place (after targets or the tax setting change), keeping the scroll position ----
  function redraw() { var y = window.scrollY; route(); window.scrollTo(0, y); }

  // ---- The stamp duty block: the amount, the basis, and (tapped) where the property is and who is buying ----------
  var taxOpen = false;
  var TAX_NOTES = {
    eng: { add: 'SDLT with the 5% surcharge on the whole price for additional homes (none under £40,000).', main: 'Standard SDLT rates for a home you will live in.', ftb: 'First-time buyer relief: nothing to pay up to £300,000, then 5% to £500,000. No relief above £500,000.' },
    sco: { add: 'LBTT plus the 8% Additional Dwelling Supplement on the whole price (none under £40,000).', main: 'Standard LBTT rates for a home you will live in.', ftb: 'LBTT with the first-time buyer nil band up to £175,000.' },
    wal: { add: 'LTT higher rates for additional homes (none under £40,000).', main: 'Standard LTT rates for a home you will live in.' } };
  function taxBlock(sdVal) {
    var wrap = h('div', 'tax-block'), head = h('button', 'tax-head'), left = h('span', 'tax-l'), sum = h('small'), right = h('span', 'tax-r'), chev = h('span', 'tax-chev');
    head.type = 'button'; left.appendChild(h('b', '', 'Stamp duty')); left.appendChild(sum); right.appendChild(sdVal); right.appendChild(chev);
    head.appendChild(left); head.appendChild(right); wrap.appendChild(head);
    var body = h('div', 'tax-body'); wrap.appendChild(body);
    function draw() {
      var t = Calc.taxSetting(), lab = Calc.taxLabel();
      sum.textContent = lab.tax + ' · ' + lab.place + ' · ' + lab.buyer; chev.textContent = taxOpen ? 'Done' : 'Change';
      head.setAttribute('aria-expanded', taxOpen); body.hidden = !taxOpen; body.innerHTML = '';
      if (!taxOpen) return;
      body.appendChild(h('div', 'tax-q', 'Where is the property?'));
      var regs = h('div', 'segmented tax-seg');
      [['eng', 'England & NI'], ['sco', 'Scotland'], ['wal', 'Wales']].forEach(function (r) {
        var b = h('button', '', r[1]); b.type = 'button'; b.setAttribute('aria-pressed', t.region === r[0]);
        b.onclick = function () { setTax({ region: r[0], buyer: load(TAX_STORE, {}).buyer || t.buyer }); }; regs.appendChild(b);
      });
      body.appendChild(regs);
      body.appendChild(h('div', 'tax-q', 'Who is buying?'));
      var buyers = h('div', 'tax-buyers'), wanted = load(TAX_STORE, {}).buyer || t.buyer;
      [['add', 'Additional property'], ['main', 'Main home'], ['ftb', 'First-time buyer']].forEach(function (k) {
        var dis = k[0] === 'ftb' && t.region === 'wal', b = h('button', '', k[1]); b.type = 'button'; b.disabled = dis;
        b.setAttribute('aria-pressed', !dis && t.buyer === k[0]);
        b.onclick = function () { if (!dis) setTax({ region: t.region, buyer: k[0] }); }; buyers.appendChild(b);
      });
      body.appendChild(buyers);
      body.appendChild(h('p', 'tax-note', TAX_NOTES[t.region][t.buyer] + (t.region === 'wal' ? ' Wales has no first-time buyer relief.' : '') + (t.region === 'wal' && wanted === 'ftb' ? ' Worked out as a main home.' : '')));
      body.appendChild(h('p', 'tax-rates', 'Rates as at October 2026. Your conveyancer confirms the final figure.'));
    }
    // The choice is kept as asked (a first-time buyer stays one), and calc.js works out what it means for that place.
    function setTax(t) { store(TAX_STORE, t); Calc.setTax(t); draw(); refreshLedger(); }
    head.onclick = function () { taxOpen = !taxOpen; draw(); };
    draw(); return wrap;
  }

  // ---- Footer under the Calculator: the disclaimer, the privacy policy and the targets ----
  function legalFooter(check) {
    var f = h('div', 'legal-foot'); f.appendChild(document.createTextNode('Estimates only, not financial, tax or legal advice. Results depend on the figures you enter. ' + (check || 'Check them with a qualified adviser before you buy.')));
    var row = h('div', 'legal-links'), pp = h('button', '', 'Privacy policy'), yt = h('button', '', 'Your targets');
    pp.type = 'button'; yt.type = 'button'; pp.onclick = openPrivacy; yt.onclick = openTargets; row.appendChild(pp); row.appendChild(yt); f.appendChild(row);
    return f;
  }

  // ---- Bottom sheets: your targets, the privacy policy (drawn in the settings sheet's place) ----
  function openSheet(fill) {
    var sheet = $('settings-sheet'); sheet.innerHTML = ''; sheet.className = 'sheet big-sheet';
    sheet.appendChild(h('div', 'grab'));
    fill(sheet); $('settings-overlay').hidden = false; sheet.hidden = false;
  }
  function sheetHead(sheet, title, btn, quiet) {
    var hd = h('div', 'bs-head'), done = h('button', 'bs-done' + (quiet ? ' quiet' : ''), btn); done.type = 'button'; done.onclick = closeSettings;
    hd.appendChild(h('h2', '', title)); hd.appendChild(done); sheet.appendChild(hd);
  }
  var TARGET_ROWS = [['flip', 'Flip margin', '%', 1, 'Profit as a share of end value'], ['monthly', 'Monthly profit', '£', 50, 'BTL, HMO and SA, after all costs'],
    ['roi', 'ROI on cash left in', '%', 5, 'Yearly profit ÷ cash left in'], ['payback', 'Money back within', 'mo', 1, 'Amber up to ' + Calc.PAYBACK_OK + ' months']];
  function openTargets() {
    openSheet(function (sheet) {
      sheetHead(sheet, 'Your targets', 'Done');
      sheet.appendChild(h('p', 'bs-intro', 'The verdict, the colours and every ✓ / ✗ use these. They start from the app’s figures; change them to suit how you invest.'));
      var list = h('div', 'tg-list'), foot = h('div', 'tg-foot'), back = h('button', 'tg-back'); back.type = 'button';
      var D = Calc.defaultTargets(), inputs = {}, hints = [];
      function save(t) { t = Calc.setTargets(t); store(TARGETS_STORE, t); sync(t); redraw(); }
      function sync(t) {
        Object.keys(inputs).forEach(function (k) { if (document.activeElement !== inputs[k]) inputs[k].value = String(t[k]); });
        var changed = Object.keys(D).some(function (k) { return t[k] !== D[k]; });
        hints.forEach(function (f) { f(); });   // e.g. the flip row: amber from (target - 5)%
        back.hidden = !changed; back.textContent = 'Back to ' + D.flip + '% · £' + D.monthly + ' · ' + D.roi + '% · ' + D.payback + ' mo';
      }
      TARGET_ROWS.forEach(function (r) {
        var k = r[0], row = h('div', 'tg-row'), txt = h('span', 'tg-txt'), ctl = h('span', 'tg-ctl'), val = h('span', 'tg-val');
        var lab = h('label', '', r[1]), hint = h('small', '', r[4]); lab.setAttribute('for', 'tg-' + k); txt.appendChild(lab); txt.appendChild(hint);
        if (k === 'flip') hints.push(function () { hint.textContent = r[4] + ' · amber from ' + flipOkPct(); });
        var inp = h('input'); inp.id = 'tg-' + k; inp.setAttribute('inputmode', 'decimal'); inp.setAttribute('autocomplete', 'off'); inputs[k] = inp;
        inp.addEventListener('focus', function () { setTimeout(function () { try { inp.select(); } catch (e) {} }, 0); });
        inp.addEventListener('input', function () { var raw = inp.value.replace(/[^0-9.]/g, ''); if (raw !== inp.value) inp.value = raw; if (raw !== '' && raw !== '.') { var t = Calc.targets(); t[k] = Number(raw); save(t); } });
        inp.addEventListener('blur', function () { sync(Calc.targets()); });
        var step = function (d) { return function () { var t = Calc.targets(); t[k] = Math.round((t[k] + d * r[3]) * 100) / 100; save(t); }; };
        var minus = h('button', 'nudge sm', '−'), plus = h('button', 'nudge sm', '+'); minus.type = plus.type = 'button';
        minus.setAttribute('aria-label', 'Less: ' + r[1]); plus.setAttribute('aria-label', 'More: ' + r[1]); minus.onclick = step(-1); plus.onclick = step(1);
        if (r[2] === '£') val.appendChild(h('span', 'u', '£')); val.appendChild(inp); if (r[2] !== '£') val.appendChild(h('span', 'u', r[2] === 'mo' ? ' mo' : '%'));
        ctl.appendChild(minus); ctl.appendChild(val); ctl.appendChild(plus); row.appendChild(txt); row.appendChild(ctl); list.appendChild(row);
      });
      sheet.appendChild(list);
      foot.appendChild(h('span', '', 'Saved on this phone')); foot.appendChild(back); sheet.appendChild(foot);
      back.onclick = function () { save(Calc.defaultTargets()); };
      sync(Calc.targets());
    });
  }
  function openPrivacy() {
    openSheet(function (sheet) {
      sheetHead(sheet, 'Privacy policy', 'Close');
      sheet.appendChild(h('div', 'bs-date', 'Last updated ' + PRIVACY.updated));
      PRIVACY.sections.forEach(function (sec) { sheet.appendChild(h('h3', 'bs-h', sec[0])); sheet.appendChild(h('p', 'bs-p', sec[1])); });
    });
  }
  // The privacy policy. The same words are on the standalone privacy page; keep the two the same (test-app.js checks).
  // It describes only what this app does: no account, no server of its own, no tracking.
  var PRIVACY = { updated: '7 October 2026', sections: [
    ['What stays on your phone', 'Your deal figures, targets, stamp duty settings, saved deals and notes are stored only on this phone, in your browser. They are not sent to us.'],
    ['What we don’t collect', 'No account, no name or email address, no advertising or tracking cookies, no analytics. We never sell or share data.'],
    ['Loading the app', 'The app’s files are delivered by our hosting provider. Like any website, it may briefly log your IP address and device type to keep the service running and secure.'],
    ['Sharing a report', 'When you download or share a PDF report, your phone creates it on the phone and you choose where it goes.'],
    ['Deal packs (for sourcers)', 'A deal pack’s branding, logo, templates and photos are kept on this phone. A deal pack link carries the pack’s words and figures inside the link itself (never the photos or logo), so anyone who has the link can read them; nothing is stored on a server. When a client reserves, their own phone sends you a text, WhatsApp message or email; we never see it.'],
    ['Your choices', 'Clear everything at any time by clearing this site’s data in your browser settings, or by uninstalling the app.'],
    ['Contact', '[CONTACT EMAIL TO BE ADDED BEFORE LAUNCH]']] };

  // ---- Settings sheet: theme, explanations, replay onboarding --------------------------------------------
  function closeSettings() { $('settings-overlay').hidden = true; $('settings-sheet').hidden = true; }
  // ---- Settings (design 9a, 7 Oct 2026): the targets sheet's shell (grab, title, Done), then cards: Appearance (three
  // themes), Explanations, Your figures (links), the setup questions and privacy, and a short footer. Same stores.
  function renderSettings() {
    var sheet = $('settings-sheet'); sheet.innerHTML = ''; sheet.className = 'sheet big-sheet st9';
    sheet.appendChild(h('div', 'grab')); sheetHead(sheet, 'Settings', 'Done');
    var body = h('div', 'st9-body'); sheet.appendChild(body);
    var label = function (t) { body.appendChild(h('p', 'st9-label', t)); };
    var card = function () { var c = h('div', 'st9-card'); body.appendChild(c); return c; };
    // About you (design 10d): both setup answers, saved and applied as soon as they are tapped (lists re-ordered, client
    // report buttons shown or hidden). The open calculator is not re-routed; Explanations are left as they are.
    label('About you');
    var ab = card(); ab.classList.add('ab10');
    var per = load(PERSONA, '') || 'invest', let0 = load(LETTING, '') || 'unsure';
    var question = function (lbl, opts, cur, key, note) {
      var q = h('div', 'ab10-q'), seg = h('div', 'ab10-seg n' + opts.length); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', lbl);
      q.appendChild(h('div', 'ab10-l', lbl));
      opts.forEach(function (o) { var b = h('button', '', o[1]); b.type = 'button'; b.setAttribute('aria-pressed', cur === o[0]); b.onclick = function () { store(key, o[0]); renderSettings(); redraw(); }; seg.appendChild(b); });
      q.appendChild(seg); q.appendChild(h('p', 'ab10-n', note)); ab.appendChild(q);
    };
    question('I use it as', [['new', 'New'], ['invest', 'Investor'], ['source', 'Sourcer']], per, PERSONA, Prefs.does(per).join(' · ') + '.');
    question('I usually let', [['single', 'BTL'], ['hmo', 'HMO'], ['sa', 'SA'], ['unsure', 'Unsure']], let0, LETTING, Prefs.letNote(let0));
    var link = function (c, title, sub, go, mark) {
      var b = h('button', 'st9-row st9-link'), tt = h('span', 'st9-txt'); b.type = 'button';
      tt.appendChild(h('b', '', title)); if (sub) tt.appendChild(h('small', '', sub)); b.appendChild(tt);
      b.appendChild(h('span', mark ? 'st9-mark' : 'st9-chev', mark || '›')); b.onclick = go; c.appendChild(b);
    };
    if (clientReportsOn()) {                                                              // sourcers: straight under About you
      var src = card();
      link(src, 'Deal pack', Pack.hasTemplates() ? 'Templates and branding' : 'Set up your branded pack', function () { if (Pack.hasTemplates()) Pack.openTemplates(false); else { closeSettings(); Pack.openSetup(false); } });
      src.lastChild.querySelector('b').appendChild(Pack.pro('in'));
    }
    label('Appearance');
    var look = card();
    [['dark', 'Dark', 'Deep green, light ink.'], ['light', 'Light', 'Cream paper, dark ink.'], ['system', 'Match my phone', 'Follows your phone’s setting.']].forEach(function (t) {
      var row = h('button', 'st9-row st9-theme'); row.type = 'button'; row.setAttribute('aria-pressed', theme() === t[0]);
      row.appendChild(h('span', 'st9-swatch sw-' + t[0]));
      var tt = h('span', 'st9-txt'); tt.appendChild(h('b', '', t[1])); tt.appendChild(h('small', '', t[2])); row.appendChild(tt);
      var radio = h('span', 'st9-radio'); radio.appendChild(h('i')); row.appendChild(radio);
      row.onclick = function () { store(THEME, t[0]); applyTheme(); renderSettings(); };
      look.appendChild(row);
    });
    var expCard = card(); expCard.classList.add('st9-exp');
    var et = h('span', 'st9-txt'); et.appendChild(h('b', '', 'Explanations')); et.appendChild(h('small', '', 'Plain-English sentences next to results.')); expCard.appendChild(et);
    var sw = h('button', 'st9-switch'); sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', explanationsOn()); sw.setAttribute('aria-label', 'Explanations'); sw.appendChild(h('i'));
    sw.onclick = function () { store(EXPLAIN, !explanationsOn()); renderSettings(); if (current) update(); };
    expCard.appendChild(sw);
    label('Your figures');
    var yours = card(), n = usualCount();
    link(yours, 'Your targets', 'Monthly profit, ROI, money back, flip margin', openTargets);
    link(yours, 'My usual figures', n ? n + ' of ' + USUAL_IDS.length + ' set, used on every new deal' : 'Using the spreadsheet examples', function () { closeSettings(); location.hash = '#usual'; });
    var more = card();
    link(more, 'Privacy policy', '', openPrivacy, '›');
    body.appendChild(h('p', 'st9-foot', 'Estimates only, not financial, tax or legal advice. Your figures, targets and saved deals stay on this phone.'));
  }
  function openSettings() { renderSettings(); $('settings-overlay').hidden = false; $('settings-sheet').hidden = false; }
  $('gear').onclick = openSettings;
  $('settings-overlay').onclick = closeSettings;

  // ---- routing: (empty = calculator)  #calculators  #saved  #saved-compare  #usual  #pack...  #c/<id> ---------------
  var curHash = null, prevHash = null, prevHashSeen = null, opening = true;   // opening: launch, or the Calculator tab just tapped
  function goBack() {
    var hash = location.hash;
    // Back returns to wherever this screen was opened from (the calculator, a saved deal), not always to the Calculator.
    // Saved compare always goes back to Saved; anything else to where it was opened from (never a removed screen).
    if (hash === '#saved-compare') { location.hash = '#saved'; return; }
    location.hash = prevHash != null && prevHash !== hash && !GONE[prevHash] ? prevHash : '';
  }
  // Removed 7 Oct 2026 (the deal pack replaces them): old links land somewhere useful, without a Back step to them.
  var GONE = { '#compare': '#calculators', '#report': '#saved', '#bridge': '#c/brr', '#c/bridging': '#c/brr' };   // 14 Oct 2026: bridging is in How you'll pay
  function route() {
    if (GONE[location.hash]) { history.replaceState(null, '', location.pathname + location.search + GONE[location.hash]); }
    var hash = location.hash, m = /^#c\/(\w+)$/.exec(hash), c = m && stratByKey(m[1]);
    if (m && !c && (m[1] === 'hmobrr' || m[1] === 'sabrr')) { goCalc(m[1]); return; }          // old links to the BRR calculators
    if (m && !c && m[1] === 'flip') { location.hash = '#c/brr'; return; }                      // Flip is part of the primary screen now
    if (hash !== curHash) { prevHash = curHash; curHash = hash; }
    var navigated = hash !== prevHashSeen; prevHashSeen = hash;
    if (c) { calcKey = c.key; store(STRAT_KEY, calcKey); }
    else if (navigated && opening && (hash === '' || hash === '#calculators')) openPreferred();   // no calculator in the address: your letting type's
    opening = false;                                                  // Back (from usual figures, buying a home...) keeps the way out you were on
    var PACK_VIEWS = { '#pack': 'pack', '#pack-setup': 'packsetup', '#pack-brand': 'packbrand', '#pack-preview': 'packprev' };
    if (PACK_VIEWS[hash] && !clientReportsOn()) { location.hash = '#calculators'; return; }     // the deal pack is for sourcers
    var view = c ? 'home' : hash === '#saved' ? 'saved' : hash === '#saved-compare' ? 'scompare' : hash === '#usual' ? 'usual' : hash === '#home' ? 'buy' : PACK_VIEWS[hash] || 'home';
    var packView = /^pack/.test(view), setupView = view === 'packsetup' || view === 'packbrand';
    $('v-home').hidden = view !== 'home'; $('v-saved').hidden = view !== 'saved';
    $('v-scompare').hidden = view !== 'scompare'; $('v-usual').hidden = view !== 'usual'; $('v-buy').hidden = view !== 'buy'; $('v-pack').hidden = !packView;
    if (view === 'scompare') renderSavedCompare();
    if (view === 'usual') renderUsual();
    if (view === 'buy') renderHome();
    if (packView) Pack.render(view, $('v-pack'));
    if (view !== 'home') document.body.classList.toggle('ledger', view === 'usual' || view === 'buy' || packView);  // usual figures, deal pack: the Calculator's look
    document.body.classList.toggle('pk-setup', setupView);
    var overlayView = view === 'scompare';
    $('tabs').hidden = overlayView || setupView; $('back').hidden = !overlayView; $('sticky-bar').hidden = view !== 'home';
    document.body.classList.toggle('has-tabs', !overlayView && !setupView);
    document.body.classList.toggle('has-bar', view === 'home');
    $('t-home').setAttribute('aria-selected', view === 'home' || view === 'usual' || view === 'buy'); $('t-saved').setAttribute('aria-selected', view === 'saved' || packView);
    $('title').textContent = view === 'scompare' ? 'Compare' : 'BRR Calculator';
    if (view === 'saved') renderDeals();
    if (view === 'home') renderCalculator();
    window.scrollTo(0, 0);
  }
  var Pack = PackUI({ h: h, load: load, store: store, money: money, goBack: goBack, redraw: redraw, openSheet: openSheet, sheetHead: sheetHead, closeSettings: closeSettings,
    getDeals: getDeals, saveDeals: function (list) { store(DEALS, list); }, targets: function () { return Calc.targets(); },
    ledger: function () { return Calc.ledger(eff(deal), fundMode); }, currentLet: function () { return brrLet; },
    calcOf: function (id) { var c = Calc.find(id), s = Calc.stateFor(c, id === 'r2rsa' ? r2rEff(id) : eff(deal)); return { v: c.compute(s).v, s: s }; },
    openStrategy: function (st) {                                       // "Edit in calculator ›": the screen the deal was saved from
      var to = st.kind === 'flip' || st.kind === 'brr' ? '#c/brr' : '#c/' + st.calc;
      if (to === '#c/brr') setLet(st.kind === 'flip' ? 'none' : st.exit);
      if (location.hash === to) route(); else location.hash = to;
    },
    loadDeal: loadSaved });
  $('back').onclick = goBack;
  $('t-home').onclick = function () { opening = true; location.hash = '#calculators'; };
  $('t-saved').onclick = function () { location.hash = '#saved'; };
  window.addEventListener('hashchange', function () { closeSettings(); route(); });   // a sheet left open never covers the next screen (the phone's Back)

  applyTheme();
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  route();
  if (!load(ONBOARDED, false)) startOnboarding();
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () {});
})();
