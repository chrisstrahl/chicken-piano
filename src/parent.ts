// Grown-ups' page: how each kid is doing, their settings, and the grown-up tools (timing check, USB keyboard,
// home-screen tip, songs, backup). Opened by holding 📊 in the coop or 👪 on the home screen for 3 s
// (grownup.ts), so little fingers don't land here. More words than the rest of the app, since it's for grown-ups.
// summarize() is plain data (Node tests use it); setupParent() draws it.
import { RUSH_STAGES, CLUCK_STAGES, TWINKLE_STAGES } from './barnyard.js';
import { EAR_STAGES } from './ear.js';
import { MYSTERY_STAGES, MOOD_STAGES } from './quiz.js';
import { FRESH_STAGES } from './sightread.js';
import { streak, dayKey } from './streaks.js';
import { esc as escHtml } from './dom.js';
import { KEYS, readRaw, keysOf, makeBackup, backupName, parseBackup, mergeBackup, lastFailedSave, writeJSON, type Store } from './storage.js';
import type { Level, Song, SongData, Player } from './types';
import type { Draft } from './scoreimport.js';
import type { Upload } from './uploads.js';
import type { PrivateSource } from './privatesongs.js';
import { WHATSNEW } from './whatsnew.generated.js';
import { holdGate } from './grownup.js';
import { removeAsk } from './lines.js';
import { KEEP_DAYS, type Removed } from './profiles.js';
import type { CalResult } from './calibrate.js';
import type { Ask, NoteSource } from './types';

// the free app that lets an iPad use a USB keyboard (Safari can't): MIDIWeb Browser by 5of12
export const MIDIWEB_URL = 'https://apps.apple.com/app/id6757226617';
// a backup older than this gets a reminder on the grown-ups' page
export const BACKUP_NAG_DAYS = 30;
// lines of What's new shown before "Show more"
export const NEWS_LINES = 5;
// the per-kid switches a grown-up can set for every kid here
export type KidSetting = 'all';

type Saved = {
  songs?: Record<string, number>; lessons?: Record<string, boolean>; days?: Record<string, number>;
  ears?: Record<string, number>; games?: Record<string, number>; rushBest?: Record<string, number>; missed?: Record<string, number>;
};
// one row per game: its name, its nest ids, and where its eggs are kept
export const GAME_ROWS: { name: string; ids: string[]; from: 'games' | 'ears' }[] = [
  { name: '🥚 Egg Rush', ids: RUSH_STAGES.map((s) => s.id), from: 'games' },
  { name: '📜 Fresh Tunes', ids: FRESH_STAGES.map((s) => s.id), from: 'games' },
  { name: '👂 Find it', ids: EAR_STAGES.map((s) => s.id), from: 'ears' },
  { name: '🎁 Mystery Melodies', ids: MYSTERY_STAGES.map((s) => s.id), from: 'games' },
  { name: '😊 Happy or Sad', ids: MOOD_STAGES.map((s) => s.id), from: 'games' },
  { name: '👏 Echo Game', ids: CLUCK_STAGES.map((s) => s.id), from: 'games' },
  { name: '⭐ Twinkle Twist', ids: TWINKLE_STAGES.map((s) => s.id), from: 'games' },
];

