// The song screen: four big tools plus the 🧰 drawer at iPad, Safari-tab, portrait and phone sizes; settings
// that a stray tap changes show a back-to-normal pill; speed is per song; fair eggs (share of notes right,
// none for slapping the keyboard); wrong keys get a cross; a key held while leaving is let go.
// Usage: node test/songscreen.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  let ok = true;
  const check = (c, msg) => { console.log(`${c ? 'PASS' : 'FAIL'} ${msg}`); ok = ok && c; };
  const errs = [];
  const open = async (w, h) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
    await page.goto('file://' + process.cwd() + '/dist/index.html');
    await page.locator('#start').dispatchEvent('pointerdown'); await page.waitForTimeout(800);
    return page;
  };
  const box = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);

  for (const [w, h] of [[1024, 768], [1024, 664], [768, 1024], [844, 390]]) {
    const page = await open(w, h);
    await page.evaluate(() => { window.__cp.progress.hands = 'rh'; window.__cp.openSong('twinkle', 'songs'); });
    await page.waitForTimeout(300);
    const big = await page.evaluate(() => [...document.querySelectorAll('#play .playtools > .btn')].filter((b) => b.offsetParent).map((b) => b.id));
    check(big.join() === 'btnListen,btnHint,btnRestart,btnBeat,btnTools', `${w}x${h}: four big tools and 🧰 (${big})`);
    for (const id of big) {
      const r = await box(page, '#' + id);
      check(r.w >= 44 && r.h >= 44 && r.x >= 0 && r.r <= w && r.b <= h, `${w}x${h}: #${id} ${Math.round(r.w)} px, on screen`);
    }
    if (w === 1024 && h === 768) { const r = await box(page, '#btnListen'); check(r.w >= 68, `iPad: big tools about 72 px (${r.w})`); }
    await page.click('#btnTools');
    const inside = await page.evaluate(() => [...document.querySelectorAll('#moreTools .btn')].filter((b) => b.offsetParent).map((b) => b.id));
    check(['playRec', 'btnEcho', 'btnSpot', 'btnSpeed', 'btnHands', 'btnClef', 'btnLetters'].every((id) => inside.includes(id)), `${w}x${h}: 🧰 holds the other tools (${inside})`);
    for (const id of inside) {
      const r = await box(page, '#' + id);
      check(r.w >= 44 && r.x >= 0 && r.r <= w && r.y >= 0 && r.b <= h, `${w}x${h}: 🧰 #${id} ${Math.round(r.w)} px, on screen`);
    }
    const st = await box(page, '#playStaff'), mt = await box(page, '#moreTools');
    check(mt.y >= st.b - 1, `${w}x${h}: the open 🧰 does not cover the staff (${Math.round(mt.y)} >= ${Math.round(st.b)})`);
    await page.mouse.click(w / 2, h - 5); // a tap elsewhere closes it
    check(await page.evaluate(() => document.querySelector('#moreTools').hidden), `${w}x${h}: a tap elsewhere closes the 🧰`);
    const staff = (await box(page, '#playStaff')).h;
    await page.evaluate(() => { document.querySelector('#play').classList.add('realkeys'); });
    await page.waitForTimeout(200);
    const staff2 = (await box(page, '#playStaff')).h;
    check(staff2 > staff * 1.2, `${w}x${h}: with a real piano the staff grows (${Math.round(staff)} -> ${Math.round(staff2)} px)`);
    await page.close();
  }

  const page = await open(1024, 768);
  // right hand only: one staff, no faded left hand
  await page.evaluate(() => { window.__cp.progress.hands = 'rh'; window.__cp.openSong('twinkle', 'songs'); });
  check(await page.evaluate(() => !window.__cp.P.drawn.lh), 'right hand only draws one staff');
  // the clef is drawn, never typed
  check(await page.evaluate(() => !!document.querySelector('#btnClef svg') && !/[\u{1D11E}\u{1D122}]/u.test(document.querySelector('#play').textContent)), 'the clef button draws its clef');
  // speed is for one song; hand, clef, letters show a pill and one tap resets them
  await page.evaluate(() => { window.__cp.progress.hands = 'rh'; window.__cp.openSong('twinkle', 'songs'); });
  await page.click('#btnTools'); await page.click('#btnSpeed');
  check(await page.evaluate(() => window.__cp.progress.speed) === 0.75, 'speed tap slows down');
  await page.click('#btnLetters'); await page.click('#btnHands');
  check(await page.isVisible('#btnNormal'), 'changed settings show the back-to-normal pill');
  await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
  check(await page.evaluate(() => window.__cp.progress.speed === undefined && document.querySelector('#btnSpeed').textContent === '🐇'), 'a new song starts at normal speed');
  check(await page.isVisible('#btnNormal'), 'letters off still shows the pill on the next song');
  await page.click('#btnNormal');
  check(await page.evaluate(() => window.__cp.progress.letters === true && !window.__cp.progress.hands && !window.__cp.progress.clefFlip), 'one tap puts hand, clef and letters back');
  check(!(await page.isVisible('#btnNormal')), 'the pill goes away');

  // wrong key: a cross (the .bad flash)
  await page.evaluate(() => window.__cp.openSong('peck', 'songs')); // starts on E
  await page.evaluate(() => window.__cp.noteIn(61, 'tap'));
  const bad = await page.evaluate(() => { const k = document.querySelector('#playKb .bad'); return k ? getComputedStyle(k, '::before').content : ''; });
  check(/✖/.test(bad), 'a wrong key shows a cross: ' + bad);

  // fair eggs
  const playAll = (slips) => page.evaluate((slips) => {
    const { P, noteIn } = window.__cp;
    let k = 0;
    while (P.e < P.events.length && !document.querySelector('#party.show')) {
      if (slips.includes(k)) noteIn(P.events[P.e].need[0].m + 1, 'tap');
      P.events[P.e].need.forEach((n) => noteIn(n.m, 'tap'));
      k++;
    }
    return P.events.length;
  }, slips);
  const result = () => page.evaluate(() => ({ eggs: document.querySelectorAll('#partyEggs span:not([style])').length, days: JSON.stringify(window.__cp.progress.days) }));
  const closeParty = () => page.evaluate(() => document.querySelector('#party').classList.remove('show'));
  await page.evaluate(() => window.__cp.openSong('twinkle', 'songs'));
  const n = await playAll([3, 10, 20, 30]);
  check((await result()).eggs === 2, `twinkle with 4 slips in ${n} notes: 2 eggs`);
  check(await page.textContent('#partyHome') === '⬅️', 'the party back button goes back to the list');
  await closeParty();
  // flat hand: every white key at once, over and over
  const days = (await result()).days;
  await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
  await page.evaluate(() => { const { noteIn } = window.__cp; for (let r = 0; r < 40 && !document.querySelector('#party.show'); r++) [60, 62, 64, 65, 67, 69, 71, 72].forEach((m) => noteIn(m, 'tap')); });
  const slap = await result();
  check(slap.eggs === 0 && slap.days === days, `slapping the keyboard: ${slap.eggs} eggs, no daily credit`);
  check(!/BAWK/.test(await page.textContent('#partyTitle')), 'no egg: the card does not cheer');
  await closeParty();
  // a three-finger fist (C D E together) over and over: the right notes inside it don't count
  await page.evaluate(() => window.__cp.openSong('eggs', 'songs'));
  await page.evaluate(async () => {
    const key = (m) => document.querySelector(`#playKb [data-m="${m}"]`);
    for (let r = 0; r < 60 && !document.querySelector('#party.show'); r++) {
      [60, 62, 64].forEach((m, f) => key(m).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 20 + f, pointerType: 'touch' })));
      await new Promise((ok) => setTimeout(ok, 60));
      [60, 62, 64].forEach((m, f) => key(m).dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 20 + f, pointerType: 'touch' })));
      await new Promise((ok) => setTimeout(ok, 80));
    }
  });
  await page.waitForTimeout(300);
  check(await page.evaluate(() => !!document.querySelector('#party.show')), 'the fist reached the end of the song');
  const fist = await result();
  check(fist.eggs === 0 && fist.days === days, `C D E fist: ${fist.eggs} eggs, no daily credit`);
  await closeParty();
  // a careful kid playing chords the song asks for is not a fist: plain twinkle above already gave 2 eggs

  // a key held down while leaving is let go
  await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
  await page.evaluate(() => document.querySelector('#playKb [data-m="60"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: 'touch' })));
  await page.evaluate(() => window.__cp.show('songs'));
  await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
  check(await page.evaluate(() => !document.querySelector('#playKb .held')), 'a key held while leaving is not drawn pressed on return');

  // free play: back with a finger still on a key leaves cleanly
  await page.evaluate(() => window.__cp.show('free')); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#freeKb [data-m="60"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, pointerType: 'touch' })));
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#free [data-go]').click()); await page.waitForTimeout(300);
  check(await page.evaluate(() => !document.querySelector('#free').classList.contains('active')), 'free play: one back tap leaves with a key held');
  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await browser.close();
  process.exit(ok ? 0 : 1);
})();
