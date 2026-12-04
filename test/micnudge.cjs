// First run, the ears (mic) pill and the home "keep going" button:
// - a fresh device gets a welcome and a pulsing ▶ button that opens lesson 1
// - a song waiting with the ears off asks once to tap the ears (bubble + pulsing pill); playing a key first stops it
// - holding the pill for its status does not switch it on or off
// - ears on is remembered on this device and comes back by itself after the egg tap
// - a blocked microphone shows the grown-up how to allow it
const { chromium } = require('playwright');
let fails = 0;
const check = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };
const dir = process.argv[2] || '.';
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + __dirname + '/edc.wav'] });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, permissions: ['microphone'] });
  let page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const hatch = async () => { await page.locator('#start').dispatchEvent('pointerdown'); await page.waitForTimeout(1500); };
  // the ask: the pill pulses and shows 🎹🎶 inside itself (nothing is drawn over the screen)
  const tip = () => page.evaluate(() => document.querySelector('#mic').classList.contains('beg') && getComputedStyle(document.querySelector('#mic .ask')).display !== 'none');
  await page.goto('file://' + process.cwd() + '/dist/index.html');
  await hatch();

  // first run: the ▶ button pulses and opens the first lesson
  check(await page.evaluate(() => document.querySelector('#btnGo').classList.contains('pulse')), 'first run -> ▶ keep-going button pulses');
  check(await page.evaluate(() => !document.querySelector('#home .tbadge')), 'no number badge on the Learn tile');
  check(await page.evaluate(() => document.querySelector('#mic').getAttribute('aria-label')) === 'Ears off', 'ears start off on a new device');
  await page.screenshot({ path: dir + '/home-first-run.png' });
  await page.click('#btnGo', { force: true });
  await page.waitForTimeout(400);
  check(await page.evaluate(() => document.querySelector('#lesson').classList.contains('active') && window.__cp.L.lv.n === 1 && window.__cp.L.li === 0), '▶ opens level 1 lesson 1');

  // the lesson waits with the ears off and nothing played: the chicken asks for its ears once
  await page.waitForTimeout(12000);
  check(await tip(), 'lesson waiting, ears off -> "tap my ears" and the pill pulses with a piano picture');
  check(await page.evaluate(() => !document.querySelector('#earTip')), 'no bubble over the screen');
  await page.screenshot({ path: dir + '/ears-tip.png' });

  // a song where the kid taps keys on screen right away: no nagging
  await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
  check(!(await tip()), 'leaving the screen clears the bubble');
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__cp.noteIn(64, 'tap'));
  await page.waitForTimeout(12000);
  check(!(await tip()), 'kid plays a key on screen -> no ears bubble');

  // asked at most 3 times per kid: second and third ask, then quiet
  for (const n of [2, 3]) {
    await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
    await page.waitForTimeout(12000);
    check(await tip(), `song visit ${n}, nothing played -> asks again (ask ${n} of 3)`);
  }
  await page.evaluate(() => window.__cp.openSong('peck', 'songs'));
  await page.waitForTimeout(12000);
  check(!(await tip()) && await page.evaluate(() => window.__cp.progress.earsAsked) === 3, 'fourth visit -> no more asking for this kid');
  // tapping the pill turns the ears on
  await page.evaluate(() => { window.__cp.progress.earsAsked = 0; window.__cp.openSong('peck', 'songs'); });
  await page.waitForTimeout(12000);
  await page.click('#mic', { force: true });
  await page.waitForTimeout(1500);
  check(await page.evaluate(() => document.querySelector('#mic').classList.contains('on')) && !(await tip()), 'tap the pulsing pill -> ears on, pulse gone');

  // keep going: with level 1's lessons done, ▶ offers level 1 songs until two have eggs, then level 2 lesson 1
  const go = () => page.evaluate(() => { window.__cp.show('home'); const g = window.__cp.keepGoing(); return g.song ? 'song:' + g.song.level : 'lesson:' + g.lesson.join('.'); });
  await page.evaluate(() => { window.__cp.LEVELS[0].lessons.forEach((l) => { window.__cp.progress.lessons[l.id] = true; }); });
  const g1 = await go();
  await page.evaluate(() => { const s = window.__cp.keepGoing().song; window.__cp.progress.songs[s.id] = 1; });
  const g2 = await go();
  await page.evaluate(() => { const s = window.__cp.keepGoing().song; window.__cp.progress.songs[s.id] = 2; });
  const g3 = await go();
  check(g1 === 'song:1' && g2 === 'song:1' && g3 === 'lesson:2.0', `after level 1 lessons: ▶ ${g1}, ${g2}, then ${g3}`);
  await page.evaluate(() => { window.__cp.progress.lessons = {}; window.__cp.progress.songs = {}; });

  // holding the pill for status keeps it on
  await page.click('#mic', { delay: 1800 });
  await page.waitForTimeout(400);
  check(await page.evaluate(() => document.querySelector('#mic').classList.contains('on')), 'hold the pill for status -> ears stay on');
  check(await page.evaluate(() => /🎤 on/.test(document.querySelector('#toast').textContent)), 'hold shows the status line');

  // ears on is remembered: a reload turns them on after the egg tap
  await page.reload();
  await hatch();
  check(await page.evaluate(() => document.querySelector('#mic').classList.contains('on')), 'reload + egg tap -> ears on by themselves');
  check(await page.evaluate(() => !document.querySelector('#btnGo').classList.contains('pulse')), 'no welcome the second time');
  // turning them off is remembered too
  await page.click('#mic'); await page.waitForTimeout(400);
  check(await page.evaluate(() => !document.querySelector('#mic').classList.contains('on') && document.querySelector('#mic').getAttribute('aria-label') === 'Ears off'), 'tap -> ears off');
  await page.reload();
  await hatch();
  check(await page.evaluate(() => !document.querySelector('#mic').classList.contains('on')), 'reload after ears off -> stays off');
  await page.close();

  // blocked microphone: the toast tells a grown-up where to allow it
  page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError'); }; localStorage.clear(); });
  await page.goto('file://' + process.cwd() + '/dist/index.html');
  await page.locator('#start').dispatchEvent('pointerdown'); await page.waitForTimeout(1200);
  await page.click('#mic'); await page.waitForTimeout(600);
  check(await page.evaluate(() => /Microphone › Allow/.test(document.querySelector('#toast').textContent)), 'blocked mic -> how to allow it on iPad');
  await page.screenshot({ path: dir + '/mic-blocked.png' });
  await page.close();

  // no microphone at all: plain words, not just pictures
  page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotFoundError'); }; localStorage.clear(); });
  await page.goto('file://' + process.cwd() + '/dist/index.html');
  await page.locator('#start').dispatchEvent('pointerdown'); await page.waitForTimeout(1200);
  await page.click('#mic'); await page.waitForTimeout(600);
  check(await page.evaluate(() => /No microphone found/.test(document.querySelector('#toast').textContent)), 'no microphone -> "No microphone found"');

  await browser.close();
  process.exit(fails ? 1 : 0);
})();
