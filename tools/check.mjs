// Layout and behaviour checks in a real browser; exits with code 1 if any check fails.
//   node tools/check.mjs              all checks (desktop and phone sizes, every chapter of the playthrough)
//   node tools/check.mjs --self-test  negative tests: each assertion must reject a known-bad case
// The chapter checks run with prefers-reduced-motion so phases are short; layout at each stop is the same.
import { chromium } from 'playwright-core';
import { GPU_ARGS, findChromium, serve } from './lib.mjs';

const SLACK = 2; // px of rounding we tolerate
const inside = (r, b) => r.left >= b.left - SLACK && r.top >= b.top - SLACK && r.right <= b.right + SLACK && r.bottom <= b.bottom + SLACK;
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const pointIn = (p, b) => p.x >= b.left - SLACK && p.x <= b.right + SLACK && p.y >= b.top - SLACK && p.y <= b.bottom + SLACK;
// Uzbek words and letters that must not appear on the English page
const hasUzbek = txt => /o‘|g‘|\b(bilan|uchun|yil|qavat|minora|bosqich|ko‘rish)\b/i.test(txt);
const SIZES = [
  { name: 'desktop 1440x900', viewport: { width: 1440, height: 900 } },
  { name: 'desktop 1280x720', viewport: { width: 1280, height: 720 } },
  { name: 'laptop 1024x768', viewport: { width: 1024, height: 768 } },
  { name: 'phone 390x844', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  { name: 'phone 320x568', viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];

const failures = [];
let passed = 0;
function expect(ok, what) { if (ok) passed++; else failures.push(what); }

const { url, close } = await serve();
const browser = await chromium.launch({ executablePath: findChromium(), args: GPU_ARGS });

async function open(size, hash = '', motion = 'reduce') {
  const ctx = await browser.newContext({ ...size, reducedMotion: motion });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(String(e)));
  await page.goto(`${url}/index.html${hash}`);
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1', null, { timeout: 60000 });
  return page;
}
const rect = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); if (!el || el.closest('[hidden]')) return null; const r = el.getBoundingClientRect(); return r.width ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null; }, sel);
const state = page => page.evaluate(() => window.__eiffel.state());
// true if the playthrough reaches chapter `id` within 8 s (a real check: a timeout is a failure, not an exception)
const reached = (page, id) => page.waitForFunction(c => window.__eiffel.state().chapter === c, id, { timeout: 8000 }).then(() => true, () => false);

// Where the model may appear: the canvas, minus the card at the bottom on phones / the label on the left on desktops.
async function freeArea(page, card) {
  const vp = page.viewportSize(), c = await rect(page, card), wide = vp.width > 760;
  const a = { left: 0, top: 0, right: vp.width, bottom: vp.height };
  if (c && wide) a.left = c.right; else if (c) a.bottom = c.top;
  return a;
}
async function towerTopVisible(page, card) {
  const st = await state(page);
  if (st.height < 1) return true;
  const p = await page.evaluate(h => window.__eiffel.project(0, h, 0), st.height);
  return pointIn(p, await freeArea(page, card));
}
async function settle(page, ms = 1200) { await page.waitForFunction(() => !window.__eiffel.state().camMoving, null, { timeout: 20000 }); await page.waitForTimeout(ms); }

