// Saved deals and Compare: a deal saved on the main screen keeps its way out (Flip, BRR to BTL / HMO / SA) and its funding,
// so its card, the comparison and the PDF give the Calculator's own answer (Dec 2026: before, a bridged deal's card left the
// bridge out). Also the option switches, the other calculators' way in, Back, and light-theme contrast.
// The browser part needs Playwright (skipped without it). Run: node test-saved.js
const Calc = require('./calc.js'), Pdf = require('./pdf.js');
let fails = 0; const ok = (n, c, x) => { console.log((c ? 'ok:   ' : 'FAIL: ') + n + (c ? '' : ' ' + (x === undefined ? '' : x))); if (!c) fails++; };
const D = { endValue: 230000, purchasePrice: 125000, refurb: 30000, legal: 1500 };
const main = (letting, fund, data) => ({ id: letting + fund, name: letting + ' ' + fund, calc: Calc.BRR_LETTING[letting], view: 'brr', mode: 'buy', letting, fund, bridge: fund === 'bridge', data: data || D });
// ---- one saved deal's answer = the ledger's, for every way out and every funding ----
for (const e of ['btl', 'hmo', 'sa']) for (const f of ['cash', 'mortgage', 'bridge']) {
  const r = Calc.savedRow(main(e, f)), v = Calc.ledger(D, f).exits[e].v;
  ok('saved ' + e + ' / ' + f + ': ROI, cash left in, monthly and money in are the Calculator’s', r.roi === v.roi && r.cashLeft === v.cashLeft && r.monthly === v.monthly && r.moneyIn === v.totalIn && r.breakeven === v.breakeven && r.refinance && r.calcName === Calc.EXIT_NAMES[e] && r.fund === f, JSON.stringify(r));
}
const br = Calc.savedRow(main('btl', 'bridge')), plain = Calc.savedRow(main('btl', 'cash'));
ok('a bridged deal shows the £3,033 it leaves in, not "no cash left in"', Math.round(br.cashLeft) === 3033 && typeof br.roi === 'number' && /^∞/.test(plain.roi), JSON.stringify([br.cashLeft, br.roi, plain.roi]));
for (const f of ['cash', 'mortgage', 'bridge']) { const r = Calc.savedRow(main('none', f)), v = Calc.ledger(D, f).exits.none.v;
  ok('saved flip / ' + f + ': profit, margin and return on money in, and no monthly profit', r.profit === v.profit && r.margin === v.margin && r.roi === v.flipRoi && r.monthly === null && r.cashLeft === null && !r.refinance && r.calcName === 'Flip'); }
ok('the bridge comes off a saved flip’s profit', Calc.savedRow(main('none', 'cash')).profit - Calc.savedRow(main('none', 'bridge')).profit > 12000);
ok('figures not typed are the main screen’s examples (HMO: the shared refurb, not the HMO sheet’s)', Calc.savedRow(main('hmo', 'cash', { endValue: 230000, purchasePrice: 125000 })).cashLeft === Calc.ledger({ endValue: 230000, purchasePrice: 125000 }, 'cash').exits.hmo.v.cashLeft);
ok('older deals: no fund kept = mortgage, or bridging when it was on', Calc.savedFund({}) === 'mortgage' && Calc.savedFund({ bridge: true }) === 'bridge' && Calc.savedFund({ bridge: true, fund: 'cash' }) === 'cash');
ok('older deals: the way out from the calculator they were saved in', Calc.savedExit({ calc: 'hmobrr' }) === 'hmo' && Calc.savedExit({ calc: 'sabrr' }) === 'sa' && Calc.savedExit({ calc: 'flip', view: 'flip' }) === 'none' && Calc.savedExit({ calc: 'flip' }) === 'btl' && Calc.savedExit({ calc: 'btl', letting: 'sa' }) === null && Calc.savedExit({ calc: 'recycle', letting: 'btl' }) === null && Calc.savedExit({ calc: 'gone' }) === 'btl');
ok('a deal with no price or end value is marked as empty', Calc.savedRow(main('btl', 'cash', { endValue: 0, purchasePrice: 0 })).entered === false && br.entered === true);
// ---- R2R SA counts its own units, never the HMO's rooms ----
const sa = (data, mode) => Calc.savedRow({ id: 'x', name: 'x', calc: 'r2rsa', view: 'r2rsa', mode, letting: 'btl', data }).monthly, one = sa({}, 'r2r');
ok('R2R SA: two units earn more than one; an HMO’s rooms on the same deal change nothing', sa({ units: 2 }, 'r2r') > one && sa({ rooms: 4 }, 'r2r') === one && sa({ units: 2, rooms: 4 }, 'r2r') === sa({ units: 2 }, 'r2r'));
ok('R2R SA saved before units existed keeps its rooms', sa({ rooms: 2 }) === sa({ units: 2 }, 'r2r'));
ok('... and running an HMO deal as R2R SA is one unit', Calc.savedRow({ id: 'x', name: 'x', calc: 'hmo', view: 'hmo', data: { rooms: 6 } }, 'r2rsa').monthly === one);
// ---- run every deal as ----
const two = [main('btl', 'cash'), main('sa', 'bridge')];
for (const [k, e] of Object.entries(Calc.AS_EXIT)) ok('run as ' + k + ': every deal on that way out, each with its own funding', Calc.compareDeals(two, k).every((r, i) => r.exit === e && r.moneyIn === Calc.ledger(D, two[i].fund).exits[e].v.totalIn));
ok('every "run as" choice works on every kind of saved deal', Calc.RUN_AS.every(([k, name]) => [main('btl', 'cash'), main('none', 'bridge'), { id: 'r', name: 'r', calc: 'r2rsa', data: {} }, { id: 'h', name: 'h', calc: 'hmo', data: {} }].every(d => { const r = Calc.savedRow(d, k); return r.calcName === name && isFinite(r.moneyIn); })));
ok('the PDF writes "BRR to BTL" (its font has no arrow)', Buffer.from(Pdf.build({ title: 'T', date: 'D', sortLabel: 'ROI', rows: [{ name: 'A', sub: 'BRR → BTL with bridging', roi: '1%', monthly: '-', annual: '-', moneyIn: '£1', extra: 'x' }] })).toString('latin1').includes('BRR to BTL with bridging'));

