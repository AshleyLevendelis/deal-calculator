# BRR Calculator (was Deal Calculator) — operations map

Ashley's phone app for working out property deals, named BRR Calculator since 5 Oct 2026 (repo, Vercel project and
web address keep the deal-calculator name; the service worker cache stays deal-calculator-vN): the calculator part of her Deal Analyser app, on its own, with no
daily deal feed. Keep this file current when something changes.

NOTE: the whole repo is served publicly by Vercel. Never commit private material here (email addresses, her buying
rules). The .vercelignore keeps this file, the README and the tests off the site, but keep secrets out anyway.

## Where it came from
Copied on 4 Oct 2026 from GitHub AshleyLevendelis/deal-analyser (branch main, commit f6a01f1). That repo is read-only from
here: never change or push to it. What was copied, and how:
- calc.js, pdf.js, icon.svg, fonts/, test.js, test-calcs.js, test-pdf.js: byte for byte, unchanged at the copy.
  calc.js still holds a few helpers only the deal feed used (saleLabel, feedOrder, valueNote...). They are left in on
  purpose. Since the copy, calc.js has had: (4 Oct 2026, design 6c) dealVerdict, dealEntered and LET_TARGETS added; and
  (5 Oct 2026, Ashley) the FLIP BANDS changed flipVerdict and its tests in test-calcs.js (see the rules below); and
  (5 Oct 2026, her third 6c hand-off) OWN TARGETS (setTargets) and STAMP DUTY BY PLACE AND BUYER (propertyTax), which
  replaced the sheet's stampDuty formula. At the default setting every figure up to a £1.5m price is unchanged. And (6 Oct
  2026, design 7a) "Any other costs" (otherUpfront) added to the flip, BTL, SA BTL, BRR to HMO and BRR to SA totals, the
  recycle price and the ledger; at £0 nothing changes. Every
  money figure is still identical to the Deal Analyser's (checked: 364 figures on the main screen, every exit, bridging
  off and on); only the colour and wording of a flip between 20% and 25% now differ. Ashley chose to put 6c and the flip
  bands into THIS app only. (Another session has since put 6c into the Deal Analyser as well, with the old flip rule;
  that repo is still read-only from here.)
- index.html: the same CSS with only the deal-feed rules deleted; the bottom tab bar has two columns instead of three;
  title "Deal Calculator"; no Deals tab, no property screen, no geo.js.
