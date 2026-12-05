// Grown-ups' page: holding 📊 in the coop opens it (a tap doesn't), one card per kid with lessons, songs,
// game eggs and the notes missed most; wrong keys in a song are counted once per note.
// usage: node test/parent.cjs [shotsDir]
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || 'shots';
  require('fs').mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await ctx.addInitScript(() => { Object.defineProperty(window, 'speechSynthesis', { value: undefined }); });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  await page.goto('file://' + process.cwd() + '/dist/index.html');
  await page.locator('#start').dispatchEvent('pointerdown'); await page.waitForTimeout(900);
  const solve = () => page.evaluate(() => { const [a, b] = document.querySelector('.gsum b').textContent.split('+').map(Number); document.querySelector(`.gsum [data-sum="${a + b}"]`).click(); }).then(() => page.waitForTimeout(300));
  const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); if (!ok) process.exitCode = 1; };

  // a song: two wrong keys on the first note count once, one on the next note counts again
  await page.evaluate(() => window.__cp.openSong(window.__cp.SONGS[0].id)); await page.waitForTimeout(400);
  const first = await page.evaluate(() => window.__cp.P.events[0].need[0]);
  const wrong = first.m === 62 ? 64 : 62;
  await page.evaluate((w) => { window.__cp.noteIn(w, 'tap'); window.__cp.noteIn(w, 'tap'); }, wrong);
  check(await page.evaluate((l) => window.__cp.progress.missed[l] === 1, first.label), `a wrong key is counted once per note (${first.label})`);
  await page.evaluate(() => {
    const p = window.__cp.progress;
    p.lessons = { [window.__cp.LEVELS[0].lessons[0].id]: true, [window.__cp.LEVELS[0].lessons[1].id]: true };
    p.songs[window.__cp.SONGS[0].id] = 3;
    p.games = { ...(p.games || {}), rush1: 2, ft1: 3 };
    p.missed = { ...p.missed, 'F♯': 7 };
  });
  // a second kid
  await page.evaluate(() => { const k = window.__cp.players.add('sunny', 'Robin'); window.__cp.players.save({ songs: {}, lessons: {}, days: {} }, k.id); });

  await page.evaluate(() => window.__cp.show('nest')); await page.waitForTimeout(300);
  await page.click('#btnParent'); await page.waitForTimeout(300);
  check(await page.evaluate(() => !document.querySelector('#parent').classList.contains('active')), 'a tap does not open it');
  check(/hold for 3 seconds/.test(await page.evaluate(() => document.querySelector('#toast').textContent)), 'a tap says how to open it');
  const box = await page.locator('#btnParent').boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down(); await page.waitForTimeout(1700); await page.mouse.up();
  await page.waitForTimeout(300);
  check(await page.evaluate(() => !document.querySelector('#parent').classList.contains('active')), 'holding 1.7 s is not enough any more');
  await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down(); await page.waitForTimeout(3200); await page.mouse.up();
  await page.waitForTimeout(300);
  check(await page.evaluate(() => !!document.querySelector('.gsum') && !document.querySelector('#parent').classList.contains('active')), 'holding 3 s asks a grown-up sum first');
  // a wrong answer closes it
  await page.evaluate(() => { const [a, b] = document.querySelector('.gsum b').textContent.split('+').map(Number); [...document.querySelectorAll('.gsum [data-sum]')].find((x) => x.dataset.sum !== 'x' && +x.dataset.sum !== a + b).click(); });
  await page.waitForTimeout(200);
  check(await page.evaluate(() => !document.querySelector('.gsum') && !document.querySelector('#parent').classList.contains('active')), 'a wrong answer does not open it');
  await page.mouse.move(box.x + 10, box.y + 10); await page.mouse.down(); await page.waitForTimeout(3200); await page.mouse.up();
  await page.waitForTimeout(300);
  await solve();
  check(await page.evaluate(() => document.querySelector('#parent').classList.contains('active')), 'holding 3 s and the right answer opens it');
  await page.screenshot({ path: `${out}/parent.png` });
  const cards = await page.evaluate(() => [...document.querySelectorAll('#parentCards .pcard.kid')].map((c) => c.textContent.replace(/\s+/g, ' ')));
  check(cards.length === 2, `one card per kid (${cards.length})`);
  check(/Lessons ?2 \/ 40/.test(cards[0]) && /Songs played ?1 \//.test(cards[0]) && /Perfect \(3 eggs\) ?1/.test(cards[0]), 'lessons and songs counted');
  check(/Egg Rush ?2 \//.test(cards[0]) && /Fresh Tunes ?3 \//.test(cards[0]), 'game eggs per game');
  check(/F♯ 7×/.test(cards[0]) && cards[0].indexOf('F♯') < cards[0].indexOf(first.label + ' 1×'), 'notes missed most, most first');
  check(/Nothing yet/.test(cards[1]), 'second kid: nothing missed yet');
  // song names and words: one choice for the whole app, here only (no 🏷️ buttons on the song screens)
  check(await page.evaluate(() => !document.querySelector('.namesbtn') && !document.querySelector('[data-kidset="realNames"]')), 'no per-screen or per-kid names switch any more');
  check(await page.evaluate(() => document.querySelector('[data-names="chicken"]').classList.contains('on')), 'chicken names and words to start');
  await page.click('[data-names="real"]'); await page.waitForTimeout(200);
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('chicken-piano-names')).real === true && document.querySelector('[data-names="real"]').classList.contains('on')), 'traditional names and words chosen and saved');
  // the song screen follows it: title and the words under the notes
  await page.evaluate(() => window.__cp.openSong('eggs')); await page.waitForTimeout(500);
  const trad = await page.evaluate(() => ({ title: document.querySelector('#playTitle').textContent, words: [...document.querySelectorAll('.ly')].map((t) => t.textContent).join(' ') }));
  check(/^\S+ Hot Cross Buns/.test(trad.title) && /Scrambled Eggs/.test(trad.title) && /^Hot cross buns!/.test(trad.words), `song screen shows the traditional name and words (${trad.title} / ${trad.words.slice(0, 24)})`);
  await page.evaluate(() => window.__cp.show('parent')); await page.waitForTimeout(300);
  await page.click('[data-names="chicken"]'); await page.waitForTimeout(200);
  await page.evaluate(() => window.__cp.openSong('eggs')); await page.waitForTimeout(500);
  check(await page.evaluate(() => /^Scram- bled eggs/.test([...document.querySelectorAll('.ly')].map((t) => t.textContent).join(' '))), 'back to the chicken words');
  await page.evaluate(() => window.__cp.show('parent')); await page.waitForTimeout(300);
  await page.click(`[data-kid="${await page.evaluate(() => window.__cp.players.current().id)}"][data-kidset="all"]`); await page.waitForTimeout(200);
  check(await page.evaluate(() => window.__cp.progress.all === true), "the open-all switch works for the kid who is playing");
  // the layout: one vertical scrolling column of cards, kids first, What's new last
  const lay = await page.evaluate(() => {
    const el = document.querySelector('#parentCards'), cards = [...el.querySelectorAll('.pcard')];
    const tooSmall = [...el.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent.trim());
    return { sideways: el.scrollWidth > el.clientWidth + 2, first: cards[0].classList.contains('kid'), last: cards[cards.length - 1].id, ids: cards.map((c) => c.id).filter(Boolean), tooSmall, font: getComputedStyle(cards[0]).fontSize };
  });
  const news = await page.evaluate(() => { const c = document.querySelector('#newsCard'); return { h: Math.round(c.getBoundingClientRect().height), shown: [...c.querySelectorAll('.pnews li')].filter((li) => !li.closest('details')).length, more: !!c.querySelector('details') }; });
  check(news.shown <= 5 && news.h < 1200, `What's new shows at most five lines, the rest behind Show more (${JSON.stringify(news)})`);
  check(!lay.sideways && lay.first && lay.last === 'newsCard', `vertical grid, kids first, What's new last (${JSON.stringify(lay.ids)})`);
  check(['timingCard', 'usbCard', 'homeCard', 'backupCard'].every((id) => lay.ids.includes(id)), 'timing, USB keyboard, Home Screen and backup cards are there');
  check(!lay.tooSmall.length && lay.font === '17px', `buttons at least 44 px, 17 px text (${lay.tooSmall.join(', ')} ${lay.font})`);
  check(/No backup yet/.test(await page.locator('#backupCard').textContent()), 'no backup yet: the card nudges');
  await page.screenshot({ path: `${out}/parent-grid.png` });
  // home screen: a visible grown-ups' door with the same hold
  await page.click('#parentBack'); await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelector('#nest').classList.contains('active')), 'back goes to where it was opened from');
  await page.evaluate(() => window.__cp.show('home')); await page.waitForTimeout(300);
  const g = await page.locator('#btnGrownups').boundingBox();
  check(!!g && g.height >= 44, 'home has a grown-ups button');
  await page.mouse.move(g.x + 10, g.y + 10); await page.mouse.down(); await page.waitForTimeout(3200); await page.mouse.up(); await page.waitForTimeout(300);
  await solve();
  check(await page.evaluate(() => document.querySelector('#parent').classList.contains('active')), 'holding it 3 s opens the grown-ups page');
  await page.click('#parentBack'); await page.waitForTimeout(300);
  check(await page.evaluate(() => document.querySelector('#home').classList.contains('active')), 'and back goes home');
  check(!errs.length, `no page errors ${errs.join(' | ')}`);
  await browser.close();
})();