let pw; try { pw = require('playwright'); } catch (e) { try { pw = require('/opt/node-tools/node_modules/playwright'); } catch (e2) { console.log('skipped the browser part: Playwright is not installed here'); process.exit(fails ? 1 : 0); } }
const http = require('http'), fs = require('fs'), path = require('path');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { const f = path.join(__dirname, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!f.startsWith(__dirname) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
server.listen(0, '127.0.0.1', async () => {
  const BASE = 'http://127.0.0.1:' + server.address().port + '/index.html', b = await pw.chromium.launch(), errs = [];
  const fresh = async (seed, scheme) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: scheme || 'dark' });
    await c.addInitScript(s => { if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', '1'); for (const k in s) localStorage.setItem('deal-analyser:' + k, JSON.stringify(s[k])); }, Object.assign({ onboarded: true }, seed));
    const q = await c.newPage(); q.setDefaultTimeout(5000); q.on('pageerror', e => errs.push(e.message)); return q; };
  const go = async (q, hash) => { await q.goto(BASE + hash); await q.waitForTimeout(200); };
  const day = Date.now(), dl = (id, name, x) => Object.assign({ id, v: 2, name, savedAt: day }, x);
  const deals = [dl('d1', 'Bridged BTL', main('btl', 'bridge')), dl('d2', 'Cash SA', main('sa', 'cash')), dl('d3', 'A flip', main('none', 'mortgage')),
    { id: 'd4', v: 2, name: 'Two units', savedAt: day, calc: 'r2rsa', view: 'r2rsa', mode: 'r2r', letting: 'btl', fund: 'cash', data: { units: 2, rooms: 4 } }, { id: 'd5', v: 2, name: 'Ceiling', savedAt: day, calc: 'recycle', view: 'recycle', letting: 'btl', data: D }, { id: 'd6', v: 2, name: 'Blank', savedAt: day, calc: 'flip', view: 'brr', letting: 'btl', fund: 'cash', data: { endValue: 0, purchasePrice: 0 } }]
    .map((d, i) => Object.assign({}, d, { id: 'd' + (i + 1), name: ['Bridged BTL', 'Cash SA', 'A flip', 'Two units', 'Ceiling', 'Blank'][i] }));
  const jobs = [];
  // ---- the card says what the Calculator says ----
  jobs.push(async () => {
    const q = await fresh({ deals }); await go(q, '#saved');
    const cards = await q.$$eval('.d6', cs => cs.map(c => [c.querySelector('.d6-id b').textContent, c.querySelector('.d6-id small').textContent, c.querySelector('.d6-fig b').textContent, c.querySelector('.d6-fig small').textContent].join(' | ')));
    ok('Saved: each card names its way out (and bridging)', cards[0].startsWith('Bridged BTL | BRR → BTL with bridging · today') && cards[1].startsWith('Cash SA | BRR → SA · today') && cards[2].startsWith('A flip | Flip · today') && cards[3].startsWith('Two units | R2R SA · today'), cards.join('\n'));
    ok('Saved: a deal with no figures says so instead of scoring', cards[5].endsWith('— | No price or end value'), cards[5]);
    for (const [i, sel] of [[0, '.pin-side-fig'], [1, '.pin-side-fig'], [2, '.pin-side-fig'], [3, '.pin-side-fig']]) {
      await go(q, '#saved'); const onCard = (await q.locator('.d6-fig b').nth(i).textContent()).replace(/[ ✓✗~]/g, ''); await q.locator('.d6-open').nth(i).click(); await q.waitForTimeout(200);
      const inCalc = (await q.textContent(sel)).replace(/[ ✓✗~]/g, '');
      ok('Saved: "' + cards[i].split(' | ')[0] + '" shows on its card what the Calculator shows when it is opened (' + onCard + ')', onCard === inCalc, onCard + ' vs ' + inCalc);
    }
    ok('... and two units open as two units', (await q.evaluate(() => JSON.parse(localStorage.getItem('deal-analyser:deal')).units)) == 2);
    { const q3 = await fresh({ deals: [{ id: 'o', name: 'Old SA', v: 2, savedAt: day, calc: 'r2rsa', view: 'r2rsa', letting: 'btl', data: { rooms: 3 } }] }); await go(q3, '#saved'); const c3 = (await q3.textContent('.d6-fig b')).trim(); await q3.click('.d6-open'); await q3.waitForTimeout(200);
      ok('an R2R SA deal saved before units existed opens with its three units, as its card says', c3 === (await q3.textContent('.pin-side-fig')).trim() && (await q3.evaluate(() => JSON.parse(localStorage.getItem('deal-analyser:deal')).units)) == 3, c3); }
    // opened deals update in place, from the same kind of screen only
    const n = () => q.evaluate(() => JSON.parse(localStorage.getItem('deal-analyser:deals')));
    await q.click('.pin-save'); ok('an opened deal can be updated in place', (await q.textContent('.sv-btn >> nth=0')) === 'Update “Two units”'); await q.click('.bs-done');
    await go(q, '#c/btl'); await q.click('.pin-save'); ok('... but not from another calculator (that is a new deal)', (await q.locator('.sv-btn').count()) === 1); await q.click('.bs-done');
    await go(q, '#saved'); await q.locator('.d6-open').nth(0).click(); await q.waitForTimeout(150); await q.click('.clear-pill'); await q.click('.pin-save');
    ok('... and not after Clear figures (a new property never lands on the old deal)', (await q.locator('.sv-btn').count()) === 1); await q.click('.bs-done');
    // rename with the note
    await go(q, '#saved'); await q.locator('.d6-note-btn').nth(0).click(); await q.fill('.d6-name input', '12 Albert Road'); await q.fill('.d6 textarea', 'Viewing Friday'); await q.click('.d6-note .d6-link'); 
    const d0 = (await n())[0]; ok('the name and the note are edited together', d0.name === '12 Albert Road' && d0.note === 'Viewing Friday' && (await q.locator('.d6-id b').first().textContent()) === '12 Albert Road');
    await q.locator('.d6-note-btn').nth(0).click(); await q.fill('.d6-name input', ''); await q.click('.d6-note .d6-link'); ok('... an emptied name keeps the last one', (await n())[0].name.length > 0);
    // the phone's Back with a sheet open
    await go(q, '#c/brr'); await q.click('#gear'); await q.goBack(); await q.waitForTimeout(150); ok('going Back never leaves a sheet over the next screen', await q.isHidden('#settings-sheet') && await q.isHidden('#settings-overlay'));
  });
  // ---- Compare ----
  jobs.push(async () => {
    const q = await fresh({ deals: deals.slice(0, 5).concat(Object.assign(main('btl', 'cash', Object.assign({ monthlyRent: 300 }, D)), { v: 2, id: 'd7', name: 'Loses money', savedAt: day })) }); await go(q, '#saved'); await q.$$eval('.chk input', cs => cs.forEach(c => c.click())); await q.click('#sticky-bar button'); await q.waitForTimeout(200);
    const rows = () => q.$$eval('.c6', cs => cs.map(c => c.innerText.replace(/\s*\n+\s*/g, ' | ')));
    let r = await rows(); const f = n => r.find(x => x.includes(n)) || '';
    ok('Compare: Max price is left out and said so', r.length === 5 && /1 Max price deal left out/.test(await q.innerText('#v-scompare')));
    ok('Compare: the bridged deal has the bridge in it', f('Bridged BTL').includes('BRR → BTL with bridging') && f('Bridged BTL').includes('£3,033') && f('Bridged BTL').includes('ROI on cash left in'), f('Bridged BTL'));
    ok('Compare: a flip shows its profit and margin, not a rent', f('A flip').includes('Profit when sold') && f('A flip').includes('Margin') && f('A flip').includes('Return on money in') && !f('A flip').includes('Monthly'), f('A flip'));
    ok('Compare: cash pulled out reads with a minus', /Left in \| −£5,250/.test(f('Cash SA')), f('Cash SA'));
    await q.click('.c6-ctl button:text-is("Monthly profit")'); r = await rows(); ok('Compare: ranked by monthly profit, a flip comes last (after a deal that loses money)', r[3].includes('Loses money') && r[4].includes('A flip'), r.map(x => x.slice(0, 24)).join('; '));
    ok('Compare: the choices are the ways out, then the other calculators', (await q.$$eval('.c6-ctl .segmented >> nth=0 >> button', bs => bs.map(x => x.textContent).join())) === 'Each as saved,Flip,BRR → BTL,BRR → HMO,BRR → SA,BTL,HMO BTL,SA BTL,R2R HMO,R2R SA');
    await q.click('.c6-ctl button:text-is("BRR → HMO")'); r = await rows(); ok('Compare: run every deal as BRR → HMO', r.every(x => x.includes('BRR → HMO')));
    await q.click('.c6 >> nth=0'); await q.waitForTimeout(200); ok('... and a card opens on the strategy it was compared as', (await q.textContent('.pin-exit')) === 'BRR → HMO');
    await go(q, '#saved-compare'); await q.click('.c6-ctl button:text-is("Each as saved")'); const [dl1] = await Promise.all([q.waitForEvent('download'), q.click('.c6-pdf')]); const pdf = fs.readFileSync(await dl1.path(), 'latin1');
    ok('Compare: the PDF downloads and says the same', pdf.includes('BRR to BTL with bridging') && pdf.includes('3,033') && pdf.includes('Profit \xa3'));
  });
  // ---- option switches side by side; links to the other calculators; Back keeps the way out ----
  jobs.push(async () => {
    const q = await fresh({ lettingType: 'single', brrlet: 'btl', deal: D }); await go(q, '');
    const oneRow = async sel => q.$$eval(sel, gs => gs.length > 0 && gs.every(g => new Set([...g.children].map(b => Math.round(b.getBoundingClientRect().top))).size === 1));
    await q.click('#gear'); await q.waitForTimeout(80); ok('Settings: the "I use it as" and "I usually let" options sit side by side', await oneRow('#settings-sheet .ab10-seg') && (await q.locator('#settings-sheet .ab10-seg').count()) === 2); await q.click('.bs-done');
    await go(q, '#home'); ok('Buying a home: "I am" and "The home is in" options sit side by side', await oneRow('#v-buy .ab10-seg') && (await q.locator('#v-buy .ab10-seg').count()) === 2);
    const q2 = await fresh({ lettingType: 'single', brrlet: 'btl', deal: D }); await go(q2, ''); await q2.click('.exit-tile:has(.nm:text-is("Flip"))'); await q2.click('.lg-link:has-text("What you’d pay")'); await q2.waitForTimeout(150); await q2.goBack(); await q2.waitForTimeout(200);
    ok('Back to the Calculator keeps the way out you were on', (await q2.textContent('.pin-exit')) === 'Flip', await q2.textContent('.pin-exit'));
    await q2.click('.text-link:has-text("Set my usual figures")'); await q2.waitForTimeout(150); await q2.click('.pin-back'); await q2.waitForTimeout(200); ok('... from the screen’s own back arrow too', (await q2.textContent('.pin-exit')) === 'Flip');
    await q2.click('#t-saved'); await q2.waitForTimeout(100); await q2.click('#t-home'); await q2.waitForTimeout(200); ok('... while the Calculator tab still opens on your usual letting', (await q2.textContent('.pin-exit')) === 'BRR → BTL');
    ok('the foot of the Calculator links to the other calculators', (await q2.$$eval('.oc-row button', bs => bs.map(x => x.textContent + ':' + (x.getBoundingClientRect().height >= 44)).join())) === 'Max price:true,BTL:true,HMO BTL:true,SA BTL:true');
    for (const [name, key] of [['Max price', 'recycle'], ['HMO BTL', 'hmo']]) { await go(q2, '#c/brr'); await q2.click('.oc-row button:text-is("' + name + '")'); await q2.waitForTimeout(150); ok('... ' + name + ' opens', (await q2.url()).endsWith('#c/' + key) && (await q2.textContent('.pin-seg button[aria-pressed=true]')) === name); }
    await q2.click('.pin-seg button:text-is("BRR & flip")'); await q2.waitForTimeout(150); ok('... and "BRR & flip" goes back to the main screen', await q2.isVisible('.exit-tile'));
    await go(q2, '#c/brr'); await q2.fill('#lg-otherUpfront', ''); await q2.evaluate(() => document.activeElement.blur()); ok('an empty £ box shows a faint 0', (await q2.getAttribute('#lg-otherUpfront', 'placeholder')) === '0' && (await q2.inputValue('#lg-otherUpfront')) === '');
    await q2.evaluate(() => { const i = document.querySelector('#lg-purchasePrice'); i.focus(); i.value = '£125,000.50'; i.dispatchEvent(new Event('input')); i.blur(); }); ok('a price pasted with pennies is not read as £12.5 million', (await q2.inputValue('#lg-purchasePrice')) === '125,000', await q2.inputValue('#lg-purchasePrice'));
    ok('every box is 16px or more (smaller makes an iPhone zoom in)', await q2.evaluate(() => [...document.querySelectorAll('input:not([type=range]):not([type=checkbox])')].every(i => parseFloat(getComputedStyle(i).fontSize) >= 16)));
  });
  // ---- light theme: words and figures you can read ----
  jobs.push(async () => {
    const q = await fresh({ theme: 'light', persona: 'source', brrlet: 'btl', fundMode: 'mortgage', fundOpen: '1', deal: D }, 'light');
    const low = sel => q.$$eval(sel, es => { const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const over = (c, under) => { cv.clearRect(0, 0, 1, 1); if (under) { cv.fillStyle = under; cv.fillRect(0, 0, 1, 1); } cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; };
      const L = c => { const m = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
      return es.filter(e => e.offsetParent).map(e => { const stack = []; for (let x = e; x; x = x.parentElement) stack.unshift(getComputedStyle(x).backgroundColor); const bg = stack.reduce((u, c) => over(c, u), 'rgb(255,255,255)'), a = L(over(getComputedStyle(e).color, bg)), z = L(bg); return [(Math.max(a, z) + .05) / (Math.min(a, z) + .05), e.className]; }).sort((x, y) => x[0] - y[0])[0] || [0, 'nothing found']; });
    await go(q, '#c/brr'); await q.click('.fund11-btn'); for (const s of ['.fund11-loanv', '.f-less b', '.rec-eye', '.rec-note']) { const r = await low(s); ok('light theme: ' + s + ' is readable (4.5 or more)', r[0] >= 4.5, r.join(' ')); }
    await go(q, '#home'); let r = await low('.hb-loan'); ok('light theme: the mortgage on Buying a home is readable', r[0] >= 4.5, r.join(' '));
    await go(q, '#c/recycle'); await q.evaluate(() => document.querySelectorAll('.lg-fold .fold-head').forEach(b => b.getAttribute('aria-expanded') === 'true' || b.click())); const mt = await q.evaluate(() => document.body.innerText);
    ok('Max price: "Cash left in the deal" is £0, never "−£0"', /Cash left in the deal\s*£0/.test(mt) && !/[−-]£0(?![\d,.])/.test(mt), (mt.match(/Cash left in the deal.{0,8}/) || ['row not found'])[0]);
    r = await low('.verdict-chip'); ok('light theme: the Max price chip is readable', r[0] >= 4.5, r.join(' '));
    await go(q, '#c/brr'); await q.click('#gear'); r = await low('.pk-pro'); ok('light theme: the PRO tag is readable', r[0] >= 4.5, r.join(' '));
  });
  await Promise.all(jobs.map(j => j().catch(e => { ok('ran to the end', false, String(e.message).split('\n').slice(0, 3).join(' ')); })));
  ok('no page errors', !errs.length, errs.join(' ; ')); await b.close(); server.close(); process.exit(fails ? 1 : 0);
});
