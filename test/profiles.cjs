// Players: old progress moves into player 1; a second kid gets their own eggs; the picker shows at launch.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/fonts\.(googleapis|gstatic)/, (r) => r.abort());
  const url = 'file://' + process.cwd() + '/dist/index.html';
  await page.goto(url);
  // a device that played before players existed: 2 lessons and a 3-egg song
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('chicken-piano-v1', JSON.stringify({ songs: { clucky: 3 }, lessons: { l1a: true, l1b: true }, letters: false })); });
  await page.reload();
  const hatch = () => page.locator('#start').dispatchEvent('pointerdown').then(() => page.waitForTimeout(900));
  await hatch();
  const coop = () => page.evaluate(() => document.querySelector('#coop .cnt').textContent.trim());
  const r = {};
  r.migrated = await coop(); // 🥚 5
  r.firstScreen1 = await page.evaluate(() => document.querySelector('.screen.active').id);
  r.letters = await page.evaluate(() => window.__cp.progress.letters);

  // add a second kid: avatar Sunny, no name typed
  await page.click('#btnWho'); await page.waitForTimeout(300);
  // a short tap on ➕ does not add anyone; holding it does
  await page.click('#players [data-add]'); await page.waitForTimeout(300);
  r.shortTapOpens = await page.evaluate(() => document.querySelector('#editor').classList.contains('show'));
  await page.click('#players [data-add]', { delay: 1400 }); await page.waitForTimeout(300);
  r.placeholder = await page.evaluate(() => document.querySelector('#edName').placeholder);
  await page.screenshot({ path: (process.argv[2] || '.') + '/players-new.png' });
  await page.click('#edAvatars [data-av="sunny"]');
  await page.click('#edYes'); await page.waitForTimeout(400);
  r.secondName = await page.evaluate(() => window.__cp.players.current().name);
  r.secondEggs = await coop();
  r.secondColor = await page.evaluate(() => document.documentElement.style.getPropertyValue('--ck-body'));
  // the second kid wins a song
  await page.evaluate(() => { window.__cp.progress.songs.clucky = 2; });
  await page.evaluate(() => window.__cp.openSong('clucky'));
  await page.evaluate(() => window.__cp.show('home'));
  // typing a name doesn't play notes
  await page.click('#btnWho'); await page.waitForTimeout(300);
  const second = await page.evaluate(() => window.__cp.players.current().id);
  await page.click(`#players [data-edit="${second}"]`); await page.waitForTimeout(300);
  await page.fill('#edName', 'Max');
  await page.focus('#edName'); await page.keyboard.down('a');
  r.notesWhileTyping = await page.evaluate(() => document.querySelectorAll('.wkey.down').length);
  await page.keyboard.up('a');
  await page.fill('#edName', 'Max');
  await page.click('#edYes'); await page.waitForTimeout(300);
  await page.screenshot({ path: (process.argv[2] || '.') + '/players-who.png' });
  r.tiles = await page.evaluate(() => [...document.querySelectorAll('#players .pick .nm')].map((e) => e.textContent).join(','));

  // a new launch asks who is playing; picking player 1 shows their eggs again
  await page.reload();
  await hatch();
  r.firstScreen2 = await page.evaluate(() => document.querySelector('.screen.active').id);
  await page.click('#players [data-player="p1"]'); await page.waitForTimeout(400);
  r.backToFirst = await coop();
  await page.screenshot({ path: (process.argv[2] || '.') + '/players-home.png' });

  // a kid's editor has no bin any more: removing is on the grown-ups' page
  await page.click('#btnWho'); await page.waitForTimeout(300);
  await page.click(`#players [data-edit="${second}"]`); await page.waitForTimeout(300);
  r.noBin = await page.locator('#editor #edDel').count() === 0;
  await page.click('#edNo'); await page.waitForTimeout(300);
  // grown-ups' page: Remove asks in red, keeps their progress 7 days, and Bring back restores them
  await page.evaluate(() => window.__cp.parent.open('home')); await page.waitForTimeout(300);
  await page.evaluate((id) => window.__cp.players.save({ songs: { x: 1 } }, id), second);
  await page.click(`[data-unkid="${second}"]`); await page.waitForTimeout(300);
  r.redAsk = await page.evaluate(() => document.querySelector('#ask').classList.contains('danger') && document.querySelector('#askYesWord').textContent);
  await page.click('#askYes'); await page.waitForTimeout(300);
  r.left = await page.evaluate(() => window.__cp.players.list().map((p) => p.id).join(','));
  r.storedKept = await page.evaluate((id) => localStorage.getItem('chicken-piano-v1:' + id) !== null, second);
  r.restoreShown = await page.locator(`[data-restore="${second}"]`).count() === 1;
  await page.screenshot({ path: (process.argv[2] || '.') + '/players-removed.png' });
  await page.click(`[data-restore="${second}"]`); await page.waitForTimeout(300);
  r.back = await page.evaluate(() => window.__cp.players.list().map((p) => p.id).join(','));
  // after 7 days a removed player is deleted for good
  await page.evaluate((id) => { window.__cp.players.remove(id, Date.now() - 8 * 86400000); window.__cp.players.purge(); }, second);
  r.storedGone = await page.evaluate((id) => localStorage.getItem('chicken-piano-v1:' + id) === null, second);

  const ok = r.migrated === '🥚 5' && r.firstScreen1 === 'home' && r.letters === false && r.secondName === 'Sunny' && r.secondEggs === '🥚 0'
    && r.secondColor === '#ffe45c' && r.notesWhileTyping === 0 && r.tiles === 'Clucky,Max' && r.firstScreen2 === 'who'
    && r.backToFirst === '🥚 5' && r.noBin && r.redAsk === 'Remove' && r.left === 'p1' && r.storedKept && r.restoreShown && r.back === `p1,${second}` && r.storedGone && !r.shortTapOpens && r.placeholder === '✏️' && !errors.length;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${JSON.stringify(r)}${errors.length ? ' errors: ' + errors.join(' | ') : ''}`);
  await browser.close();
  process.exit(ok ? 0 : 1);
})();