export function summarize(p: Saved, levels: Level[], songs: Song[], recordings: number, now = new Date()) {
  const lessons = p.lessons || {}, best = p.songs || {}, days = p.days || {};
  const allLessons = levels.flatMap((lv) => lv.lessons);
  const levelsDone = levels.filter((lv) => lv.lessons.every((l) => lessons[l.id])).length;
  const atLevel = (levels.find((lv) => !lv.lessons.every((l) => lessons[l.id])) || levels[levels.length - 1]).n;
  let practiced = 0;
  for (let i = 0; i < 28; i++) { const d = new Date(now); d.setDate(d.getDate() - i); if (days[dayKey(d)]) practiced++; }
  const games = GAME_ROWS.map((g) => {
    const saved = (g.from === 'ears' ? p.ears : p.games) || {};
    const got = g.ids.reduce((a, id) => a + (saved[id] || 0), 0);
    return { name: g.name, eggs: got, max: g.ids.length * 3, nests: g.ids.filter((id) => saved[id]).length, of: g.ids.length };
  });
  const rushTimes = Object.values(p.rushBest || {});
  const missed = Object.entries(p.missed || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return {
    streak: streak(days, now), practiced, today: days[dayKey(now)] || 0,
    lessons: allLessons.filter((l) => lessons[l.id]).length, lessonsOf: allLessons.length, levelsDone, atLevel,
    songs: songs.filter((s) => best[s.id]).length, songsOf: songs.length, perfect: songs.filter((s) => best[s.id] === 3).length,
    games, fastestRush: rushTimes.length ? Math.min(...rushTimes) : null, recordings, missed,
  };
}

export interface ParentApp {
  show: (screen: string) => void;
  ask: Ask;
  toast: (text: string, ms?: number) => void;
  // players: take out of the coop (kept KEEP_DAYS), bring back, and the ones waiting
  removePlayer: (id: string) => boolean;
  restorePlayer: (id: string) => Player | null;
  removedPlayers: () => Removed[];
  // a kid's switch (open all songs), for any kid
  kidSetting: (id: string, key: KidSetting, on: boolean) => void;
  // song names and words for the whole app: traditional (real) or chicken
  realNames: () => boolean;
  setRealNames: (real: boolean) => void;
  // the timing check (main.ts calibrate) and its saved delays per input
  calibrate: (done: (r: CalResult) => void) => void;
  lags: () => Partial<Record<NoteSource, number>>;
  resetLag: (source?: NoteSource) => void;
  // USB keyboards: can this browser use one, and which are plugged in
  midi: () => { supported: boolean; names: string[] };
  // recordings dropped to make room (recorder.ts), and dismissing that note
  trimmed: (id: string) => { at: number; mine: number; auto: number } | null;
  clearTrimmed: (id: string) => void;
  // open a song to play (after adding one)
  playSong: (id: string) => void;
  players: () => Player[];
  progressOf: (id: string) => Saved;
  recordingsOf: (id: string) => number;
  avatar: (p: Player) => string;
  levels: Level[];
  songs: Song[];
  store: Store;
  maxPlayers: number;
  limits: { recordings: number; mysongs: number; uploads: number };
  // a backup was loaded: re-read players, progress, songs
  reload: () => void;
  // the family's private song source (main.ts, src/privatesongs.ts)
  privateSongs: {
    source: () => PrivateSource | null;
    result: () => { added: number; skipped: { id: string; why: string }[] };
    connect: (repo: string, token: string) => Promise<string>; // '' when it worked, else the problem
    forget: () => void;
  };
  // songs uploaded as score files (main.ts, src/uploads.ts, src/scoreimport.ts)
  uploads: {
    list: () => Upload[];
    skipped: () => { id: string; why: string }[];
    max: number;
    read: (name: string, bytes: Uint8Array) => Draft; // throws an Error to show
    add: (song: SongData) => boolean; // false: no room
    remove: (id: string) => void;
    preview: (song: SongData) => boolean; // true: playing, false: stopped
  };
}

// "today", "3 days ago"
export function ago(at: number, now = Date.now()) {
  const d = Math.floor((now - at) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
}

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const bar = (n: number, of: number) => `<span class="pbar"><i style="width:${of ? Math.round((n / of) * 100) : 0}%"></i></span>`;

export function setupParent(app: ParentApp) {
  // hold 📊 in the coop, or 👪 on the home screen; the back arrow goes back there
  let from = 'nest';
  const open = (where: string) => { from = where; app.show('parent'); };
  holdGate($('#btnParent'), () => open('nest'), app.toast);
  holdGate($('#btnGrownups'), () => open('home'), app.toast);
  $('#parentBack').addEventListener('click', () => app.show(from));

  /* ---------- backup card: save everything to a file, load one back (merging, never replacing) ---------- */
  const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || !!(navigator as any).standalone; } catch (e) { return false; } };
  let note = '';
  function backupCard() {
    const at = Number(readRaw(app.store, KEYS.backupAt)) || 0;
    const kb = Math.ceil(keysOf(app.store).reduce((a, k) => a + k.length + (readRaw(app.store, k) || '').length, 0) * 2 / 1024);
    const full = lastFailedSave();
    return `<div class="pcard" id="backupCard">
      <div class="phead">💾 <b>Backup</b></div>
      <div class="prow"><span>Last backup</span><b>${at ? ago(at) : 'never'}</b></div>
      <div class="prow"><span>Saved on this ${standalone() ? 'home-screen app' : 'browser tab'}</span><b>${kb} KB</b></div>
      ${!at || Date.now() - at > BACKUP_NAG_DAYS * 86400000 ? `<div class="pwarn">💡 ${at ? `The last backup is over a month old.` : 'No backup yet.'} Save one now: Safari can clear saved progress, and a backup file is the only copy that survives it.</div>` : ''}
      ${full ? '<div class="pwarn">⚠️ This device ran out of room, so the oldest recordings were removed to keep progress safe.</div>' : ''}
      <div class="pbtns"><button class="btn" id="btnBackup">💾 Save backup file</button><button class="btn blue" id="btnRestore">📂 Load backup</button></div>
      ${note ? `<div class="pnote">${escHtml(note)}</div>` : ''}
      <p class="ptip">Safari can erase saved progress if the app isn't opened for a while, and on an iPad the Safari tab and the home-screen app each keep their own progress. Save a backup to Files now and then. Loading a backup adds its eggs, lessons, songs and recordings to what's here; nothing is lost.</p>
    </div>`;
  }
  function saveBackup() {
    const b = makeBackup(app.store);
    const file = new File([JSON.stringify(b)], backupName(b.at), { type: 'application/json' });
    const done = () => { writeJSON(app.store, KEYS.backupAt, b.at); note = '✅ Backup saved.'; render(); };
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Chicken Piano backup' }).then(done).catch((e) => { if (e.name !== 'AbortError') { download(file); done(); } });
    } else { download(file); done(); }
  }
  function download(file: File) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.style.display = 'none';
  document.body.appendChild(picker);
  picker.addEventListener('change', () => {
    const f = picker.files && picker.files[0];
    picker.value = '';
    if (f) f.text().then(loadBackup, () => { note = '❌ Couldn\'t read that file.'; render(); });
  });
  // exposed for tests: load a backup's text
  function loadBackup(text: string) {
    const b = parseBackup(text);
    if (!b) { note = '❌ That isn\'t a Chicken Piano backup (or it\'s from a newer version).'; render(); return null; }
    const r = mergeBackup(app.store, b, app.maxPlayers, app.limits);
    app.reload();
    const names = (l: string[]) => l.join(', ');
    note = `✅ Loaded the backup from ${new Date(b.at).toLocaleDateString()}.`
      + (r.merged.length ? ` Added to: ${names(r.merged)}.` : '') + (r.added.length ? ` New: ${names(r.added)}.` : '')
      + (r.skipped.length ? ` No room for: ${names(r.skipped)} (${app.maxPlayers} players max).` : '');
    render();
    return r;
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('#btnBackup, #btnRestore');
    if (!t) return;
    if (t.id === 'btnBackup') saveBackup(); else picker.click();
  });

  /* ---------- private songs card: songs from the family's own private GitHub repo ---------- */
  let privNote = '', privBusy = false;
  const esc = (t: string) => t.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' } as Record<string, string>)[c]);
  function privateCard() {
    const src = app.privateSongs.source(), r = app.privateSongs.result();
    return `<div class="pcard" id="privCard">
      <div class="phead">🔐 <b>Private songs</b></div>
      ${src ? `<div class="prow"><span>From</span><b>${esc(src.repo)}</b></div>
      <div class="prow"><span>Songs added</span><b>${r.added}</b></div>
      <div class="prow sub"><span>Last downloaded</span><b>${src.at ? ago(src.at) : 'never'}</b></div>
      ${src.error ? `<div class="pwarn">⚠️ ${esc(src.error)}${src.at ? ' Using the copy from last time.' : ''}</div>` : ''}
      ${r.skipped.length ? `<div class="pwarn">Skipped ${r.skipped.length}: ${r.skipped.slice(0, 8).map((x) => `<b>${esc(x.id)}</b> (${esc(x.why)})`).join(', ')}</div>` : ''}` : ''}
      <label class="pfield"><span>GitHub repo</span><input id="privRepo" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="chrisstrahl/chicken-piano-songs" value="${src ? esc(src.repo) : ''}"></label>
      <label class="pfield"><span>Token${src?.token ? ' (saved; leave empty to keep)' : ''}</span><input id="privToken" type="password" autocomplete="off" placeholder="github_pat_…"></label>
      <div class="pbtns"><button class="btn" id="btnPrivLoad"${privBusy ? ' disabled' : ''}>${privBusy ? '⏳ Loading…' : src ? '🔄 Load songs again' : '⬇️ Load songs'}</button>${src ? '<button class="btn blue" id="btnPrivForget">🗑 Remove</button>' : ''}</div>
      ${privNote ? `<div class="pnote">${privNote}</div>` : ''}
      <p class="ptip">Songs that can't go in the public app (like your own versions of today's hits) can live in a private GitHub repo as songs.json. They show up at the end of their level, open for everyone, on this device only. The token needs only read access to that one repo's Contents; it stays on this device and isn't put in backup files. The app checks for new songs each time it opens.</p>
    </div>`;
  }
  async function privLoad() {
    const repo = ($('#privRepo') as HTMLInputElement).value, token = ($('#privToken') as HTMLInputElement).value;
    privBusy = true; privNote = ''; render();
    const err = await app.privateSongs.connect(repo, token);
    privBusy = false;
    const r = app.privateSongs.result();
    // a failure is shown once: the card's warning when a source is kept, this note otherwise
    privNote = err ? (app.privateSongs.source()?.error ? '' : `❌ ${esc(err)}`) : `✅ ${r.added} song${r.added === 1 ? '' : 's'} ready.`;
    render();
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('#btnPrivLoad, #btnPrivForget');
    if (!t) return;
    if (t.id === 'btnPrivLoad') { if (!privBusy) privLoad(); return; }
    app.ask('🗑️ 🔐', 'Remove the private songs from this device?', () => { app.privateSongs.forget(); privNote = 'Private songs removed from this device. Load them again any time with the repo and token.'; render(); }, { danger: true, yes: 'Remove', no: 'Keep' });
  });


  /* ---------- add a song: a score file (MusicXML or MIDI) becomes a song every kid can play ---------- */
  let draft: Draft | null = null, upNote = '', playing = false, justAdded = '';
  const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '');
  // an added song with the same name or the same notes as the draft
  const twinOf = (s: SongData) => app.uploads.list().find((u) => norm(u.title) === norm(s.title) || u.notes === s.notes);
  const LEVEL_WORDS = ['', 'C D E', 'C to G', 'rests', 'up high', 'down low', '3/4 time', 'eighth notes', 'sharps and flats', 'bass clef', 'everything'];
  // 'F#m' -> 'F sharp minor' (words, not symbols: the iPad's fonts can lack music signs)
  const keyWords = (k: string) => k[0] + (k[1] === '#' ? ' sharp' : k[1] === 'b' ? ' flat' : '') + (k.endsWith('m') ? ' minor' : ' major');
  const levelName = (n: number) => `Level ${n}${LEVEL_WORDS[n] ? ` (${LEVEL_WORDS[n]})` : ''}`;
  function uploadCard() {
    const list = app.uploads.list(), skipped = app.uploads.skipped();
    let body = '';
    if (draft) {
      const s = draft.song, long = draft.notes > 300;
      body = `<div class="pdraft">
        <label class="pfield"><span>Song name</span><input id="upTitle" maxlength="60" value="${esc(s.title)}"></label>
        <label class="pfield"><span>Put it in</span><select id="upLevel">${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<option value="${n}"${n === s.level ? ' selected' : ''}>${levelName(n)}${n === s.level ? ' (our guess)' : ''}</option>`).join('')}</select></label>
        <div class="prow"><span>Notes in the tune</span><b>${draft.notes}</b></div>
        <div class="prow"><span>Key, time, speed</span><b>${esc(keyWords(s.key))} · ${s.time} · ${s.tempo} a minute</b></div>
        <div class="prow"><span>Left hand</span><b>${draft.hasLh ? 'from the file' : 'the app makes one'}</b></div>
        ${draft.warnings.map((w) => `<div class="pwarn">${esc(w)}</div>`).join('')}
        ${twinOf(s) ? `<div class="pwarn">⚠️ This looks like <b>${esc(twinOf(s)!.title)}</b>, which is already added. Adding it again makes a second copy.</div>` : ''}
        ${long ? '<div class="pwarn">This is a long piece. Kids usually do best with songs under 100 notes; an easy arrangement of just the tune works best.</div>' : ''}
        <div class="pbtns"><button class="btn" id="btnUpHear">${playing ? '⏹ Stop' : '▶️ Hear the start'}</button><button class="btn green" id="btnUpAdd">➕ Add song</button><button class="btn blue" id="btnUpCancel">✖ Cancel</button></div>
      </div>`;
    } else body = `<div class="pbtns"><button class="btn" id="btnUpPick">📂 Choose a score file</button></div>`;
    return `<div class="pcard" id="uploadCard">
      <div class="phead">🎼 <b>Add a song</b></div>
      ${body}
      ${upNote ? `<div class="pnote">${upNote}</div>` : ''}
      ${justAdded ? `<div class="pbtns"><button class="btn green" id="btnUpPlay">▶️ Play it now</button></div>` : ''}
      ${list.length ? `<div class="psec">Added songs <small>(${list.length} of ${app.uploads.max})</small></div>
      <div class="pups">${list.map((u) => `<div class="prow"><span>🎼 ${esc(u.title)} <small>${levelName(u.level)}</small></span><button class="btn small blue" data-unsong="${esc(u.id)}" aria-label="Remove ${esc(u.title)}">🗑</button></div>`).join('')}</div>` : ''}
      ${skipped.length ? `<div class="pwarn">Couldn't load ${skipped.length}: ${skipped.slice(0, 5).map((x) => `<b>${esc(x.id)}</b> (${esc(x.why)})`).join(', ')}</div>` : ''}
      <p class="ptip">Pick a score file: MusicXML (.musicxml, .mxl) or MIDI (.mid). MuseScore and most notation apps can export these, and many free scores online come as MusicXML or MIDI. No audio track is needed: the chicken plays the notes on its own piano and listens for them like any other song. Easy one-hand arrangements work best. The song shows up at the end of its level, open for every kid on this device, and goes along in backup files.</p>
    </div>`;
  }
  const picker2 = document.createElement('input');
  picker2.type = 'file'; // no accept list: iPad greys out .mid/.mxl files it doesn't recognise, so the app checks the file itself
  picker2.style.display = 'none';
  document.body.appendChild(picker2);
  picker2.addEventListener('change', async () => {
    const f = picker2.files && picker2.files[0];
    picker2.value = '';
    if (!f) return;
    upNote = ''; draft = null; justAdded = '';
    try {
      if (f.size > 8 * 1024 * 1024) throw new Error('That file is too big to be a score (over 8 MB).');
      draft = app.uploads.read(f.name, new Uint8Array(await f.arrayBuffer()));
    } catch (e) { upNote = `❌ ${esc((e as Error).message || String(e))}`; }
    render();
  });
  function stopHearing() { if (playing && draft) app.uploads.preview(draft.song); playing = false; }
  function readDraftFields() {
    if (!draft) return;
    const t = ($('#upTitle') as HTMLInputElement).value.replace(/[<>&"]/g, '').trim();
    if (t) draft.song.title = t.slice(0, 60);
    draft.song.level = +($('#upLevel') as HTMLSelectElement).value || draft.song.level;
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('#btnUpPick, #btnUpHear, #btnUpAdd, #btnUpCancel, #btnUpPlay, [data-unsong]') as HTMLElement | null;
    if (!t) return;
    if (t.id === 'btnUpPick') { picker2.click(); return; }
    if (t.id === 'btnUpPlay') { const id = justAdded; justAdded = ''; upNote = ''; app.playSong(id); return; }
    if (t.dataset.unsong) {
      const u = app.uploads.list().find((x) => x.id === t.dataset.unsong);
      if (!u) return;
      app.ask(`🗑️ 🎼 ${esc(u.title)}`, `Remove ${u.title} for every kid?`, () => {
        app.uploads.remove(u.id);
        upNote = `Removed ${esc(u.title)}.`; justAdded = '';
        render();
      }, { danger: true, yes: 'Remove', no: 'Keep' });
      return;
    } else if (t.id === 'btnUpHear' && draft) { readDraftFields(); playing = app.uploads.preview(draft.song); }
    else if (t.id === 'btnUpCancel') { stopHearing(); draft = null; upNote = ''; }
    else if (t.id === 'btnUpAdd' && draft) {
      readDraftFields(); stopHearing();
      if (app.uploads.add(draft.song)) { upNote = `✅ Added ${esc(draft.song.title)} to ${levelName(draft.song.level)}, open for every kid at the end of that level.`; justAdded = `up-${draft.song.id}`; draft = null; }
      else upNote = `❌ Couldn't save it: this device is full, or there are already ${app.uploads.max} added songs.`;
    }
    render();
  });
  /* ---------- what's new card: the newest day of CHANGELOG.md open, older ones folded away ---------- */
  function newsCard() {
    if (!WHATSNEW.length) return '';
    const day = (d: { date: string; items: string[] }) => `<div class="psec">${d.date}</div><ul class="pnews">${d.items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
    // the newest five lines show; the rest of that day and the days before fold away
    const [first, ...older] = WHATSNEW;
    const top = { ...first, items: first.items.slice(0, NEWS_LINES) }, rest = { ...first, date: `${first.date}, more`, items: first.items.slice(NEWS_LINES) };
    const more = [...(rest.items.length ? [rest] : []), ...older];
    return `<div class="pcard" id="newsCard">
      <div class="phead">🆕 <b>What's new</b></div>
      ${day(top)}
      ${more.length ? `<details class="pmore"><summary>Show more</summary>${more.map(day).join('')}</details>` : ''}
    </div>`;
  }

  /* ---------- recordings that had to go to make room ---------- */
  function trimNote(pl: Player) {
    const t = app.trimmed(pl.id);
    if (!t || !(t.mine + t.auto)) return '';
    const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
    const parts = [t.auto ? n(t.auto, 'automatic Black-key Jam save') : '', t.mine ? n(t.mine, `of ${esc(pl.name)}'s own recording`) : ''].filter(Boolean);
    return `<div class="pwarn">🎙️ To make room, ${parts.join(' and ')} ${t.mine + t.auto === 1 ? 'was' : 'were'} removed (${ago(t.at)}). Each kid keeps up to ${app.limits.recordings}; automatic jam saves go first. <button class="btn small blue" data-untrim="${esc(pl.id)}">OK</button></div>`;
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('[data-untrim]') as HTMLElement | null;
    if (!t || !t.closest('#parentCards')) return;
    app.clearTrimmed(t.dataset.untrim!);
    render();
  });

  /* ---------- players: switches per kid, take a kid out of the coop, bring one back ---------- */
  const sw = (id: string, key: KidSetting, on: boolean, label: string) =>
    `<div class="prow pswrow"><span>${label}</span><button class="pswitch${on ? ' on' : ''}" data-kid="${esc(id)}" data-kidset="${key}" role="switch" aria-checked="${on}">${on ? 'On' : 'Off'}</button></div>`;
  function removedCard() {
    const list = app.removedPlayers();
    if (!list.length) return '';
    const full = app.players().length >= app.maxPlayers;
    return `<div class="pcard" id="removedCard">
      <div class="phead">♻️ <b>Removed players</b></div>
      ${list.map((r) => {
        const left = Math.max(1, Math.ceil(KEEP_DAYS - (Date.now() - r.at) / 86400000));
        return `<div class="prow"><span>${app.avatar(r)} ${esc(r.name)} <small>deleted for good in ${left} day${left === 1 ? '' : 's'}</small></span><button class="btn small green" data-restore="${esc(r.id)}"${full ? ' disabled' : ''}>↩️ Bring back</button></div>`;
      }).join('')}
      ${full ? `<div class="pwarn">The coop is full (${app.maxPlayers} players). Remove someone else first.</div>` : ''}
      <p class="ptip">A removed player's eggs, recordings and songs are kept for ${KEEP_DAYS} days, then deleted.</p>
    </div>`;
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('[data-kidset], [data-unkid], [data-restore]') as HTMLElement | null;
    if (!t || !t.closest('#parentCards')) return;
    if (t.dataset.kidset) {
      app.kidSetting(t.dataset.kid!, t.dataset.kidset as KidSetting, !t.classList.contains('on'));
      return render();
    }
    if (t.dataset.restore) {
      const p = app.restorePlayer(t.dataset.restore);
      app.toast(p ? `↩️ ${p.name} is back` : '❌ No room in the coop');
      return render();
    }
    const p = app.players().find((x) => x.id === t.dataset.unkid);
    if (!p) return;
    app.ask(`🗑️ ${app.avatar(p)} ${esc(p.name)}`, removeAsk(p.name), () => { app.removePlayer(p.id); render(); }, { danger: true, yes: 'Remove', no: 'Keep' });
  });

  /* ---------- song names and words: chicken or traditional, for every kid ---------- */
  function namesCard() {
    const real = app.realNames();
    const pick = (on: boolean, val: string, icon: string, label: string, eg: string) =>
      `<button class="pchoice${on ? ' on' : ''}" data-names="${val}" role="radio" aria-checked="${on}"><span class="pci">${icon}</span><b>${label}</b><small>${eg}</small></button>`;
    return `<div class="pcard" id="namesCard">
      <div class="phead">🏷️ <b>Song names and words</b></div>
      <div class="pchoices" role="radiogroup" aria-label="Song names and words">
        ${pick(!real, 'chicken', '🐔', 'Chicken', 'Scrambled Eggs: "Scram- bled eggs, Scram- bled eggs..."')}
        ${pick(real, 'real', '🎵', 'Traditional', 'Hot Cross Buns: "Hot cross buns! Hot cross buns!..."')}
      </div>
      <p class="ptext">One choice for the whole app and every kid: song cards, the song screen, the words under the notes, games and what the chicken says.</p>
      <p class="ptip">Traditional words are the old public-domain ones (nursery rhymes, folk songs, carols). Pieces with no words of their own, like Für Elise, show no words then. Songs written for the app keep their chicken names and words either way.</p>
    </div>`;
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('[data-names]') as HTMLElement | null;
    if (!t || !t.closest('#parentCards')) return;
    const real = t.dataset.names === 'real';
    if (real !== app.realNames()) { app.setRealNames(real); app.toast(real ? '🎵 Traditional names and words' : '🐔 Chicken names and words'); }
    render();
  });

  /* ---------- timing check: this device's delay per input ---------- */
  const INPUTS: [NoteSource, string][] = [['tap', '👆 Screen taps'], ['mic', '🎤 Piano through the microphone'], ['midi', '🎹 USB keyboard']];
  let calNote = '';
  const ms = (v: number) => `${v >= 0 ? '+' : ''}${v} ms`;
  function timingCard() {
    const lags = app.lags(), any = INPUTS.some(([k]) => lags[k] != null);
    return `<div class="pcard" id="timingCard">
      <div class="phead">⏱️ <b>Timing check</b></div>
      <p class="ptext">Games played in time judge each note against the chicken's beat. If they call notes late that sound right on time, measure this device's delay: tap Start, then play any key right on each of the chicken's 12 pecks.</p>
      ${INPUTS.map(([k, label]) => `<div class="prow"><span>${label}</span><b>${lags[k] != null ? `${ms(lags[k]!)} <button class="btn small blue" data-unlag="${k}" aria-label="Reset ${label}">Reset</button>` : 'not measured'}</b></div>`).join('')}
      <div class="pbtns"><button class="btn" id="btnCal">${any ? '🔁 Check again' : '▶️ Start'}</button>${any ? '<button class="btn blue" id="btnUnlagAll">Reset all</button>' : ''}</div>
      ${calNote ? `<div class="pnote">${calNote}</div>` : ''}
      <p class="ptip">Use the same input the kids use. Each input keeps its own delay, on this device only (backups don't carry it, since another device has its own speaker and microphone).</p>
    </div>`;
  }
  function calDone(r: CalResult) {
    const name = (k: NoteSource) => INPUTS.find(([x]) => x === k)![1];
    calNote = r.ok ? `✅ Saved: ${name(r.source)} ${ms(r.lag)}. ${r.lag >= 0 ? `Notes from it reach the app ${r.lag} ms late, so games now count them that much earlier.` : `Notes from it reach the app ${-r.lag} ms early, so games now count them that much later.`}`
      : r.why === 'cancelled' ? ''
      : r.why === 'few' ? `❌ Only ${r.count || 0} of the 10 pecks had a key, so nothing was saved. Try again and play on every peck.`
      : `❌ The keys were too uneven to measure (they spread over ${r.spread} ms), so nothing was saved. Try again, right on each peck.`;
    app.show('parent'); // back to this page, scrolled to the card
    requestAnimationFrame(() => document.querySelector('#timingCard')?.scrollIntoView({ block: 'center' }));
  }
  document.addEventListener('click', (e) => {
    const t = (e.target as Element).closest('#btnCal, #btnUnlagAll, [data-unlag]') as HTMLElement | null;
    if (!t || !t.closest('#parentCards')) return;
    if (t.id === 'btnCal') { calNote = ''; app.calibrate(calDone); return; }
    app.resetLag((t.dataset.unlag as NoteSource) || undefined);
    calNote = 'Reset. Games use no extra delay for it now.';
    render();
  });

  /* ---------- USB keyboard and home-screen tips ---------- */
  function usbCard() {
    const m = app.midi();
    return `<div class="pcard" id="usbCard">
      <div class="phead">🎹 <b>Use a USB keyboard</b></div>
      <div class="prow"><span>This browser</span><b>${m.supported ? 'can use one ✅' : "can't use one"}</b></div>
      ${m.supported ? `<div class="prow"><span>Plugged in</span><b>${m.names.length ? esc(m.names.join(', ')) : 'none'}</b></div>` : ''}
      <p class="ptext">A keyboard with a USB port (on the Casio CT-S200 it's USB TO HOST) sends every note exactly, with no microphone. Plug it into the iPad with a USB cable or adapter, then tap 🎹 at the top.</p>
      <p class="ptext">Safari on iPad can't talk to USB keyboards. Open the app in the free <a href="${MIDIWEB_URL}" target="_blank" rel="noopener">MIDIWeb Browser</a> app instead and go to chicken-piano.vercel.app there. (The similar-looking "Web MIDI Browser" app is old and may not work.) Chrome or Edge on a computer, Android tablet or Chromebook work as they are.</p>
      <p class="ptip">Each browser keeps its own progress: move it across with a backup (save in one, load in the other).</p>
    </div>`;
  }
  function homeCard() {
    return `<div class="pcard" id="homeCard">
      <div class="phead">📲 <b>Add to Home Screen</b></div>
      ${standalone() ? '<p class="ptext">✅ You are using the home-screen app.</p>' : `<p class="ptext">In Safari, tap the Share button (the square with an arrow), then <b>Add to Home Screen</b>. The app then opens full screen with no address bar, remembers the microphone better, and Safari is less likely to clear its saved progress.</p>`}
      <p class="ptip">The home-screen app and the Safari tab keep separate progress. To move it, save a backup in one and load it in the other.</p>
    </div>`;
  }

  function render() {
    const many = app.players().length > 1;
    $('#parentCards').innerHTML = app.players().map((pl) => {
      const s = summarize(app.progressOf(pl.id), app.levels, app.songs, app.recordingsOf(pl.id));
      const pr = app.progressOf(pl.id) as Saved & { all?: boolean };
      return `<div class="pcard kid">
        <div class="phead">${app.avatar(pl)}<b>${esc(pl.name)}</b></div>
        <div class="prow"><span>🔥 Streak</span><b>${s.streak} day${s.streak === 1 ? '' : 's'}</b></div>
        <div class="prow"><span>📅 Practiced</span><b>${s.practiced} of the last 28 days</b></div>
        <div class="prow"><span>🎓 Lessons</span><b>${s.lessons} / ${s.lessonsOf}</b>${bar(s.lessons, s.lessonsOf)}</div>
        <div class="prow sub"><span>Working on level ${s.atLevel}</span><b>${s.levelsDone} level${s.levelsDone === 1 ? '' : 's'} finished</b></div>
        <div class="prow"><span>🎵 Songs played</span><b>${s.songs} / ${s.songsOf}</b>${bar(s.songs, s.songsOf)}</div>
        <div class="prow sub"><span>Perfect (3 eggs)</span><b>${s.perfect}</b></div>
        <div class="psec">Games (eggs won)</div>
        ${s.games.map((g) => `<div class="prow"><span>${g.name}</span><b>${g.eggs} / ${g.max}</b>${bar(g.eggs, g.max)}</div>`).join('')}
        ${s.fastestRush ? `<div class="prow sub"><span>Fastest Egg Rush</span><b>${(s.fastestRush / 1000).toFixed(1)} s</b></div>` : ''}
        <div class="prow"><span>🎙️ Recordings</span><b>${s.recordings}</b></div>
        ${trimNote(pl)}
        <div class="psec">Notes missed most <small>(songs and Fresh Tunes)</small></div>
        <div class="pmiss">${s.missed.length ? s.missed.map(([n, c]) => `<span><b>${esc(n)}</b> ${Number(c) || 0}×</span>`).join('') : '<i>Nothing yet</i>'}</div>
        <div class="psec">Settings</div>
        ${sw(pl.id, 'all', !!pr.all, '🔓 Every level and song open')}
        ${many ? `<div class="pbtns"><button class="btn small red" data-unkid="${esc(pl.id)}">🗑️ Remove player</button></div>` : ''}
      </div>`;
    }).join('') + namesCard() + removedCard() + timingCard() + usbCard() + homeCard() + uploadCard() + backupCard() + privateCard() + newsCard();
  }
  return { screens: { parent: () => { note = ''; privNote = ''; upNote = ''; render(); } }, loadBackup, privLoad, open };
}
