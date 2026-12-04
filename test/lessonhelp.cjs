// Browser test for the lesson and game fixes of the 2026-12-04 UX review (fix plan section D):
// - Find C step 1: a wrong key keeps the black-key picture (no note names), two wrong keys make the help glow
// - the arrow after lesson 1 opens lesson 2, not a song
// - backing out of a lesson and coming back the same day picks up on the same step
// - The C Chord: three keys pressed together finish the "together" step; one at a time does not
// - "What note is this?" hides the keyboard; Mystery Melodies has no keyboard and a 🔊 per card
// - game nests mark the next one; the lesson map draws its road; the coop has weekday letters
// usage: node test/lessonhelp.cjs [shotsDir]
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || 'shots';
  require('fs').mkdirSync(out, { recursive: true });
  const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) process.exitCode = 1; };
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await ctx.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await page.goto('file://' + process.cwd() + '/dist/index.html');
  await page.locator('#start').dispatchEvent('pointerdown'); await page.waitForTimeout(900);
  const ev = (f, a) => page.evaluate(f, a);
  const tap = (m) => ev((m) => window.__cp.noteIn(m, 'tap'), m);
  const bubble = () => ev(() => document.querySelector('#lessonBubble').textContent);
  const targets = () => ev(() => [...document.querySelectorAll('#lessonKb .target')].length);

  // Find C, step 1 (black keys in twos): wrong keys
  await ev(() => window.__cp.openLesson(1, 0)); await page.waitForTimeout(300);
  await tap(62); await page.waitForTimeout(100); // D, a white key
  const b1 = await bubble();
  check(!/[A-G]/.test(b1.replace(/[^A-Z♯]/g, '')) && b1.includes('⚫'), `wrong key keeps the picture, no letters: "${b1}"`);
  check(await targets() === 0, 'one wrong key: no glow yet');
  await tap(64); await page.waitForTimeout(100);
  check(await targets() > 0, 'two wrong keys in a row: the key to find glows');
  await page.screenshot({ path: `${out}/lessonhelp-findc-wrong.png` });

  // back out on step 2, come back: same step
  await ev(() => window.__cp.lessonStep(1)); await page.waitForTimeout(200);
  await ev(() => window.__cp.show('level')); await page.waitForTimeout(200);
  await ev(() => window.__cp.openLesson(1, 0)); await page.waitForTimeout(300);
  check(await ev(() => window.__cp.L.step) === 1, 'reopening the lesson today goes back to step 2');

  // finish Find C: the arrow goes to lesson 2
  await ev(() => window.__cp.lessonStep(2)); await page.waitForTimeout(300);
  for (const m of [60, 72, 60]) { await page.waitForFunction(() => !window.__cp.L.locked); await tap(m); await page.waitForTimeout(1300); }
  await page.waitForFunction(() => document.querySelector('#party.show'), null, { timeout: 10000 });
  await page.click('#partyNext');
  await page.waitForTimeout(400);
  const after = await ev(() => ({ screen: document.querySelector('.screen.active').id, li: window.__cp.L.li, step: window.__cp.L.step }));
  check(after.screen === 'lesson' && after.li === 1 && after.step === 0, `after lesson 1 the arrow opens lesson 2 ${JSON.stringify(after)}`);

  // round 2: after level 1's last lesson the arrow opens a level 1 song the kid hasn't played
  await ev(() => { const p = window.__cp.progress; ['findc', 'de', 'highlow'].forEach((id) => { p.lessons[id] = true; }); window.__cp.openLesson(1, 3); window.__cp.lessonStep(1); });
  await page.waitForTimeout(300);
  for (const tune of [['C', 'D', 'E'], ['E', 'D', 'C'], ['C', 'D', 'E', 'D', 'C']]) {
    for (const l of tune) { await page.waitForFunction(() => !window.__cp.L.locked); await tap({ C: 60, D: 62, E: 64 }[l]); await page.waitForTimeout(120); }
    await page.waitForTimeout(1300);
  }
  await page.waitForFunction(() => document.querySelector('#party.show'), null, { timeout: 10000 });
  await page.click('#partyNext'); await page.waitForTimeout(500);
  const song = await ev(() => ({ screen: document.querySelector('.screen.active').id, level: window.__cp.P.song && window.__cp.P.song.level }));
  check(song.screen === 'play' && song.level === 1, `after level 1's last lesson the arrow opens a level 1 song ${JSON.stringify(song)}`);
  // High and Low's play-in-time step has no staff (level 1 hasn't met it): just the falling notes
  await ev(() => { window.__cp.openLesson(1, 2); window.__cp.lessonStep(3); }); await page.waitForTimeout(500);
  check(await ev(() => document.querySelector('#lessonStaff').style.display === 'none'), 'High and Low rhythm step: no staff');

  // The C Chord: the "together" step
  await ev(() => { const i = window.__cp.LEVELS[9].lessons.findIndex((l) => l.id === 'chordc'); window.__cp.openLesson(10, i); window.__cp.lessonStep(1); });
  await page.waitForTimeout(300);
  await tap(60); await page.waitForTimeout(700); await tap(64); await page.waitForTimeout(700); await tap(67); await page.waitForTimeout(100);
  check(await ev(() => !window.__cp.L.done), 'chord step: C, E, G one at a time is not a chord');
  await tap(60); await tap(64); await tap(67); await page.waitForTimeout(100);
  check(await ev(() => window.__cp.L.done), 'chord step: C, E, G together passes');

  // note-name quiz: no keyboard
  await ev(() => { window.__cp.openLesson(4, 0); const L = window.__cp.L; window.__cp.lessonStep(L.lv.lessons[0].steps.findIndex((s) => s.type === 'name')); });
  await page.waitForTimeout(300);
  check(await ev(() => document.querySelector('#lessonKb').parentElement.style.display === 'none'), 'What note is this?: keyboard hidden');
  await page.screenshot({ path: `${out}/lessonhelp-name-quiz.png` });

  // Mystery Melodies: no keyboard, a 🔊 per card, next nest marked
  await ev(() => window.__cp.show('learn')); await page.waitForTimeout(200);
  await page.click('#learn [data-quiz=mystery]'); await page.waitForTimeout(300);
  check(await ev(() => document.querySelectorAll('#quizCards .next').length === 1), 'Mystery Melodies: one nest marked next');
  await page.click('#quizCards [data-qi="0"]', { force: true });
  await page.waitForFunction(() => window.__cp.quizzes.Q.ready, null, { timeout: 20000 });
  const says = await ev(() => [!document.querySelector('#quizKb'), document.querySelectorAll('#quizChoices [data-say]').length]);
  check(says[0] && says[1] >= 2 && says[1] === (await ev(() => window.__cp.quizzes.Q.cards.length)), 'Mystery Melodies: no keyboard, a 🔊 under each card ' + JSON.stringify(says));
  await page.screenshot({ path: `${out}/lessonhelp-mystery.png` });

  // Egg Rush nests: next marked
  await ev(() => window.__cp.show('learn')); await page.waitForTimeout(200);
  await page.click('#learn [data-pick=rush]'); await page.waitForTimeout(300);
  check(await ev(() => document.querySelector('#gameCards .next')?.dataset.i === '0'), 'Egg Rush: the first nest is marked next');

  // map road, coop weekdays
  await ev(() => window.__cp.show('map')); await page.waitForTimeout(400);
  check(await ev(() => document.querySelectorAll('#mapPath path').length === 3 && document.querySelector('#mapPath .todo').getAttribute('d').length > 20), 'lesson map draws the road');
  await ev(() => window.__cp.show('nest')); await page.waitForTimeout(300);
  check(await ev(() => document.querySelectorAll('#nestCal .wd').length === 7), 'coop calendar has weekday letters');

  check(!errs.length, 'no page errors ' + errs.join(' | '));
  await browser.close();
})();