- app.js: the same code with only the deal feed deleted (Deals tab, property page, "How sure is the end value?",
  "Check this deal", the "Checking <deal>" card, notes on a property, dismiss / viewed, postcode "Nearest first").
  An empty address (#) now opens the Calculator. The note on a SAVED deal ("Add a note" under each saved deal) is kept.
  localStorage keys keep the "deal-analyser:" prefix (the app lives on its own web address, so nothing is shared).
- sw.js: same worker, own cache name (deal-calculator-vN), no geo.js in the precache list.
- manifest.webmanifest: "BRR Calculator", short name "BRR Calc" (renamed 5 Oct 2026 from Deal Calculator).
- ICONS (5 Oct 2026, Ashley's logo: white buildings, teal arrow, £ on navy; the original logo file is not in the repo):
  icon-192.png, icon-512.png (mark at 68% of the width), icon-maskable-512.png (mark at 56%, safe for Android's round and
  shaped icons), apple-touch-icon.png (180, iPhone home screen), favicon-32.png (browser tab). icon.svg was removed.
  test-app.js checks each PNG is the size the manifest says. Store listings will also want a 1024 icon (Apple) and a
  512 icon (Google), cut from the original logo the same way.
Proved the same on 4 Oct 2026 (before the 6c redesign of the main screen): both apps driven side by side in Chromium (end value 230,000, price 125,000, refurb
30,000, legal 1,500; every exit with bridging off and on; every other calculator; Compare; Client report; Saved and
saved compare; My usual figures; Settings; onboarding) at 360px and 390px, light and dark: every figure on screen,
every box and all three PDFs identical; pixels identical outside the app name and the tab bar, apart from faint
anti-aliasing noise (at most 5 of 255 shades) on the Save bar at 360px; no sideways scrolling.

## The pieces
| Piece | Where it lives | What it does |
|---|---|---|
| The app | GitHub AshleyLevendelis/deal-calculator -> Vercel project deal-calculator, live at deal-calculator-eight.vercel.app | Plain HTML/CSS/JS PWA, no build step, no framework. Push to main = live. |

- Files: index.html (all CSS + skeleton), app.js (all screens and routing), calc.js (all maths, pure), pdf.js, sw.js.
- Tests: `node test.js`, `node test-calcs.js`, `node test-pdf.js`, `node test-sw.js`, `node test-app.js`,
  `node test-verdict.js`, `node test-tax-targets.js`, `node test-other-costs.js`, `node test-prefs.js`, `node test-dealpack.js`, `node test-money.js`, `node test-audit.js`, `node test-saved.js`, `node test-browser.js` — all must
  pass. test-other-costs.js checks £1,000 of other costs adds exactly £1,000 everywhere and comes off the recycle price. test-tax-targets.js
  checks every place x buyer at the band edges (figures worked out by hand) and that every verdict and label follows the
  targets. New logic gets mutation-tested (break it on purpose,
  check a test fails, put it back). test-app.js checks the app shell: every element the code looks up exists, two tabs,
  the app name, and no deal-feed code, page parts or styles left. test-verdict.js checks Calc.dealVerdict and its edges.
  test-browser.js drives the main screen in Chromium (it serves the folder itself; skips if Playwright is missing):
  slider bubble, drag, snap tick once per entry, Set price, arrow keys, Reset, one fold open at a time, remembered exit
  and bridging, the verdict strip and its chips, Save in the panel, no action bar, Clear figures and the empty state,
  nothing behind the tab bar, 44px tap targets.
- Every change that touches a precached file bumps the cache name in sw.js (deal-calculator-v1, v2, ...; now v40).
- Push straight to main is fine. Do the tests first.
- The live site and the Vercel project cannot be read from a cloud session (the egress proxy blocks *.vercel.app and the
  Vercel connection may not grant read access to the project). Ask Ashley to check on her phone.

## The app
Two tabs: Calculator and Saved. (The "Every strategy" Compare screen and the old Client report were REMOVED on 7 Oct 2026, see
"Removed" below.) Settings (gear) holds theme, explanations, "My usual figures"
and "Redo the setup questions" (onboarding: how you will use it, then price, end value and letting type).
Routes: (empty) or #calculators = Calculator, #c/<key> (brr, recycle, btl, hmo, sabtl, r2rhmo, r2rsa, bridging; old
#c/flip, #c/hmobrr, #c/sabrr land on the ledger with the right exit), #saved, #saved-compare, #usual, #pack...
- Calculator primary screen = design 7a (6c "Verdict docked" with the 7a deal order, 6 Oct 2026; see "Design 7a" below) =
  design 6c "Verdict docked" (4 Oct 2026, from Ashley's hand-off bundle "Design Requirements
  Inquiry.zip" / design_handoff_calculator_6c; only phone 6c was approved; built, then rebuilt the same day from her
  REVISED bundle, which moved the verdict into the panel and dropped the fixed action bar). A restyle and rearrangement of the 3a Live
  ledger: every field, formula, slider behaviour, target and colour rule from 3a is unchanged. Top to bottom:
  - pinned answer panel (sticky, rounded bottom, 229px like the design; the design's own wording can wrap it to ~250):
    "Calculator", a Reset text button (only when one of the four figures differs from the start; puts all four back), a
    small outlined Save pill (the existing Save; 44px hit area), the exit pill (Flip / BRR → BTL / BRR → HMO / BRR → SA),
    the eyebrow, the hero, the ROI or margin chip, the money bar, "Includes £X bridging", then the VERDICT STRIP: one 40px
    row (44px hit area) with the score circle, "Good deal · hits 3 of 4 targets" and "Targets ▾"; tapping it shows a ✓/✗
    chip per target (lets: £500 a month, 50% ROI, Money back in 6 months, All cash recycled; flip: 25% margin) and
    "Hide ▴". Starts shut; open/shut is remembered for the session (sessionStorage deal-analyser:targetsOpen).
  - NO fixed action bar and NO "Compare side by side" on this screen (Ashley's revised hand-off). Only the tab bar is
    fixed; the page's bottom padding just clears it. The other calculators' bar holds Save only (Max price: Save and Use
    as my offer).
  - exit row: Flip, BTL, HMO, SA side by side, each with its headline % in its verdict colour.
  - The deal, with a "× Clear figures" pill beside the heading: it sets end value, price and refurb to 0 (shown blank;
    legal and every other figure stay; Reset brings the start figures back). One card per figure (end value, price,
    refurb, legal): typed number, 42px round −/+ and the custom slider, a sub line (drag hint, "✓ Snapped to …", or
    "Lender pays …") with the "+£X from £Y ↺" reset. The price card holds the recycle card button ("RECYCLE PRICE",
    the amount, "Pay this or less to get every pound back", a solid "Set price →" pill; the whole card sets the price;
    6 Oct 2026: when the price already equals the recycle price, both to the nearest £1, the pill is hidden with
    visibility (its space kept, so the card's height and everything below stay put) and the card is a disabled button
    until the price moves; test-browser.js checks it)
    and stamp duty (worked out, read-only).
  - EMPTY STATE whenever end value or price is blank or 0 (Calc.dealEntered): "No deal entered yet", dashes for the hero,
    chip, exit tiles and every result tile, "Add end value and price", empty money bar with "Lender pays —", the strip
    says "Enter the deal figures · add end value and purchase price" with score "–" and no targets, recycle card and
    marker hidden. Never scored (a blank deal would otherwise show a let at 640% ROI). No NaN anywhere (test-browser.js).
  - Lender pays / Deposit cards. "How {exit} does": result tiles in 3a's order (7 for a let, 3 for the flip).
  - More detail: since design 11a only the "{exit} figures" fold (lets only; the letting fields, 36px −/+ with a 44px hit
    area, custom sliders). Your own money and paying for it moved into the How you'll pay card (see Design 11a).
  - The verdict (in the strip): Calc.dealVerdict(exit, v, ps) in calc.js; ps gives the empty state. Lets score 4 targets,
    each judged as its figure is coloured: £500 a month (monthlyProfitVerdict), 50% ROI or nothing left in, money back
    in 6 months (paybackVerdict; nothing left in = 0, never = never), all cash recycled (shown cash left ≤ £0). 4 Strong,
    3 Good, 2 Borderline (amber), 0-1 Weak (bad); 3-4 good colour. Misses listed in that order. Flip: Good flip (25%+,
    green, 1/1), OK flip (20% to under 25%, amber, 0/1, chip ~ amber), Thin flip (below 20% with a profit, red), Loss-making
    flip (no profit, red). "Weak flip" is no longer used (6 Oct 2026). Lets use the bridged figures when bridging is on.
  - Custom slider (scrubber in app.js): 3a's pointer handling kept exactly (relative drag, slide down for finer steps,
    magnets at level 0, tap jumps); drawn as a 20px track, accent fill, 34px thumb (centre at 20px + (100% − 40px) × p),
    recycle marker, value bubble while the finger is down. A visually hidden range input keeps keyboard / screen reader
    access; its arrow keys step like −/+. Snap tick when it settles on a magnet (once per entry during a drag; starting
    on one is not an entry), on a tap that lands on one, and on Set price: navigator.vibrate(12) (iPhones ignore it), a
    900ms green glow on that thumb only, and "✓ Snapped to the recycle price / the starting figure" in its sub line.
  - Colours: the 6c palette is the DARK theme for the whole app (bg #0d1714, card #14211d, accent --mint #7fd3b0,
    --good #8fdcae for verdicts, amber #f2c66d, bad #ff7a7a). Light theme = the original tokens, with --good = --mint.
    The main screen is Geist only, bold figures; other screens keep their own look.
  All numbers come from Calc.ledger(deal, bridgeOn); renderLedger only draws and refreshLedger updates in place (never
  rebuild the DOM under a finger). State: brrLet ('none' = Flip), brrBridge (bridging on/off), ledgerStart (figures when
  the deal opened: Reset, the "from" deltas and the magnets), openFold. Saved deals remember exit and bridging.
- The other calculators (Max price, BTL, HMO BTL, SA BTL, R2R HMO, R2R SA, Bridging) keep their own screens with the pill
  row, reached from "Rent to rent →" at the bottom of the ledger, from Compare cards, or by #c/<key>. Max price has
  "Test an offer" (cash left in or pulled out at that price; minus = pulled out). The app header is not sticky on the ledger.
- Saved: tick two or more to compare side by side ("Run every deal as"), sortable, with Download PDF (pdf.js).
- Offline: sw.js stores the whole app when installed and every good same-site answer after, so it opens with no signal
  (test-sw.js). The browser pane cannot run service workers; offline is tested by test-sw.js.
- Local-only data on the phone: the deal, usual figures, saved deals (with their notes), exit, bridging, theme,
  explanations, onboarding answers, client report names.

## Own targets, stamp duty choices, disclaimer and privacy (5 Oct 2026, third 6c hand-off)
- TARGETS: localStorage 'deal-analyser:targets' = {flip, monthly, roi, payback}; start 25 / 500 / 50 / 6. calc.js
  setTargets (clamped: flip 1-100, monthly >= 0, roi 1-1000, payback 1-24) drives flipVerdict, cashRoiVerdict,
  monthlyProfitVerdict, paybackVerdict and dealVerdict; letTargets() and targetsSummary() name them. Amber for a flip is
  the 5 points below the flip target (20-25% at the start); payback amber stays at 24 months (PAYBACK_OK). Never write 25
  / 500 / 50 / 6 anywhere else (test-tax-targets.js checks dealVerdict). Every label follows them. Entry points: the
  "Edit targets" pill in the verdict strip, "Edit targets →" under the chips, "Your targets" in the footer, a Settings row.
  The targets sheet (and the privacy sheet) draw in the settings sheet's place (class big-sheet); changes redraw the
  screen in place (redraw()).
- STAMP DUTY: localStorage 'deal-analyser:tax' = {region: eng|sco|wal, buyer: add|main|ftb}; default eng + add. calc.js
  propertyTax(price, region, buyer); stampDuty(price) uses the current setting (setTax), so every calculator, the
  recycle price, cash left at a price, payback price and max price follow it. Bands (TAX_RATES) checked on 5 Oct 2026
  against published 2026-27 rates via several secondary sources (gov.uk, Revenue Scotland and gov.wales are blocked from
  cloud sessions): SDLT 0/2/5/10/12 at 125k/250k/925k/1.5m, first-time buyer 0% to 300k and 5% to 500k (none above
  500k), +5% on the whole price for additional homes; LBTT 0/2/5/10/12 at 145k/250k/325k/750k, first-time buyer nil band
  175k, ADS 8% of the whole price; LTT main 0/6/7.5/10/12 at 225k/400k/750k/1.5m, higher 5/8.5/10/12.5/15/17 at
  180k/250k/400k/750k/1.5m, no first-time buyer relief (worked out as a main home). No extra charge for an additional
  home under £40,000 anywhere. CORRECTED from the sheet: over £1.5m the sheet charged 17% on the whole price; tax is
  per slice (£2m: £253,750, not £340,000). Re-check the bands whenever a UK, Scottish or Welsh budget changes them.
  The price card's stamp duty block is tappable (Change / Done): where is the property, who is buying, a note, "Rates as
  at October 2026. Your conveyancer confirms the final figure." The other calculators' stamp duty row and the client
  report name the basis, e.g. "Stamp duty (Scotland, main home)".
- DISCLAIMER under the Calculator ("Estimates only, not financial, tax or legal advice...") with Privacy policy and Your
  targets links. PRIVACY policy: PRIVACY in app.js (sheet) and privacy.html (standalone, precached, for store listings);
  test-app.js checks they say the same. Written for what THIS app does (no deal list, postcode search or listing links,
  unlike the design's draft). BEFORE LAUNCH Ashley must add a contact email (placeholder "[CONTACT EMAIL TO BE ADDED
  BEFORE LAUNCH]") and have the text reviewed.

## Design 7a (6 Oct 2026, fourth hand-off; supersedes 6c's input order)
- The deal, all full cards, in this order: End value (with "Lender pays X% = £…"), Refurb, Legal, ANY OTHER COSTS (new:
  otherUpfront, £0-£20,000 window at 0, slider steps £50, −/+ £100, sub line "Survey, valuation, broker: anything else
  up front", default 0), STAMP DUTY as its own card (tax-card: basis summary, amount, Change / Done, the region and buyer
  choices), then Purchase price last (slider, recycle marker and the Recycle price card). DEAL_ORDER in app.js.
- The "Edit targets" pill is gone from the verdict strip (confirmed again by Ashley on 6 Oct 2026, and the 6px gap it
  left was closed); the collapsed row is one tap target (score, verdict, ▾; 40px + 2px hit area each side = 44px) filling
  the strip. "Edit targets →" under the chips, the footer "Your targets" link and the Settings row remain
  (test-browser.js checks all three open the sheet).
- otherUpfront is in every buy calculator's totalIn (flip, btl, sabtl, hmobrr, sabrr; hmo, r2rhmo, r2rsa already had it),
  so it reaches the flip profit and margin, cash left in, ROI, payback, payback price (legalRefurb), the recycle price
  (recyclePrice no longer zeroes it), cash left at a price, Max price, and the ledger's own money (own.other). It is NOT
  the monthly "other" running cost. "Your own money in" shows an "Other costs" row when above £0; Clear figures sets it
  to 0; Reset restores the start (0); saved deals keep it; the client report lists "Other costs" after Legal costs when
  above £0. "My usual figures" already had it (Other costs up front), so a usual figure there now counts everywhere.
- YELLOW-CELL EXCEPTION (Ashley, 6 Oct 2026): otherUpfront is a yellow cell only in her HMO and R2R sheets; she allowed
  it in every buy calculator. test-calcs.js names it in NOT_YELLOW for flip, btl, sabtl, hmobrr, sabrr. No other
  exception: any further non-yellow box still fails the test.

## Design 8a (6 Oct 2026, fifth hand-off: Figures | Results)
- Under the exit tiles, a full-width pill switch (.lg-switch: Figures / Results, 44px buttons, chosen one ink fill with bg
  text) splits the page. The pinned panel, verdict strip and exit tiles stay above both. Figures (.lg-figures): The deal
  with Clear figures, the 7a cards with stamp duty and the recycle card, Lender pays / Deposit, More detail (the three
  folds). Results (.lg-results): "How {exit} does" with the bigger tiles (padding 14px, figure 22px), a "Your own money
  in" card (own-card: same rows, summary and caption as the fold, drawn by ownMoney() in app.js) and "← Change the
  figures" (back to Figures). The Rent to rent link, usual figures link and disclaimer sit under both.
- Starts on Figures; the choice is kept for the session (sessionStorage deal-analyser:ledgerView), not per deal, and
  survives an exit change. Switching (or Change the figures) scrolls so the switch sits just under the pinned panel.
  No maths changes: Results only shows what Calc.ledger already works out, and both views refresh together.
- RENT TO RENT (design 7b with the 8b switch; built 7 Oct 2026 at Ashley's go-ahead): #c/r2rhmo and #c/r2rsa open
  renderR2R in app.js (not the old pill-row screen). Pinned panel: "‹ Rent to rent" (back to #c/brr), Reset, Save, the
  R2R HMO / R2R SA pill; "Monthly profit, after the rent you pay", the monthly profit (target colour), ROI on money in,
  a money bar (income green, costs red) with "In £X a month / Out £Y", and the shared verdict strip (verdictStrip) fed
  by Calc.r2rVerdict: 3 targets (monthly profit, ROI on money in, money back; nothing put in counts as met), 3 Strong
  good, 2 Good deal amber, 1 Borderline / 0 Weak bad; no income = empty state. Then R2R HMO / R2R SA tiles (monthly
  profit each, mint outline on the chosen one), the shared Figures | Results switch (viewSwitch, same session memory).
  Figures: "Money in" cards (deposit / up-front rent, refurb, furnishing, any other costs, rent you pay: R2R_RANGE,
  stretching tops, sub lines from the design), Total money in, More detail folds (Room income or Nightly income, open
  first; Running costs). Results: six tiles (monthly, annual, money back, ROI, income, costs incl. rent), the monthly
  breakdown (income, rent you pay, other running costs, monthly profit, total money in) and "← Change the figures".
  Footer "Buying it instead? Buy, refurb & refinance →" and the disclaimer ending "Check your landlord's consent and the
  contract before you sign." Fields are the R2R calculators' own (all yellow cells), shared by id; numbers are their
  compute() results (money back shown as fmt months, e.g. 10.2, not the design's rounded-up 11). Reset (and a card's
  "from" reset) restores each figure exactly as it was when the screen opened, untyped ones untyped, so example figures
  never carry over by id. Saved R2R deals reopen here. test-verdict.js and test-browser.js cover it.
- test-browser.js checks the switch (default, contents, 44px, Results contents, own money rows, live updates, exit
  change, session memory, a new session, Change the figures, scroll position).

## Settings (9a) and My usual figures (9b) (7 Oct 2026, Ashley's hand-off design_handoff_settings; replaces the same day's
first restyle)
- 9a renderSettings: the settings sheet as a big-sheet with class st9 (page colour, top radius 30): grab, "Settings" with
  the Done pill (sheetHead, 44px), no ×. APPEARANCE label, a card of three theme rows (36px swatch, name, subtitle "Deep
  green, light ink." / "Cream paper, dark ink." / "Follows your phone's setting.", 24px radio); an Explanations card with
  a 52x32 switch (role=switch); YOUR FIGURES label, a card with Your targets ("Monthly profit, ROI, money back, flip
  margin") and My usual figures ("N of 6 set, used on every new deal" / "Using the spreadsheet examples") with mint › in
  32px circles; a card with Redo the setup questions (↺) and Privacy policy (›); the footer "Estimates only... stay on
  this phone." The body scrolls under the fixed top row.
  LEFT OUT: the design's "Report branding" (PRO) row: it opens a branding screen from a separate "Pro Reports" design
  that is not in this app (asked Ashley). The old Stamp duty row is gone, as in the design (stamp duty is changed on its
  Calculator card).
- 9b renderUsual: #usual now shows the tab bar (Calculator selected) and body.ledger (app header scrolls away). A pinned
  header card (.pin u9-pin): "‹ My usual figures" (goBack), Clear all (only when any is set), the lede and a status pill
  ("N of 6 figures are yours" in mint / "All figures are spreadsheet examples"). The three USUAL_FIELDS groups as cards;
  each figure: label and help, a typed value (20px, dashed line, £ / %), the Calculator's nudge (38px, class u9n, hold to
  repeat) and scrubber (USUAL_RANGE: legal 0-5,000 £50; otherUpfront 0-10,000 £50; ltv 50-85 1%; depositPct 5-40 1%;
  mortgageRate 0-10 0.05%; mgmtPct 0-20 0.5%; a typed figure may go past the top), then a tag "Yours" (mint) or "Example
  from the spreadsheet" and "Example £X ↺" which deletes the key. Unset: the example in faint ink and a muted slider.
  Every change saves to deal-analyser:usual at once; an emptied box deletes the key. Example lookup as before.
- The old .sheet h2 / .sheet-head / .sheet-close / .theme-row / .swatch / .radio2 / .setting-row / .switch rules and the
  first restyle's .u6 / .s6 rules were removed (nothing used them). .sheet stays (the sheet container); .fig-card and
  .pick stay (other screens use them). test-browser.js covers both screens.

## Setup answers that count (design 10a-10d, 7 Oct 2026)
- prefs.js (pure, loaded before app.js, precached; tested by test-prefs.js) holds the rules. The answers stay in
  deal-analyser:persona and deal-analyser:lettingType.
- LETTING TYPE: Ashley chose (7 Oct 2026) that in THIS app the Calculator opens on its MAIN screen with the matching way
  out chosen: single -> BRR → BTL, hmo -> BRR → HMO, sa -> BRR → SA (Prefs.opening -> {calc:'brr', exit}); not sure /
  none -> nothing changes (the setup's last button still opens BRR → BTL, as it says). "Opens on" applies when the
  address names no calculator ('' or #calculators, i.e. first launch and the Calculator tab; app.js openPreferred) and
  after setup; an explicit #c/<key> or a saved deal wins. preferredCalcs(ids) puts the letting's group first (hmo: hmo,
  hmobrr, r2rhmo; sa: sabtl, sabrr, r2rsa; single: btl) in every strategy list: the pill row and the R2R HMO / R2R SA
  tiles. The Flip / BTL / HMO / SA exit tiles keep their order.
- PERSONA: new / invest / source. explanationsOn() unchanged (an explicit choice wins; otherwise new = on). Only a
  sourcer gets client reports: a "Client report" button on every saved deal card (loads that deal, opens the report) and
  "Saved. Make a client report for this deal now?" after Save; and "Report branding" straight under About you.
- REPORT BRANDING (Ashley pointed to the Deal Analyser session's version): openBranding, a sheet for "Your name or
  company", the same saved "Prepared by" the client report screen uses (deal-analyser:report.by). No logo, no colour,
  no PRO label (there is no paid tier).
- SETUP (renderOnboard, class ob10, Geist and the app's tokens): 1 How will you use it? (cards; the chosen one lists what
  it switches on; Skip = investor, straight in), 2 Start with the property (price and end value, typed to the deal on
  every key; a 2x2 grid of letting cards with "Opens on BRR → X"), 3 You're set up (what changed, a branding card for
  sourcers, "Open the calculator on BRR → X"). Only on first launch: "Redo the setup questions" is gone.
- SETTINGS: a first ABOUT YOU card with two segmented controls (I use it as: New / Investor / Sourcer; I usually let:
  BTL / HMO / SA / Unsure), each with its note; saved at once and the screen behind redrawn (redraw()), never re-routed.
- Old onboarding styles (.dots, .opt, .radio, .onb-nav, .link-btn) removed. test-browser.js walks the whole setup.

## How you'll pay (design 11a, 7 Oct 2026; same hand-off as design 10)
- In the Calculator's Figures view, straight after the Purchase price card: a "How you'll pay" heading and ONE card
  (.fund11) holding, in order: the Own cash / mortgage | Bridging loan switch (bridgeOn, as before); the Lender pays /
  Deposit tiles (now on the page colour inside the card); when bridging is on, the bridge figures (Cost of the bridge in
  amber with "Use price + refurb", the field tiles, Rolled up / Paid monthly with its note, and the bridge rows);
  then YOUR OWN MONEY IN as the card's answer: the total (30px), an always-visible stacked bar (one part per cost above
  £0, fixed colours: deposit #7FD3B0, stamp duty #f2c66d, legal #9db8f2, refurb #e8a1c4, furnishing #c9b48a, other
  #ff9f7a, bridging #b3bdb7), a Breakdown / Hide button showing the rows (shut to start, kept for the session in
  sessionStorage deal-analyser:fundOpen) and the caption.
- Calc.ownParts(own) in calc.js gives the parts in that order with their shares (they add to 1, the values to own.total);
  no figure changes. Tested in test-other-costs.js and test-browser.js.
- MORTGAGE PAYMENTS (second 11a hand-off, 7 Oct 2026): between the bridge figures and Your own money in. "Interest-only at
  [rate]%" (#lg-mortRate11, writes the shared mortgageRate, so the letting figures' rate and the profit follow); tiles
  "Until the refinance" = (price - deposit) x rate / 1200 ("Bridge instead" when bridging is on) and "After the
  refinance" (amber) = refinance x rate / 1200 (= calc.js interestOnly(newMortgage, rate), already in the let's costs),
  then the yearly line. Rate and refinance come from the chosen let, or BTL on the Flip exit. No calc.js change.
- The "Your own money in" and "Paying for it" fold-outs and the standalone Lender pays / Deposit row are gone; "More
  detail" now holds only the letting figures (lets only; the flip has no More detail). The Results view's own money card
  is unchanged.

## Flip price, your money vs the loan, buying a home (11 Oct 2026, Ashley's own request; tested in test-money.js)
- WHY: on Flip, "Set price" set the RECYCLE price (a refinancing figure); at 90% LTV that always gives a 10% flip (the
  margin at the recycle price = 100% less the lender's %), so it read as "Thin flip" right after Set price. The maths was right.
- FLIP PRICE: ledger exits.none.flipPrice = priceForBudget(end value x (1 - flip target) - refurb - legal - other -
  bridge cost): the most you can pay for your flip target margin (follows deal-analyser:targets.flip). On the Flip exit
  the price card says "Flip price · Pay this or less for a 25% margin when you sell", the marker and snap use it
  ("✓ Snapped to the flip price"). Lets keep the Recycle price exactly as before.
- NO LENDER ON A FLIP: the pinned bar is the sale price (grey cost, green profit or red loss) with "Sale price £X" /
  "Cost £Y"; end value's sub line "What you sell it for after the works"; How you'll pay has only the Deposit tile (no
  Lender pays, which is the refinance %), and the mortgage tile reads "While you own it" (no after-the-refinance tile).
- YOUR MONEY VS THE LOAN: Calc.funding(L, exit): rows of every cost (price, stamp duty, legal, refurb, furnishing, other;
  bridging legal fee and monthly-paid interest when bridging), the total to pay, less the loan, = your own money.
  Mortgage: loan = price - deposit (own money unchanged from before). BRIDGING (changed): loan = what the bridge pays out
  (net advance = gross less arrangement / valuation / broker fees); rolled-up interest and the exit fee are repaid at the
  end from the refinance or sale (shown as a note). Before, own money with a bridge assumed a mortgage deposit plus the
  bridge's cost ("If the bridge covers the deposit, this is lower"). Never negative (a bigger loan shows "more than you
  need"). The How you'll pay card shows Your own money in + Mortgage / Bridging loan, a two-part bar (mint / #9db8f2),
  "Total to pay £X: £A from you, £B from the …", and Breakdown = those rows (fundingRows in app.js). The Results own
  money card uses the same rows ("£A yours · £B borrowed"). Calc.ownParts stays (tested) but the card no longer uses it.
- BUYING A HOME TO LIVE IN (#home, renderHome; link "Buying a home to live in? What you’d pay →" under the Calculator):
  its own figures (deal-analyser:home, never the investment deal): price, deposit %, I am (first-time buyer / moving
  home / second home), where (England & NI / Scotland / Wales; starts from the stamp duty setting), legal, survey,
  mortgage fees, other, rate, term. Calc.homeBuy: stamp duty by place and buyer (propertyTax), your own money = deposit +
  every cost, borrowed = price - deposit, a REPAYMENT mortgage (loan x r / (1 - (1+r)^-months)), total interest. Pinned
  "Money you need" with the mortgage beside it and the same two-part bar; the breakdown adds up. Starting figures are
  examples (£250,000, 10%, £1,500 / £500 / £999, 4.5%, 25 years); "Start again" clears them. Not a spreadsheet
  calculator (Ashley's request), so the yellow-cell rule does not apply to it.

## Deal pack (designs 12a / 12b / 12d / 14c / 15, 7 Oct 2026; hand-off design_handoff_deal_pack)
- SOURCERS ONLY (Ashley's choice; the design says Pro but there are no payments or accounts, so it is shown with a PRO
  label to sourcers and hidden from everyone else; #pack* addresses send others to the Calculator).
- NO SERVER (Ashley's choice, 7 Oct 2026; she declined a Vercel Blob store): the client link carries the pack's words and
  figures INSIDE the address (p.html#z + deflate-raw + base64url, 'j' = plain fallback; ~1,500 characters). Reserve on the
  link opens a ready-written text, WhatsApp or email to the sourcer (DealPack.reserveMessage); nothing is stored, so the
  design's "lead in Saved" does not exist. Photos and the logo are NOT in the link (PDF only).
- PHONE ONLY (Ashley's choice): branding with the logo (deal-analyser:packBrand), templates (deal-analyser:packTemplates
  {list, def}), the pack being built (deal-analyser:pack; also copied onto its saved deal as d.pack) and its photos
  (deal-analyser:packPhotos:<saved id>, JPEGs made smaller on the phone; photos of deleted deals are cleared) stay on the
  phone. A full store says so in plain words.
- dealpack.js (pure, browser + node; test-dealpack.js): SECS (9 sections), LOOKS (the hand-off's values), figsFromLedger
  (BRR → BTL and flip figures from Calc.ledger, bridging included once), data (words and figures; hide address = "3-bed
  terraced house, Margate" / "Margate CT9"), paginate (cover, then 2 a page), pageHTML (600 x 848, inline styles, 4 looks),
  linkPayload / encode / decode, reserveMessage. NO verdict or score anywhere in a pack (tested). Colours follow the own
  targets (flip green / amber / red, BTL monthly).
- packui.js (screens; PackUI(ctx) from app.js): setup 14c (#pack-setup, full screen, 4 steps; the first template saved is
  the default; "✓ Saved" then the builder), branding only (#pack-brand), builder 12a (#pack: template row, calculator
  figures read-only, property details, prepared for, a note, hide address, sections ↑ ↓ and ticks, cover + 6 photos, fee
  and terms, branding, fixed Preview), preview 12b (#pack-preview: the pages, PDF / Copy link / Share), templates sheet.
- PDF = the browser's print: #pack-print holds full-size pages, @page A4 margin 0, each page zoomed 1.3229 to fill A4
  (checked: 6 pages with every section, 2 with two, in all four looks).
- PHOTOS (8 Oct 2026, Ashley: photos were missing from the PDF): printPack waits for every <img> in #pack-print
  (imagesReady: img.decode(), falling back to the load event, at most 3 seconds) before window.print(); the PDF button
  says "Preparing PDF…" meanwhile (no fixed delay any more). Every pack image (cover, gallery, logo) is loading="eager".
  The link payload carries hasPhotos (DealPack.pdfHasPhotos: a cover on any look but Memo, or a gallery photo with the
  Photos section in); p.html then shows a "Photos" card ("Photos are in the PDF. Ask {company} to send it.") in the
  gallery's place, or first when the gallery is off, and no Photos card when the PDF has none. 12b note: "Photos and your
  logo go in the PDF only. Send the PDF as well as the link." Memo's subtitle: "Figure-led, no cover photo". Builder:
  "Photos are off in this pack · Turn on" under Your photos while the Photos section is off.
  (Ashley's request named the Deal Analyser's files: pack.js / pack.html / test-pack.js / #pk-print / packPreview are
  dealpack.js / p.html / test-dealpack.js / #pack-print / packui.js renderPreview + printPack here.)
- FIXES (8 Oct 2026, hand-off design_handoff_deal_pack_fixes; written for the Deal Analyser, applied here):
  STRATEGY from the saved deal only, no picker (DealPack.strategyOf({view, letting}); stored on the draft as p.strat):
  main screen with letting none (or a "Flip / BRR to BTL" deal) = flip; letting btl / hmo / sa = BRR to that exit;
  btl / hmo / sabtl screens = let; r2rhmo / r2rsa = r2r; old hmobrr / sabrr = BRR HMO / SA; Max price = BRR → BTL;
  bridging or unknown = flip. Figures: figsFromLedger(L, exit) for flip ('none') and BRR, figsFromCalc(calc, {v, s}) for
  let / r2r (figs.kind). data() by kind: flip leads with "Profit if sold after the works" (figures page: sale price, less
  total cost, margin, return on money in; Rent figures off by default on a new flip pack); brr with cash left in /
  pulled out (refinance rows); let with "Monthly profit", fourth figure "Return on money in", costs from the deposit
  (not the price), figures page mortgage at X% / income / costs / monthly / annual / money in; r2r with "Monthly
  profit", up-front costs only, figures page rent you pay / income / running costs / monthly / money back. Exits: the
  saved strategy first; only BRR shows the flip too. Cover tag in plain words (STRAT tags, e.g. "Flip · buy, refurb,
  sell"). Builder: "From your saved deal" + "Saved as {name}" (mint 600 11.5px), rows for that kind, Edit in calculator
  opens the screen it was saved from (ctx.openStrategy).
  PHOTOS IN SETUP: 5 steps (look, sections, PHOTOS, branding, save; branding-only starts at step 4). Step 3 "Add your
  photos": 190px cover spot, 3 x 2 gallery (96px), dashed; Back · Skip for now · Next; amber "The Photos gallery section is
  off, so only the cover is used. · Turn on" when it is off. Shared photoSlots() with the builder; photos per deal id
  (packPhotos:<id>); from Settings (no deal) the step only explains. Preview / setup show an empty cover as a dashed
  "Your cover photo goes here" (P.placeholder); the PDF and link show a plain pale box.
  ADDRESS: the pack's property details come from the saved deal: DealPack.splitAddress(name) ("36 Kellet Avenue, Leyland
  PR25 5TE" -> address / town / postcode) plus any beds / type / epc / sqm kept on it; a pack made before is re-split; the
  draft is per deal (never another deal's details); the Margate example only when setup is opened from Settings.
- V2 (8 Oct 2026, hand-off design_handoff_deal_pack_v2, replaces the fixes hand-off; A-C were already built):
  PAGES by weight, not 2 a page: DealPack.paginate fills pages of 6 units in the chosen order (summary 2, figures 3,
  exits 2, rent 2, EPC 1, area 2, photos 3, fee 2, next 2); all 9 = cover + 4 pages, summary + figures = cover + 1.
  Blocks keep their natural height (flex:none); area map 170px, photo grid 290px, exits columns 100 / 130 / rest.
  Summary: the note only if there is one (no empty quotes), then a key-figure panel (#f6f3ec, radius 12; label left,
  value 700 28px in the brand colour), then the 4 tiles. Fee: terms only if any (PDF and link). Setup step 5 starts with
  the name "Standard pack" (Save works at once). Checked: no page overflows in any look for flip / BRR / R2R with every
  section, photos, a long note, other costs and bridging.
- LOOK IN THE PREVIEW (v2 section F, 8 Oct 2026): 12b's fixed bar has "Look" / "This pack only · template unchanged" and a
  Classic / Editorial / Bold / Memo switch (44px) above PDF / Copy link / Share. A tap sets p.look on the pack (and its
  saved deal) only, never the template, redraws the pages in place keeping the scroll, and forgets the cached link so the
  next link carries the new look. p.html sets body class look-<look>: section headings as on that look's PDF pages
  (Classic brand-colour caps, Editorial serif, Bold white on brand, Memo monospace). .pk-pages bottom padding 100px:
  ~24px clear of the taller bar (test-browser checks 8-60px).
- SETUP PREVIEW (third 14c hand-off): "Preview pack" beside "Step n of 4" on every step and "Preview the full pack · N pages"
  on step 4 open a full-screen preview (real pages, Done, a Classic / Editorial / Bold / Memo switch that changes the look
  live; Done returns to the same step). Figures: the deal's when setup was opened from a deal (Pack.start), else the
  spreadsheet example (Calc.ledger({})); the sub line says which.
- Entry: Save (sourcer) -> "Saved. What next?" sheet (Make a deal pack PRO); a Deal pack button on each
  saved deal; Settings -> Deal pack (templates sheet, or setup when there is none). Privacy policy has a Deal packs section.

## Removed: Every strategy (#compare) and the old Client report (#report) (7 Oct 2026, hand-off design_handoff_remove_compare_report)
- Both screens, their helpers (renderCompare, renderReport, openReport, reportSource, pdfInput, detailLines, paperPreview,
  PDF_LABELS) and CSS are gone; the deal pack replaces them. pdf.js stays (the saved-deals comparison's Download PDF).
- Old links: #compare -> #calculators, #report -> #saved, by history.replaceState in route() (GONE), so Back never lands
  on them. goBack(): #saved-compare -> #saved; anything else -> where it was opened from, or the Calculator.
- Save is the only button in the other calculators' bar (full width, primary); Max price keeps Use as my offer. The
  sheet after Save offers Make a deal pack only; saved cards have Deal pack (no Client report); saved compare has no
  report button; Settings has no Report branding row (the deal pack's step 3 is the branding). The old Report branding
  name (deal-analyser:report .by) starts the deal pack's business name. Setup and Prefs wording say "Deal pack".
  (Notes above that mention Compare, the client report or Report branding describe the app before this change.)

## Bridging in one place (design 1b, 14 Oct 2026, hand-off design_handoff_bridging_1b; replaces the 11a bridge block)
- The separate Bridging quotes screen (#bridge, built the same day from Ashley's own spec: bridge.js, bridgeui.js,
  test-bridge.js) and the old pill-row Bridging calculator screen are GONE. #bridge and #c/bridging redirect to #c/brr
  (GONE in route()); Bridging is no longer in the pill row. CALCS 'bridging' and Calc.bridgingEffect stay in calc.js
  (tested; old saved deals), but nothing on screen uses them. The "effect on your deal" section went with the screen.
- Bridging is ONE section of How you'll pay (switch now reads Mortgage | Bridging). With Bridging on there are no Lender
  pays / Deposit tiles; instead FIVE slider rows (rent-row style: label, typed box, 36px −/+, scrubber, sub line), app.js
  BRIDGE_ROWS: bridgeNet (Net loan, valueWindow like the money sliders, steps 500/100/25), bridgeRatePct (Interest, % a
  month, 0-2, steps of 0.01 so 0.87 / 0.88 are one tap apart), bridgeMonths (1-24, 1), bridgeLegal (0-5,000, 50), bridgeValuation (0-2,000, 25), bridgeBroker (0-5,000, 50); a typed figure
  may go past the top. Then the Gross loan tile ("WORKED OUT", never typed), the answer tile (Cost of the bridge in amber,
  "N% of the net loan, over 9 months", Lender sends / Interest a month / You repay), red messages (net loan £0; rate above
  3% a month), and the "How it adds up" fold (openFold 'bridgeWork'; one fold open at a time with the letting figures).
  Then Mortgage payments ("Bridge instead") and Your own money in.
- MATHS (calc.js bridgeOf / bridgeFigures / BRIDGE_FIGS): interest = net x ((1 + rate%)^months - 1) (rolled up and COMPOUNDING
  monthly on the net, Ashley 15 Oct 2026; 1b first said simple); gross = net + interest; upfront = arrangement (a % of the net
  loan) + legal + valuation + broker; exit fee = a % of the net loan, paid when you repay; repay = gross + exit; cost =
  interest + upfront + exit = L.bridgeCost (lets: added to cash left in and total in, ROI and months back recomputed; flip: off the profit; the pin
  tag "Includes £X bridging"). Own money with a bridge = price - net + stamp duty + legal + refurb + other + furnishing +
  upfront (a net above the price pays towards the costs; never below £0); own.deposit = max(0, price - net), own.bridge =
  upfront, own.mortgage = net, own.interest = the rolled-up interest. Cash left = own money - (refinance - gross): the same
  identity as before. Calc.funding: rows add Bridge legal / valuation / broker fees; loan = the net (repaid as the gross).
  Starting figures: see Ashley's answers below; layered like every figure (example <
  My usual figures < typed for this deal), saved with the deal; Reset (pin) covers them, Clear figures leaves them alone.
  Checked against the design's own example (230k / 125k / 30k / 2k, BTL, its £97,500 net): £759 left in, 128.5% ROI,
  Weak deal 1/4, £10,009 cost, gross £104,959, own money £68,300 (those figures are the design's: simple interest, no
  arrangement or exit fee; the app has since added both, see below).
- Your own money in with a bridge: the bar is the cost parts (Calc.ownParts: sg-deposit "Price less the net loan", stamp
  duty, legal, refurb, other, furnishing, sg-bridge "Bridge legal, valuation and broker"), the bridging loan (net) beside
  the total, caption "The rolled-up interest (£X) is repaid from the refinance." (sale for a flip); Breakdown = the funding
  rows. With Mortgage, everything is as before (own vs loan bar).
- My usual figures has a fourth group, Bridging loan (interest, legal, valuation, broker; tag "Example figure"); the net
  loan is per deal, so it is not there. 10 figures in all.
- ASHLEY'S ANSWERS (15 Oct 2026), all built:
  - 2b LINKED: Lender pays and Deposit are ONE slider with Mortgage selected (lets): .lk2b, "Lender pays" box (mint) and
    "Deposit" box (amber), an amber track with a mint fill, −/+ (1%), "= £X of the price" / "= £Y from you". Either box or
    the slider writes ltv AND depositPct (setLink). calc.js ledger() works out depositPct = 100 - ltv itself (the main
    screen only; the other calculator screens keep their own), so the lender lends the same share of the price at the
    start as of the end value at the refinance. The flip keeps its single Deposit tile, linked the same way. My usual
    figures: saving ltv or depositPct sets the other to 100 less it.
  - MONTHS SLIDER: a sixth bridge figure, bridgeMonths (1-24, step 1, default 9, " mo"), between Interest and Legal;
    "How long you'll have the bridge. Interest is charged for each month". BRIDGE_MONTHS is gone; bridgeOf uses it.
  - NET LOAN STARTS AT 75% OF THE PRICE (Calc.BRIDGE_NET_PCT) while not typed, and follows the price; sub line "The cash
    sent at completion: 75% of the price until you change it" (typed: "Covers N% of the price"). Because the bridge's
    cost then moves with the price, ledger() fitPrice works the flip, recycle and payback prices out with the cost
    recalculated at each price (tested: the flip price still lands on 25.0%). Reset puts an untyped bridge figure back
    to untyped (ledgerStart['typed:' + id]), so the net follows the price again. Other starting figures as the hand-off.
  - QUOTES SCREEN: removed completely (it is in the git history if ever wanted).
  - NO FUNDING TO START WITH (Ashley, 15 Oct 2026: "see the BRR results without any funding, and just select that if
    they want"): the How you'll pay switch is now No funding | Mortgage | Bridging and a new phone starts on No funding
    (localStorage deal-analyser:fundMode 'cash' | 'mortgage' | 'bridge'; an older phone with deal-analyser:brrBridge on
    keeps Bridging). Calc.ledger(deal, fund) takes 'cash' | 'mortgage' | 'bridge' (false = mortgage, true = bridge, so
    old callers and tests are unchanged); L.fund says which. 'cash': depositPct is 100 (you pay the whole price), nothing
    borrowed, own money = price + stamp duty + refurb + legal (+ furnishing / other); the BRR RESULTS (cash left, ROI,
    monthly, flip profit) are identical to Mortgage, because a mortgage only changes who pays at the start. Calc.funding
    gives loan kind 'cash' (no loan row, "Total to pay £X, all from you."). Screen with No funding: no linked slider and
    no deposit; a let keeps ONE box, "Lender pays at the refinance" (the refinance share of the end value still decides
    the BRR); a flip has nothing to ask and no mortgage payments block; the own-money total has no loan beside it; the
    mortgage payments tile reads "No loan · You buy with your own cash until the refinance". Saved deals remember it
    (d.fund; older ones: bridge or mortgage). test-browser.js seeds fundMode 'mortgage' for the older checks and has its
    own No funding block.
  - ARRANGEMENT AND EXIT FEES, COMPOUNDING (Ashley said yes, 15 Oct 2026, to the audit's suggestions): two more bridge
    figures, bridgeArrangePct (Arrangement fee, 0-5%, 0.05 steps, starts 2%, paid upfront from your money, a share of the
    net loan) and bridgeExitPct (Exit fee, 0-3%, starts 1%, paid when you repay, added to what you repay); interest now
    compounds monthly. The starting 2% / 1% are the old Bridging calculator's own. Eight bridge rows now: net, interest,
    months, arrangement, exit, legal, valuation, broker; My usual figures has both new ones (12 figures). Own money's bridge
    part is arrangement + legal + valuation + broker ("Bridge arrangement, legal, valuation and broker fees"); own.totalIn
    adds the rolled-up interest and the exit fee, so it still equals the calculator's total in. The answer tile's "You
    repay" is gross + exit; the fold lists gross, exit fee, "You repay at the end", then the fees and the total cost.
  On the test deal (125k price): net £93,750, interest £7,420.62, fees £4,425 upfront + £937.50 exit, cost £12,783.12,
  gross £101,170.62, repay £102,108.12; the example deal's BTL then leaves £3,033 in (0/4 targets) instead of pulling money out.

## Maths audit (15 Oct 2026, Ashley: "check all the maths")
- test-audit.js re-works the figures from first principles (its own tax slices and formulas, never calc.js's) over ~43,000
  checks on random deals: stamp duty / LBTT / LTT at every band edge and published examples (SDLT £300k = £5,000, £500k second
  home = £40,000; LBTT £300k = £4,600; LTT £300k = £4,500), every exit with No funding / Mortgage / Bridging (monthly, annual,
  cash left, ROI, months back, own money, bridge cost, the cash-left identity), flip profit and margin, the recycle / flip /
  payback prices (tried £1 either side), the Max price tool, rent to rent, buying a home. All agree.
- One fix from it: the price solvers (recycle, flip, payback) compared with a bare <=, so a price landing exactly on a whole
  pound could come out £1 low from floating-point rounding; they now allow 1e-6.
- Things the maths deliberately does NOT include (Ashley's sheets, or the 1b design): interest on a purchase mortgage or
  bridge while the works run beyond the bridge's own interest, selling costs on a flip,
  void periods during the works, tax on profit. (Arrangement and exit fees and compounding bridge interest WERE on this
  list; added the same day, see Bridging in one place.)

## One style for the whole app (restyle, 15-16 Oct 2026, hand-off design_handoff_restyle)
- Every old-style screen (warm paper, serif figures, outlined cards, uppercase eyebrows) now uses the calculator's parts. The BRR
  calculator screen itself did not change. README names map here as: slider6 = scrubber(), f6 / n6 = the .rent-row figure row
  (numBox + nudge + scrubber + sub line), p6 = .pin, picker = segPicker(opts, value, onPick, {cls,label}) (.segmented.s6, scrolls
  sideways past 4 options), fold = fold(). The accent stays --mint (the README's --acc). Extra tokens --part-blue/pink/tan/coral.
- Type and chrome: header 62px with a 36px back / gear circle and a 700 17px title (Compare says "Compare", everything else "BRR
  Calculator"); page titles .pg-title / .pg-lede; tab bar and sticky-bar are card-coloured with 24px top corners; buttons
  .primary / .sec; the serif font is gone from the app (index.html). Instrument Serif stays only for the client link page p.html
  (its Editorial look), so fonts/ and the sw precache keep it.
- Saved deals (4b): .d6 cards (28px round tick label.chk, name + "calc . when", result in its verdict colour, dashed row with
  note / Deal pack (sourcers) / 32px delete). Compare is the bottom bar: "Compare N deals" or a disabled "Tick 2 or more to compare".
- Compare saved deals (4c): .c6 cards (rank circle, ROI 30px, three stats: Monthly profit, Money in, Left in or Breakeven; Annual
  profit dropped), controls card with two segPickers (Run every deal as, Rank by), Download PDF as a .sec button (.c6-pdf).
- Other calculators (4e: Max price, BTL, HMO BTL, SA BTL): a pinned .pin panel (title, Save, a segPicker over every strategy
  (.pin-seg), the answer in .pin-fig), "How X does" stat card, "Your figures" cards where every figure is buildField = the one slider
  (ranges: DEAL_ROWS money windows, RENT_RANGE for the rest, with insurance / depositPct / ltv added; unknown ids use 3x their
  example), a "How it adds up" fold (Max price: its sum), "Test an offer", and Max price's bottom bar ("Use as my offer" only; Save
  is in the panel, so the other calculators have no bar). ledgerRow now draws .lg-stat rows. These screens set body.ledger.
- Skipped on purpose: 4d (a deal's detail page: the deal feed is not in this app) and the old client report (removed earlier).
  Usual figures, the deal pack builder, Setup and Settings were already on these parts.
- Old CSS deleted (.deal, .cmp, .fig-card, .result-card, .strat-pill(s), .pills, .working, .eyebrow.sect, .hero-fig ...).

## Buy | Rent to rent in one calculator (design 10a, 26 Oct 2026, hand-off design_handoff_10a_r2r)
- The pinned panel's title row is Calculator, a Buy | Rent to rent switch (modeSwitch, segPicker class mode-seg: 30px, 44px tap
  area, max 200px) and Save. The exit pill and Reset moved to the row under it, beside the eyebrow. The footer link "Renting it
  from someone else? Rent to rent" is gone. Panel padding 8px 18px 10px, big figure 34px, side box 18px; collapsed Buy panel <= 250px.
- Rent to rent = #c/r2rhmo | #c/r2rsa (renderR2R, rebuilt): panel = Monthly profit (green at the monthly target, amber below it,
  red when negative), side box ROI "on your money in" (cashRoiVerdict), tiles "Your own money in" (totalIn) and "Profit a year",
  the verdict strip; then the R2R HMO / R2R SA tiles (each its own monthly profit /mo), then three folds (Money in, Income,
  Costs a month) shut to start, one open at a time, each closed row = first three figures + total on the right (fold().tot:
  money in ink, income green, costs amber) and a caption. No Figures | Results switch, no Reset-less "Total money in" card any more.
  Rows come from R2R_ROWS (ranges as the hand-off). Maths unchanged (r2rhmo / r2rsa compute).
- SA has its OWN "units" figure (default 1), passed to the calculator as rooms (r2rEff), so the HMO's rooms never carry over; old
  saved r2rsa deals map rooms to units on opening (openDeal). Saved deals carry mode: 'buy' | 'r2r'; one saved from R2R reopens on
  Rent to rent with its kind picked. The switch's Rent to rent goes to the kind last used (r2rKind), else the letting preference.
- Calc.r2rVerdict wording (hand-off): 3/3 "Good deal" (green), 2/3 "Close" (amber), else "Misses your targets" (red); the detail
  lists the missed targets; the payback chip shows the real months, "Back in 6 months (10.2)" / "(never)". Tests updated.
- Buy: recycle / flip price button restyled (1px green border, 16px radius, "Use price" 36px pill). The deal labels (End value
  (GDV), Refurb costs, Legal costs) and order were already as the hand-off asks. NOT built: the hand-off's "do the maths fixes first"
  (design_handoff_maths_fixes was not in the upload; no "While the works happen" card exists in this app) and its mock's SA example
  figures (this app keeps the spreadsheet's own R2R SA example, so R2R SA shows its sheet figure, not the mock's £108).

## Ashley's rules (all kept from the Deal Analyser)
- Only the YELLOW cells in her spreadsheets are editable fields. Never add an input that is not a yellow cell (one
  named exception, approved by Ashley on 6 Oct 2026: "Any other costs", see Design 7a).
  test-calcs.js holds the yellow-cell list per calculator (YELLOW) and fails on any extra field. Max price and Bridging
  have no spreadsheet; their fields are her own design.
- STAMP DUTY IS CALCULATED ONLY: no box anywhere, Max price included; a stored stampDutyOverride is ignored. The flip has
  no selling / holding extras.
- Flip target 25% of end value to start (Calc.FLIP_TARGET; now the person's own, see Own targets). FLIP BANDS (Ashley, 5 Oct 2026), everywhere a flip margin is coloured
  (hero, % chip, exit tile, Compare, the other calculators' working, the PDF): 25%+ green ✓; 20% up to 25% amber, "an
  OK flip", ~ (Calc.FLIP_OK); below 20% red ✗, "Thin flip". Judged on the figure shown (one decimal), so
  19.96% shows 20.0% and is amber.
  FLIP VERDICT (Ashley, 6 Oct 2026; replaces the 5 Oct bands): Calc.flipVerdict(margin, target) returns 'good' at the target or more (green ✓), 'ok' from target - 5 points (Calc.flipOkFrom, never below 0%; amber ~), 'bad' below (red ✗), null for a non-number; target defaults to the saved deal-analyser:targets.flip (25 to start). Judged on the figure shown (one decimal): 24.96% shows 25.0% and is good. Titles: Good flip, OK flip (amber), Thin flip (red, with a profit), Loss-making flip (profit £0 or less, red, whatever the target). The verdict chip reads "25% margin (amber from 20%)" when ok; ok counts as a miss (0/1) but its chip is amber (dealVerdict targets carry a tone). The targets sheet's flip hint reads "Profit as a share of end value · amber from Y%" and follows the target live. app.js flipCls turns 'ok' into the amber colour class. A deal saved on the Flip exit shows its margin (✓ ~ ✗) on its saved card. Done in both apps the same day (Ashley chose both).
- ROI on cash left in: red below 50%, green at 50%+.
- Every let (BTL, HMO, SA) needs £500 a month profit (Calc.MONTHLY_PROFIT_TARGET, monthlyProfitVerdict; annual uses the
  same verdict).
- Months to get money back: green <= 6, amber <= 24, red beyond or never (Calc.paybackVerdict).
- Money sliders (end value, price, refurb, legal) cover a window of 60%-140% of the figure (valueWindow), re-centred when
  left near an end or typed outside; a figure of 0 uses the usual range. Rent sliders: stretchTop, capped at 4x the usual
  top. Typing is never limited.
- Tap targets are 44px or more.
- Figures are shared by id across every calculator (mortgage rate, rooms, purchase figures...), so each is typed once.
  Figures layer: spreadsheet example < My usual figures < typed for this deal (Calc.withUsual). Saved deals keep their
  numbers.
- Exit names: Flip, BTL, HMO, SA (pinned panel: Flip, BRR → BTL, BRR → HMO, BRR → SA).

## Things worth remembering
- The shell here breaks on apostrophes inside heredocs: write scripts to a file with the Write tool, then run them.
- Browser preview: a fresh tab has empty storage and shows onboarding; HTTP-cache the page with ?v=N when re-testing.
- Ashley is non-technical: plain words, short summary at the end of every message, no file names unless asked.

## Tidy-up (Dec 2026): dead code removed
- Removed unused code: newDeal, LETTINGS, MAIN_STRATS / stratMore, the choice-field builder (buildChoice; no calculator has a choice field now) and the CSS .choice, .r2r-total, .r2r-brk. Cache v39.
- Stale notes: the older sections above describe the pre-10a rent to rent screen (Figures | Results switch, "Rent to rent" back button) and the pill-row strategies. The 10a and "One style" sections are the truth; the Figures | Results switch (viewSwitch) is now used by the Buy screen only.

## Check of the whole app (23 Dec 2026, Ashley: "keep improving the app. check everything")
- SAVED DEALS now show the same figures as the Calculator. Before, a main-screen deal's card and the saved comparison ignored
  its way out (HMO / SA) and its bridging. calc.js savedRow(d, asId) is the one place: it goes through Calc.ledger(data,
  fund).exits[exit]. RUN_AS = the "Run every deal as" list (Flip, BRR -> BTL / HMO / SA, then the other calculators);
  savedExit / savedFund / savedUnits read old deals. A flip has no monthly profit or cash left (null), so it ranks last on
  Monthly profit and its compare card shows Profit when sold / Margin / Return on money in. A deal with no price or end
  value shows "-" and "No price or end value". A compare card opens the deal on the strategy it was compared as.
- SAVE is the app's own sheet (no browser prompt): a name box, or "Update <name>" when the deal on screen was opened from
  Saved or just saved (localStorage deal-analyser:openDeal; same kind of screen only; Clear figures drops the link; its note
  stays) with "Or save it as a new deal" under it. If the phone's storage is full it says so (store() returns false). A
  saved deal's name is edited with its note.
- BACK keeps the way out you were on; "opens on your usual letting" applies only at launch and on the Calculator tab
  (`opening` flag in app.js). Changing address closes any open sheet.
- OTHER CALCULATORS (Max price, BTL, HMO BTL, SA BTL) are linked at the foot of the main screen (.oc-row).
- FIXED, caused by the Dec tidy-up (v39): the .ab10-seg.n2/.n3/.n4 rules had been deleted, so the option switches in Settings
  and Buying a home stacked. The class name is built in code ('ab10-seg n' + count): never delete by a plain text search.
  Other built names: sg-*, sw-*, k-*, and ids starting lg- f- u- hb- tg-.
- Money: "-" is the true minus sign, and pennies under zero read £0 (never "-£0"). pdf.js clean() turns the minus and arrow
  back to plain characters. Typing boxes are all 16px or more (smaller makes an iPhone zoom in); an empty £ box shows a faint
  0; pennies pasted into a whole-pound box are dropped.
- Light theme contrast: tokens --loan, --goodTxt, --proInk. Base h2 / h3 / section now match the app (no capitals, no outline).
- DEAL PACK: says how it was bought (Cash to buy / Bridging loan to buy / Deposit at purchase); no "?" badge without a
  business name; empty EPC and size boxes left out; client headings from DealPack.secTitle ("Exit strategy" when there is
  one, "Fee and terms", "Photos"); the builder keeps the SECS names.
- Removed: pk/ and six2/ (42 leftover test screenshots). test-saved.js is new; test-browser.js runs its sections four at a
  time (about 30 seconds). Run the test files side by side.