if (process.argv.includes('--self-test')) {
  const box = { left: 0, top: 0, right: 100, bottom: 100 };
  expect(hasUzbek('Ko‘rgazmani boshlash') && hasUzbek('Birinchi qavat'), 'hasUzbek() must see Uzbek text');
  expect(!hasUzbek('Watch it rise: the first level, 1887') && !hasUzbek('Eiffel’s company'), 'hasUzbek() must accept English text');
  expect(!inside({ left: 10, top: -20, right: 50, bottom: 50 }, box), 'inside() must reject a frame cut at the top');
  expect(!inside({ left: 10, top: 10, right: 130, bottom: 50 }, box), 'inside() must reject a frame past the right edge');
  expect(inside({ left: 10, top: 10, right: 90, bottom: 90 }, box), 'inside() must accept a frame within');
  expect(overlap({ left: 0, top: 0, right: 50, bottom: 50 }, { left: 40, top: 40, right: 90, bottom: 90 }) > 0, 'overlap() must see intersecting boxes');
  expect(overlap({ left: 0, top: 0, right: 50, bottom: 50 }, { left: 60, top: 0, right: 90, bottom: 50 }) === 0, 'overlap() must be 0 for separate boxes');
  // end to end: from the close Durandelle viewpoint the finished tower's top is off screen, so the check must fail
  const page = await open(SIZES[0], '#research');
  await page.evaluate(() => { window.__eiffel.setDate('1889-05-15'); window.__eiffel.view('durandelle'); });
  await page.waitForTimeout(400);
  expect(!(await towerTopVisible(page, '#dossier')), 'towerTopVisible() must fail when the top is cut off');
  await page.context().close();
} else {
  for (const size of SIZES) {
    const tag = size.name;
    const page = await open(size);
    const vp = page.viewportSize();
    const screen = { left: 0, top: 0, right: vp.width, bottom: vp.height };
    await settle(page, 1500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no horizontal scroll`);
    for (const b of ['#explore', '#to-research']) expect(inside(await rect(page, b) || { left: -1, top: -1, right: 1e5, bottom: 1e5 }, screen), `${tag}: intro button ${b} fully on screen`);
    expect(await towerTopVisible(page, '#intro'), `${tag}: intro shows the top of the tower`);
    expect(!hasUzbek(await page.textContent('#intro')), `${tag}: intro is in English by default`);
    expect(await page.evaluate(() => !!document.getElementById('lang-btn') && !!document.getElementById('theme-btn')), `${tag}: language and theme buttons exist`);

    await page.focus('#explore');
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id) === 'c-next', `${tag}: focus moves to "Next" when the tour starts`);
    const seen = new Set();
    for (let guard = 0; guard < 400 && seen.size < 10; guard++) {
      const st = await state(page);
      if (st.finished) break;
      const stop = ['hold', 'plate', 'dwell', 'orbit'].includes(st.phase) && !st.camMoving;
      if (!stop || seen.has(st.chapter)) { await page.waitForTimeout(80); continue; }
      seen.add(st.chapter);
      await page.waitForTimeout(500);
      const ch = st.chapter, cap = await rect(page, '#caption');
      expect(cap && inside(cap, screen), `${tag} ${ch}: wall label on screen`);
      const photo = await rect(page, '#ovcrop');
      if (photo && st.phase === 'hold') expect(inside(photo, await freeArea(page, '#caption')) && photo.top >= 30, `${tag} ${ch}: framed photo inside the free area`);
      const plate = await page.evaluate(() => document.getElementById('mplate').classList.contains('on'));
      if (plate) { const m = await rect(page, '#mplate'); expect(m && overlap(m, cap) === 0 && inside(m, screen), `${tag} ${ch}: print clear of the label and on screen`); }
      expect(await towerTopVisible(page, '#caption'), `${tag} ${ch}: top of the tower visible`);
      expect(!hasUzbek(await page.textContent('#caption')), `${tag} ${ch}: wall label is English`);
    }
    expect(seen.size === 10, `${tag}: all 10 chapters reached (${seen.size})`);
    await page.waitForFunction(() => window.__eiffel.state().finished, null, { timeout: 30000 });
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id) === 'replay', `${tag}: focus moves to "Replay" at the end`);
    await settle(page, 1500);
    expect(await towerTopVisible(page, '#ending'), `${tag}: ending shows the top of the tower`);
    expect(page.errors.length === 0, `${tag}: no page errors (${page.errors.join(' | ')})`);
    await page.context().close();
  }

  // behaviour, desktop, normal motion
  const page = await open(SIZES[0], '', 'no-preference');
  await page.evaluate(() => window.__eiffel.startTour());
  await page.keyboard.press('Escape');
  expect((await state(page)).finished, 'Escape ends the playthrough');
  await page.click('#replay');
  await page.waitForFunction(() => window.__eiffel.state().chapter === 'design');
  await page.click('#c-pause');
  await page.waitForTimeout(2500);
  await page.click('#c-next');          // now in 'down', paused
  await page.click('#c-pause');         // resume
  const t0 = Date.now();
  await page.waitForFunction(() => window.__eiffel.state().phase !== 'go', null, { timeout: 20000 });
  const goMs = Date.now() - t0;
  expect(goMs < 6500 + 1200, `after Pause → Next → Resume the chapter runs its normal length (${goMs} ms, expected ≈6500)`);
  await page.evaluate(() => { location.hash = 'autoplay'; });
  await page.waitForTimeout(500);
  await page.evaluate(() => { location.hash = 'research'; });
  await page.waitForTimeout(500);
  const rs = await state(page);
  const tourAttr = await page.evaluate(() => document.documentElement.dataset.tour);
  expect(rs.mode === 'research' && rs.phase === '' && tourAttr === undefined, `switching to research clears the playthrough state (phase "${rs.phase}", data-tour ${tourAttr})`);
  expect(page.errors.length === 0, `behaviour: no page errors (${page.errors.join(' | ')})`);
  await page.context().close();

  // free camera: level chips fly the camera, panning stays inside the exhibit (desktop, reduced motion keeps it quick)
  {
    const p = await open(SIZES[0], '', 'reduce');
    await settle(p, 1200);
    const chips = p.locator('.app.museum.free .tag:visible');
    expect(await chips.count() === 4, `free view shows four level chips (${await chips.count()})`);
    await p.locator('.tag').nth(1).click();
    const arrived = await p.waitForFunction(() => window.__eiffel.state().cam === 'l2' && !window.__eiffel.state().camMoving, null, { timeout: 8000 }).then(() => true, () => false);
    expect(arrived, 'clicking the 2nd-level chip flies the camera to that level');
    const near = await p.evaluate(() => window.__eiffel.state().target[1]);
    expect(Math.abs(near - 115) < 8, `the camera looks at the 2nd level (target y = ${near})`);
    // drag with the right button far to the side: the orbit centre must stay within the limits
    await p.mouse.move(700, 400); await p.mouse.down({ button: 'right' }); await p.mouse.move(100, 700, { steps: 12 }); await p.mouse.up({ button: 'right' });
    await p.waitForTimeout(300);
    const tg = await p.evaluate(() => window.__eiffel.state().target);
    expect(tg.every((v, i) => v >= [-140, 0, -140][i] - 2 && v <= [140, 330, 140][i] + 2), `panning is clamped to the exhibit (target ${tg})`);
    expect(p.errors.length === 0, `free camera: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
  // motion: off under reduced-motion systems; the Motion button; parallax and sway move the view only when on
  {
    const r = await open(SIZES[0], '', 'reduce');
    expect((await state(r)).motion === false && await r.evaluate(() => document.documentElement.dataset.motion) === 'reduced', 'reduced-motion systems start with decorative motion off');
    expect(await r.locator('#motion-btn').isDisabled(), 'the Motion button is disabled when the system asks for reduced motion');
    await r.context().close();
    const p = await open(SIZES[0], '', 'no-preference');
    expect((await state(p)).motion === true, 'decorative motion is on by default');
    await p.waitForFunction(() => window.__eiffel.state().date === '1889-05-26', null, { timeout: 20000 });
    const spot = () => p.evaluate(() => { const q = window.__eiffel.project(60, 0, 60); return [q.x, q.y]; });
    const moved = async ms => { const a = await spot(); await p.waitForTimeout(ms); const b = await spot(); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    await p.mouse.move(200, 200);
    await p.waitForTimeout(600);
    await p.mouse.move(1200, 600);
    const shift = await moved(1500);
    expect(shift > 0.5, `parallax and sway move the view when motion is on (${shift.toFixed(2)} px)`);
    await p.click('#motion-btn');
    expect((await state(p)).motion === false && await p.getAttribute('#motion-btn', 'aria-pressed') === 'false', 'the Motion button turns decorative motion off');
    await p.waitForTimeout(300);
    const still = await moved(1200);
    expect(still < 0.5, `the view stays still when motion is off (${still.toFixed(2)} px)`);
    await p.reload();
    await p.waitForFunction(() => document.documentElement.dataset.ready === '1');
    expect((await state(p)).motion === false, 'the Motion choice is remembered after a reload');
    await p.click('#motion-btn');
    expect((await state(p)).motion === true, 'the Motion button turns it back on');
    await p.click('#explore');
    await p.waitForFunction(() => window.__eiffel.state().chapter === 'design', null, { timeout: 8000 });
    expect(await p.evaluate(() => document.getElementById('c-title').classList.contains('swap')), 'chapter text fades in when motion is on');
    expect(p.errors.length === 0, `motion: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
  // walk on the ground: keyboard, drag-look, solid legs, limits, Esc (desktop)
  {
    const p = await open(SIZES[0], '', 'reduce');
    await settle(p, 1200);
    expect(await p.locator('#walk-btn').isVisible(), 'the Walk button is visible in the exhibit free view');
    await p.click('#walk-btn');
    const st0 = await state(p);
    expect(st0.walk === true && st0.pos[0] === 0 && st0.pos[1] === -200 && !(await p.locator('#intro').isVisible()) && await p.locator('#walkbar').isVisible(), 'Walk starts on the ground south of the tower and hides the intro card');
    await p.keyboard.down('w'); await p.waitForTimeout(900); await p.keyboard.up('w');
    const moved = (await state(p)).pos[1] + 200;
    expect(moved > 3 && moved < 9, `holding W walks forward at about 6 m/s (${moved.toFixed(1)} m in 0.9 s)`);
    await p.mouse.move(600, 400); await p.mouse.down(); await p.mouse.move(800, 400, { steps: 8 }); await p.mouse.up();
    expect(Math.abs((await state(p)).yaw) > 0.3, 'dragging turns the view');
    await p.evaluate(() => window.__eiffel.walkTo(46, 46)); await p.waitForTimeout(250);
    const [cx, cz] = (await state(p)).pos;
    expect(!(cx > 32.5 && cx < 60 && cz > 32.5 && cz < 60), `the tower legs are solid (pushed out to ${cx}, ${cz})`);
    await p.evaluate(() => window.__eiffel.walkTo(5000, 5000)); await p.waitForTimeout(250);
    const [bx, bz] = (await state(p)).pos;
    expect(bx <= 300 && bz <= 320, `the walk area is limited (${bx}, ${bz})`);
    await p.keyboard.press('Escape');
    expect((await state(p)).walk === false && await p.locator('#intro').isVisible() && !(await p.locator('#walkbar').isVisible()), 'Esc leaves Walk and brings the intro card back');
    expect(p.errors.length === 0, `walk: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
  // walk on a phone: thumb stick, layout, and the phone motion sensor (synthetic sensor events)
  for (const size of SIZES.filter(s => s.isMobile)) {
    const tag = size.name;
    const m = await open(size, '', 'reduce');
    await settle(m, 1200);
    const screen = { left: 0, top: 0, right: size.viewport.width, bottom: size.viewport.height };
    await m.tap('#walk-btn');
    expect(await m.locator('#stick').isVisible() && await m.locator('#gyro-btn').isVisible(), `${tag}: the thumb stick and the phone-look button show on a touch screen`);
    const bar = await rect(m, '#walkbar'), stk = await rect(m, '#stick');
    expect(bar && stk && inside(bar, screen) && inside(stk, screen) && overlap(bar, stk) === 0, `${tag}: walk bar and thumb stick are on screen and do not overlap`);
    await m.evaluate(() => {
      const s = document.getElementById('stick'), r = s.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const ev = (type, dy) => new PointerEvent(type, { pointerId: 7, clientX: x, clientY: y + dy, bubbles: true });
      s.dispatchEvent(ev('pointerdown', -45));
      window.__stickUp = () => s.dispatchEvent(ev('pointerup', -45));
    });
    await m.waitForTimeout(800);
    const fwd = (await state(m)).pos[1] + 200;
    await m.evaluate(() => window.__stickUp());
    expect(fwd > 2, `${tag}: the thumb stick walks forward (${fwd.toFixed(1)} m)`);
    await m.tap('#gyro-btn');
    expect(await m.waitForFunction(() => window.__eiffel.state().gyro === true, null, { timeout: 3000 }).then(() => true, () => false), `${tag}: the phone-look button turns the sensor on`);
    await m.evaluate(() => { const f = (a, b) => window.dispatchEvent(Object.assign(new Event('deviceorientation'), { alpha: a, beta: b, gamma: 0 })); f(100, 90); f(130, 90); f(130, 120); });
    const g = await state(m), want = 30 * Math.PI / 180;
    expect(Math.abs(g.yaw - want) < 0.05 && Math.abs(g.pitch - want) < 0.05, `${tag}: turning the phone turns the view (yaw ${g.yaw}, pitch ${g.pitch}; want ${want.toFixed(3)} each)`);
    // a tap's click can land a moment after tap() returns, so every step waits for the state it expects
    const gyroIs = (mm, v) => mm.waitForFunction(x => window.__eiffel.state().gyro === x, v, { timeout: 4000 }).then(() => true, () => false);
    await m.tap('#gyro-btn');
    expect(await gyroIs(m, false), `${tag}: the phone-look button turns the sensor off`);
    await m.tap('#gyro-btn');
    expect(await gyroIs(m, true), `${tag}: the phone-look button turns the sensor on again`);
    const gone = await gyroIs(m, false);
    expect(gone && (await m.textContent('#walk-note')).length > 0, `${tag}: with no sensor readings the button turns itself off and says so`);
    expect(m.errors.length === 0, `${tag}: walk on a phone: no page errors (${m.errors.join(' | ')})`);
    await m.context().close();
  }
  // ride up the tower (desktop). Reduced motion starts paused, so the slider is checked first; then the auto ride
  {
    const p = await open(SIZES[0], '', 'reduce');
    await settle(p, 1200);
    expect(await p.locator('#ride-btn').isVisible(), 'the Ride up button is visible in the exhibit free view');
    await p.click('#ride-btn');
    expect((await state(p)).ride === true && await p.locator('#ridebar').isVisible() && !(await p.locator('#intro').isVisible()), 'Ride up opens the ride bar and hides the intro card');
    expect((await state(p)).rideU === 0, 'a reduced-motion ride starts paused at the bottom');
    expect(!(await p.locator('#buildbar').isVisible()) && await p.locator('.app.museum.free').count() === 0, 'the build bar and level chips are hidden during the ride');
    await p.focus('#ride-scrub');
    await p.evaluate(() => { const e = document.getElementById('ride-scrub'); e.value = 800; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(400);
    const l3 = await p.evaluate(() => ({ s: window.__eiffel.state(), pt: window.__eiffel.project(0, 306, 0), vh: innerHeight, vw: innerWidth }));
    expect(l3.s.target[1] > 280, `at the 3rd level the camera looks at the tower (target y = ${l3.s.target[1]})`);
    expect(l3.pt.x > 0 && l3.pt.x < l3.vw && l3.pt.y > 0 && l3.pt.y < l3.vh, 'the summit is in view from the 3rd level');
    await p.keyboard.press('End');
    await p.waitForTimeout(400);
    const topv = await state(p);
    expect(topv.rideU === 1 && topv.target[1] < 280, `at the top the view turns out to the city (u = ${topv.rideU}, target y = ${topv.target[1]})`);
    await p.keyboard.press('Home');
    await p.waitForTimeout(300);
    expect((await state(p)).target[1] < 30, 'the slider Home brings the ride back to the ground');
    await p.keyboard.press('Escape');
    expect((await state(p)).ride === false && !(await p.locator('#ridebar').isVisible()) && await p.locator('#intro').isVisible(), 'Esc ends the ride and brings the intro card back');
    await p.click('#ride-btn');
    await p.click('#ride-exit');
    expect((await state(p)).ride === false, 'the Exit button ends the ride');
    expect(p.errors.length === 0, `ride (slider): no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
    const q = await open(SIZES[0], '', 'no-preference');
    await q.waitForFunction(() => window.__eiffel.state().date === '1889-05-26', null, { timeout: 20000 });
    await q.click('#ride-btn');
    await q.waitForTimeout(3500);
    const climbed = (await state(q)).rideU;
    expect(climbed > 0.05, `the ride climbs by itself when motion is on (u = ${climbed})`);
    await q.click('#ride-pause');
    const u1 = (await state(q)).rideU;
    await q.waitForTimeout(800);
    expect(Math.abs((await state(q)).rideU - u1) < 0.001, 'Pause stops the ride');
    expect(q.errors.length === 0, `ride (auto): no page errors (${q.errors.join(' | ')})`);
    await q.context().close();
  }
  // build slider and Build mode (desktop, reduced motion)
  {
    const p = await open(SIZES[0], '', 'reduce');
    await settle(p, 1200);
    expect(await p.locator('#buildbar').isVisible(), 'the build bar is visible in the exhibit free view');
    await p.focus('#build-scrub');
    await p.keyboard.press('Home');
    expect((await state(p)).date === '1887-01-26' && (await state(p)).height === 0, 'slider Home goes to the first day, no tower');
    await p.keyboard.press('End');
    expect((await state(p)).date === '1889-05-26', 'slider End goes to the last day');
    await p.keyboard.press('Home');
    await p.click('#build-btn');
    expect((await state(p)).build === true && await p.getAttribute('#build-btn', 'aria-pressed') === 'true', 'Build button turns Build mode on');
    const d0 = (await state(p)).height;
    await p.mouse.move(700, 600); await p.mouse.down(); await p.mouse.move(700, 250, { steps: 14 }); await p.mouse.up();
    const d1 = (await state(p)).height;
    expect(d1 > d0 + 20, `dragging up builds the tower (${d0} m -> ${d1} m)`);
    await p.mouse.move(700, 250); await p.mouse.down(); await p.mouse.move(700, 600, { steps: 14 }); await p.mouse.up();
    const d2 = (await state(p)).height;
    expect(d2 < d1, `dragging down unbuilds it (${d1} m -> ${d2} m)`);
    await p.click('#build-btn');
    expect((await state(p)).build === false, 'Build button turns Build mode off');
    await p.click('#build-btn');
    await p.click('#explore');
    expect((await state(p)).build === false && !(await p.locator('#buildbar').isVisible()), 'starting the tour turns Build mode off and hides the bar');
    expect(p.errors.length === 0, `build slider: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
  // opening time-lapse, language, theme, chapter dots, back, share (desktop, normal motion)
  {
    const p = await open(SIZES[0], '', 'no-preference');
    await p.evaluate(() => window.__eiffel.replayIntro());
    const growing = (await state(p)).height;
    expect(growing < 300, `time-lapse: the tower is still growing right after the intro starts (${growing} m)`);
    await p.waitForFunction(() => window.__eiffel.state().date === '1889-05-26', null, { timeout: 20000 });
    expect(Math.round((await state(p)).height) === 312, 'time-lapse ends on the finished tower');
    expect((await state(p)).lang === 'en' && !hasUzbek(await p.textContent('#intro')), 'English is the default language');
    await p.click('#lang-btn');
    expect((await state(p)).lang === 'uz' && hasUzbek(await p.textContent('#intro')) && (await p.evaluate(() => document.documentElement.lang)) === 'uz', 'language button switches the page to Uzbek');
    await p.click('#lang-btn');
    expect((await state(p)).lang === 'en', 'language button switches back to English');
    const bg0 = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await p.click('#theme-btn');
    expect(bg0 !== await p.evaluate(() => getComputedStyle(document.body).backgroundColor), 'theme button changes the page colours');
    await p.click('#explore');
    expect(await reached(p, 'design'), 'the tour starts on the first chapter');
    expect(await p.locator('.dot').count() === 10 && await p.locator('.dot[aria-current="step"]').count() === 1, 'ten chapter dots, one of them current');
    await p.click('#c-next');
    expect(await reached(p, 'down'), 'Next goes to the second chapter');
    await p.click('#c-prev');
    expect(await reached(p, 'design'), 'Back returns to the previous chapter');
    await p.locator('.dot').nth(4).click();
    expect(await reached(p, 'f1'), 'a chapter dot jumps to its chapter');
    await p.keyboard.press('ArrowRight');
    expect(await reached(p, 'f2'), 'the right arrow key goes to the next chapter');
    await p.click('#c-exit');
    expect(await p.locator('#share').isVisible(), 'the end card has a Share button');
    await p.click('#share');
    const shared = await p.waitForFunction(() => document.getElementById('share-note').textContent.length > 0, null, { timeout: 5000 }).then(() => true, () => false);
    expect(shared, 'Share reports what it did (copied link, or the address to copy)');
    expect(p.errors.length === 0, `time-lapse and controls: no page errors (${p.errors.join(' | ')})`);
    await p.context().close();
  }
}

await browser.close();
close();
for (const f of failures) console.log(`FAIL  ${f}`);
console.log(`${passed} passed, ${failures.length} failed`);
process.exitCode = failures.length ? 1 : 0;
