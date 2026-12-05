import { SONGS, LEVELS, PRAISE, COLORS, BEATS, letterOf, nameOf, isBlack, parse, songById, songsForLevel, setUserSongs, userSongs, setPrivateSongs } from './music.js';
import { coop, openSongsAsk, letsPlay, oopsFind, songDone, lessonDone, noteWords, whoPlays, pickChicken, hello, removeAsk, dayEgg, NAMES_REAL, NAMES_CHICKEN, dayTalk, SPEED_WORDS, BEAT_START, ECHO_START, ECHO_AGAIN, RHYTHM_TURN, RHYTHM_AGAIN, RHYTHM_GOOD, RHYTHM_OK, RHYTHM_HOLD, RHYTHM_SHH, LEARN_CATS, EAR_HINT, NEW_SONGS, levelIntro, SPOT_START, SPOT_FASTER, SPOT_AGAIN, SPOT_FIXED, UNDO_BACK } from './lines.js';
import { HAND_WORDS, CLEF_WORDS, LETTER_WORDS, BACK_TO_NORMAL, FROM_THE_TOP, NO_NOTES, TOO_MANY_KEYS } from './lines.js';
import { setRealNames, realNames, songName, otherName, spokenName } from './names.js';
import { startAudio, playNote, noteDown, noteUp, playSequence, cluck, peck, bawk, silly, say, stopTalking, preloadVoice, startBeat } from './audio.js';
import { isTalking } from './audio.js';
import { EARS_ON, EARS_OFF, EARS_TAP, EARS_BLOCKED, EARS_NONE, EARS_QUIET, KB_PLUG, KB_NO, KB_UNPLUGGED, WELCOME, ADD_HOLD } from './lines.js';
import { BeatJudge, phrases, SPEEDS, barBeats, peckEvery, timeline } from './beat.js';
import { struckAt, markTap, setLag, reloadLags, lagOf, clearLag } from './timing.js';
import { calibration, CAL_N, type CalResult } from './calibrate.js';
import { holdGate } from './grownup.js';
import { browserStore, readJSON, KEYS } from './storage.js';
import { esc, replay } from './dom.js';
import { readSource, writeSource, forgetSource, download, cleanSong, repoName, DEFAULT_PATH } from './privatesongs.js';
import { listUploads, addUpload, removeUpload, uploadId, MAX_UPLOADS } from './uploads.js';
import { importScore } from './scoreimport.js';
import { startMic, stopMic, micOn, micSupported, expectNote, micHealth } from './mic.js';
import { startMidi, midiSupported, midiAllowed } from './midi.js';
import { drawStaff, focusX } from './staff.js';
import { watchGlyphs, glyphSvg } from './glyphs.js';
import { makeKeyboard, LOW, HIGH, releaseAllKeys } from './keyboard.js';
import { makeLane } from './highway.js';
import type { LaneResult } from './highway.ts';
import type { Keyboard } from './keyboard.ts';
import { setupRecordings } from './recordings.js';
import { setupEarTraining, earEggTotal } from './eartraining.js';
import { setupGames, gameEggTotal } from './games.js';
import { setupJam } from './jam.js';
import { setupQuizzes } from './quizgames.js';
import { setupFreshTunes } from './freshtunes.js';
import { setupParent } from './parent.js';
import { setupWrite, deleteDraft } from './write.js';
import { listMySongs, deletePlayerSongs, MAX_MYSONGS } from './mysongs.js';
import { players, playerId, AVATARS, MAX_PLAYERS, avatarOf } from './profiles.js';
import { deletePlayerRecordings, readTrimmed, clearTrimmed, listRecordings, makeRecorder, toTokens, guessTempo, MAX_SAVED } from './recorder.js';
import { CHICKEN, lookOf, avatarChicken } from './chicken.js';
import { startOffline } from './offline.js';
import { addWin, streak, todayWins, calendar, dayKey, DAILY_GOAL } from './streaks.js';
import type { Days } from './streaks.ts';
import type { Drawn, StaffOpts } from './staff.ts';
import type { Note, Pitch, Song, SongData, Level, LessonStep, NoteSource, AskOpts } from './types.ts';

type Hands = 'rh' | 'lh' | 'both';
type Part = 'rh' | 'lh';
type Sounding = Extract<Note, { m: number }>;
type Step<T extends LessonStep['type']> = Extract<LessonStep, { type: T }>;
// what a player has done, saved per player (profiles.ts)
type Progress = {
  songs: Record<string, number>; lessons: Record<string, boolean>; days: Days; letters: boolean; all: boolean;
  open?: Record<number, boolean>; earsAsked?: number; hands?: Hands; clefFlip?: boolean; realNames?: boolean; speed?: number; ears?: Record<string, number>;
  games?: Record<string, number>; rushBest?: Record<string, number>;
  missed?: Record<string, number>; // note name -> wrong keys when it was wanted (songs, Fresh Tunes), for the grown-ups' page
  lessonAt?: { id: string; step: number; day: string }; // the step a kid backed out of today, to pick up again
  jamDay?: string; // the day Black-key Jam last kept a jam by itself (one a day)
};
// a key to press now in a song, and which hand's note it belongs to
type Need = Pitch & { part: Part; i: number };
// a moment in a song where the hand(s) being played start notes
type SongEvent = { beat: number; items: { part: Part; i: number; n: Sounding }[]; need: Need[]; got: Set<Need> };
type DayWin = ReturnType<typeof addWin>;
// handles for the browser tests (test/*.cjs)
declare global {
  interface Window { __cp: { progress: Progress } & Record<string, unknown>; __cpMs: unknown; __cpHeard: unknown; __cpFree: unknown; __cpFreeTokens: unknown; __cpMidi: unknown }
}
// max: eggs there were to win (a lesson gives 1, so it shows no empty ones)
// back: the screen the ⬅️ button returns to (the level or list the kid came from); without it the button goes home
// score: a line under the eggs, like the 🎯 hits · 🙈 misses of a play-in-time try
type PartyOptions = { again: () => void; next: () => void; words: string | string[]; chick?: boolean; rec?: { id: string } | null; day?: DayWin | null; max?: number; back?: string; score?: string };

// every element the app looks up is in index.html, so a lookup always finds it
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const $$ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const shuffle = <T>(a: T[]): T[] => a.map((x): [number, T] => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
const pc = (m: number) => ((m % 12) + 12) % 12;
const ms = (tokens: string | null | undefined): number[] => (tokens ? parse(tokens).filter((n) => !n.r).flatMap((n) => n.keys.map((k) => k.m)) : []);
const range = (tokens: string): [number, number] => { const r = ms(tokens); return r.length ? [Math.min(...r), Math.max(...r)] : [LOW, HIGH]; };

/* ---------- progress (per player, see profiles.js) ---------- */
const loadProgress = (): Progress => ({ songs: {}, lessons: {}, days: {}, letters: true, all: false, ...players.progress() });
let progress = loadProgress();
const save = () => players.save(progress);
// a song or lesson was finished today (see streaks.ts)
const dayWin = () => { const r = addWin(progress.days); save(); return r; };
// counts a note the kid was looking for and missed (once per note), for the grown-ups' page
const missedNote = (label: string) => { progress.missed = { ...(progress.missed || {}), [label]: ((progress.missed || {})[label] || 0) + 1 }; };
const totalEggs = () => Object.values(progress.songs).reduce((a, b) => a + b, 0) + Object.keys(progress.lessons).length + earEggTotal(progress) + gameEggTotal(progress);

// Progress: any level can be picked. The "current" level is the first one with lessons left, and the map
// points the chicken at it. Each lesson finished opens more of its level's songs: 1, 2, 3, then all 5.
const lessonsDone = (lv: Level) => lv.lessons.filter((l) => progress.lessons[l.id]).length;
const levelDone = (lv: Level) => lessonsDone(lv) === 4;
const currentLevel = () => (LEVELS.find((lv) => !levelDone(lv)) || LEVELS[9]).n;
const nextLesson = (lv: Level) => lv.lessons.findIndex((l) => !progress.lessons[l.id]);
// progress.open[n]: a grown-up (or kid) chose to open every song in level n without doing its lessons.
// Level 1's songs are open from the start, so a new kid can play a song straight away.
const songsOpenIn = (lv: Level) => (lv.n === 1 || progress.all || (progress.open || {})[lv.n] ? Infinity : [0, 1, 2, 3, Infinity][lessonsDone(lv)]);
const songOpen = (s: Song) => s.level === 0 || !!s.priv || songsForLevel(s.level).indexOf(s) < songsOpenIn(LEVELS[s.level - 1]);

/* ---------- chicken mascot ---------- */
$$('[data-chicken]').forEach((el) => { el.outerHTML = CHICKEN.replace('class="chicken"', `class="chicken"${el.id ? ` id="${el.id}"` : ''}`); });
function act(chicken: (Element & { _t?: ReturnType<typeof setTimeout> }) | null, cls: string, ms = 700) {
  if (!chicken) return;
  ['happy', 'peck', 'oops'].forEach((c) => c !== cls && chicken.classList.remove(c));
  replay(chicken, cls);
  clearTimeout(chicken._t);
  chicken._t = setTimeout(() => chicken.classList.remove(cls), ms);
}

/* ---------- small UI helpers ---------- */
function toast(msg: string, ms = 4000) {
  const t = $<HTMLElement & { _t?: ReturnType<typeof setTimeout> }>('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove('show'), ms);
}
// a colored letter ball; label lets a black key say B♭ instead of A♯
const bigLetter = (m: number, label?: string) => `<span class="big${isBlack(m) ? ' blk' : ''}" style="background:${isBlack(m) ? '#555' : COLORS[letterOf(m)]}">${label || nameOf(m)}</span>`;
// the keys to press now; three or more (a chord with the other hand) get smaller circles
const needHtml = (need: Pitch[]) => `<span class="keys${need.length > 2 ? ' many' : ''}">${need.map((k) => bigLetter(k.m, k.label)).join('')}</span>`;
function bubble(el: HTMLElement, html: string) { el.innerHTML = html; replay(el, 'pop'); }
function confetti(n = 28) {
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.textContent = pick(['🥚', '🪶', '🐥', '🌽']);
    c.style.left = Math.random() * 100 + 'vw';
    c.style.animationDuration = 2 + Math.random() * 2 + 's';
    c.style.animationDelay = Math.random() * 0.8 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 5000);
  }
}
// A note object for a MIDI number (what free play and echo draw)
function noteOf(m: number, d = 'q'): Sounding {
  const letter = letterOf(m);
  const acc = isBlack(m) ? '#' : '';
  const k = { m, letter, acc, oct: Math.floor(m / 12) - 1, label: nameOf(m) };
  return { m, keys: [k], d, letter, label: k.label, lyric: '' };
}


/* ---------- screens and note input routing ---------- */
let current = 'home';
let onNote: ((m: number, source: NoteSource) => void) | null = null; // the active screen's handler for a played note
let onRelease: ((m: number) => void) | null = null; // ...and for a tapped key being let go
let leaveHooks: (() => void)[] = [];
let gen = 0; // bumps on every screen or step change, so late callbacks know they are stale
function show(id: string) {
  // a finger still on a key: let it go first, while the screen it was played on is still set up
  releaseAllKeys();
  jam.leave(); // first: it may drop a jam that is too short to keep, before recs.leave saves it
  recs.leave(id);
  ears.leave();
  games.leave();
  quizzes.leave();
  write.leave();
  fresh.leave();
  leaveHooks.forEach((f) => f());
  leaveHooks = [];
  stopTalking();
  gen++;
  $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  current = id;
  onNote = null;
  onRelease = null;
  expectNote(null);
  ({ home: renderHome, learn: renderLearn, who: renderWho, songs: renderSongs, map: renderMap, level: renderLevel, free: openFree, nest: renderNest, ...recs.screens, ...ears.screens, ...games.screens, ...jam.screens, ...quizzes.screens, ...fresh.screens, ...parent.screens, ...write.screens } as Record<string, () => void>)[id]?.();
}
document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-go]');
  if (b) show(b.dataset.go!);
});
// iOS: unlock audio on the first touch anywhere
document.addEventListener('pointerdown', () => { startAudio(); }, { capture: true });

function keyUp(m: number) {
  midiHeld.delete(m);
  recs.up(m);
  noteUp(m);
  onRelease && onRelease(m);
}
// source: 'tap' (screen or computer keys), 'mic', or 'midi' (a USB keyboard, which makes its own sound).
// vel: 0..1, only known for MIDI.
function noteIn(m: number, source: NoteSource, vel?: number) {
  if (source === 'mic' && midiNames.length) return; // a plugged-in keyboard is exact; don't let the mic second-guess it
  notesSeen++;
  recs.down(m, source, vel, struckAt(source, true));
  if (source === 'tap') noteDown(m);
  if (source === 'midi') midiHeld.set(m, performance.now());
  const hd = $('#mic .heard');
  if (source === 'mic') heardCount++;
  if (source === 'mic') { hd.textContent = nameOf(m); hd.style.background = isBlack(m) ? '#ddd' : COLORS[letterOf(m)]; }
  onNote && onNote(m, source);
}

/* ---------- microphone button ("ears") ---------- */
// The pill shows a microphone: struck through and red when off, green with a level meter when on.
// (👂 means "listen" on the song screen, so the pill doesn't use it.)
// Whether this device had the ears on is remembered (not per kid, not in backups), so the egg tap can turn
// them on again by itself.
const micBtn = $('#mic');
const micLevel = $('#mic .lvl i');
const MIC_KEY = 'cp-device:mic';
const deviceFlag = (k: string) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const setDeviceFlag = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch (e) {} };
let lastQuietTip = 0;
let heardCount = 0;
let notesSeen = 0; // every played note from any source; the ears nudge only nags a kid who has played nothing
function micShow() {
  micBtn.classList.toggle('on', micOn());
  micBtn.setAttribute('aria-label', micOn() ? 'Ears on' : 'Ears off');
  if (micOn() || midiNames.length) earsTipOff();
}
async function earsOn(spoken: boolean) {
  if (!micSupported()) { toast('🎤🚫 No microphone here. Tap the keys 👆🎹', 6000); if (spoken) say(EARS_NONE); return; }
  try {
    await startMic({
      onNote: (m) => noteIn(m, 'mic'),
      onEnd: (m, at) => { recs.up(m, at, true); micEnd && micEnd(m, at); },
      onLevel: (v, quietMs) => {
        const w = Math.round(v * 20) * 5 + '%'; // steps of 5%: the meter is 46 px wide, and this runs 25 times a second
        if (micLevel.style.width !== w) micLevel.style.width = w;
        // nothing loud enough for 20s while waiting for notes: the tablet is probably too far from the piano
        if (quietMs! > 20000 && ['play', 'lesson'].includes(current) && performance.now() - lastQuietTip > 120000) {
          lastQuietTip = performance.now();
          toast('🐔🎤❓ 📱➡️🎹 🔊', 6000);
          say(EARS_QUIET);
        }
      },
    });
    setDeviceFlag(MIC_KEY, '1');
    micShow();
    cluck(2);
    if (spoken) setTimeout(() => say(EARS_ON), 350);
  } catch (e) {
    console.warn(e);
    micShow();
    const name = (e as { name?: string })?.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      // the grown-up has to fix this, so the toast has words; the chicken says who to ask
      setDeviceFlag(MIC_KEY, '0');
      toast('🎤🚫 Grown-ups: on iPad, tap aA in the address bar › Website Settings › Microphone › Allow (or Settings › Apps › Safari › Microphone). Then tap 🎤 again.', 12000);
      if (spoken) say(EARS_BLOCKED);
    } else {
      // no microphone, or another app is using it: a few plain words for the grown-up, the voice for the kid
      toast(name === 'NotFoundError' || name === 'OverconstrainedError' ? '🎤❓ No microphone found. Tap the keys 👆🎹'
        : name === 'NotReadableError' || name === 'AbortError' ? '🎤⏳ Microphone busy in another app. Close it, then tap 🎤 again.'
        : '🎤❓ Microphone not working. Tap the keys 👆🎹', 7000);
      say(EARS_NONE);
    }
  }
}
function earsOff() {
  stopMic();
  setDeviceFlag(MIC_KEY, '0');
  micShow();
  say(EARS_OFF);
}
// Grown-ups: hold the mic button for 1.5s to see what the microphone is doing (for bug reports).
// The hold must not also switch the ears on or off when the finger lifts.
let micHeld = false;
{
  let t: ReturnType<typeof setTimeout> | null = null;
  micBtn.addEventListener('pointerdown', () => {
    micHeld = false;
    t = setTimeout(() => {
      t = null;
      micHeld = true;
      const h = micHealth();
      toast(`🎤 ${micOn() ? 'on' : 'off'} · audio ${h.ctx} · stream ${h.open ? 'open' : 'closed'} · heard ${heardCount} · fixes ${h.fixes}`, 8000);
    }, 1500);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => micBtn.addEventListener(ev, () => clearTimeout(t!)));
}
micBtn.addEventListener('click', async () => {
  if (micHeld) { micHeld = false; return; }
  await startAudio();
  if (micOn()) earsOff(); else await earsOn(true);
});
// A song or lesson is waiting, the ears are off and no USB keyboard is plugged in: if nothing has been played
// for a few seconds, the chicken asks to tap its ears, and the pill grows a picture (🎹🎶) and pulses until it is
// tapped. Nothing is drawn over the screen. Each kid is asked EARS_ASKS times at most: a kid who plays by tapping
// the screen has heard it enough.
const EARS_ASKS = 3;
let earsWait: ReturnType<typeof setTimeout> | undefined;
function earsTipOff() {
  clearTimeout(earsWait);
  micBtn.classList.remove('beg');
}
function askForEars() {
  earsTipOff();
  if (micOn() || midiNames.length || !micSupported() || (progress.earsAsked || 0) >= EARS_ASKS) return;
  const seen = notesSeen;
  const check = (tries: number) => {
    earsWait = setTimeout(() => {
      if (micOn() || midiNames.length || notesSeen !== seen) return;
      if (isTalking() && tries < 8) return check(tries + 1); // let the song or lesson finish its sentence
      progress.earsAsked = (progress.earsAsked || 0) + 1;
      save();
      micBtn.classList.add('beg');
      say(EARS_TAP);
    }, tries ? 1500 : 6000);
  };
  check(0);
  leaveHooks.push(earsTipOff);
}

/* ---------- USB keyboard (Web MIDI) ---------- */
// The 🎹 button only appears where the browser can talk to a keyboard (not iPad/iPhone Safari), and only
// while it can do something: before MIDI is allowed (a tap asks), and while a keyboard is plugged in.
// After that it connects by itself whenever a keyboard is plugged in.
const midiBtn = $('#midi');
let midiNames: string[] = [];
let midiStarted = false;
let midiCount = 0;
function showMidiBtn(v: boolean) { midiBtn.classList.toggle('can', v); document.body.classList.toggle('midican', v); }
async function connectMidi(asked: boolean) {
  if (midiStarted) return;
  try {
    await startMidi({
      onDown: (m, vel) => { midiCount++; [playKb, lessonKb, freeKb].forEach((kb) => kb.flash(m, 'down', 180)); noteIn(m, 'midi', vel); },
      onUp: (m) => keyUp(m),
      onChange: (names) => {
        const was = midiNames.length;
        midiNames = names;
        midiBtn.classList.toggle('on', !!names.length);
        document.body.classList.toggle('midi', !!names.length);
        showMidiBtn(!!names.length);
        if (names.length) earsTipOff();
        if (names.length && !was) cluck(2);
        else if (!names.length && was && micOn()) { toast('🔌🎹 ➡️ 🎤', 4000); say(KB_UNPLUGGED); }
      },
    });
    midiStarted = true;
    showMidiBtn(!!midiNames.length);
    if (asked && !midiNames.length) { toast('🔌🎹', 5000); say(KB_PLUG); }
  } catch (e) {
    console.warn(e);
    if (asked) { toast('🎹🚫 Grown-ups: allow MIDI devices in the site settings, then reload.', 8000); say(KB_NO); showMidiBtn(false); }
  }
}
if (midiSupported()) {
  midiAllowed().then((ok): unknown => (ok ? connectMidi(false) : showMidiBtn(true)));
}
// Grown-ups: hold 🎹 for 1.5s to see which keyboard is connected.
{
  let t: ReturnType<typeof setTimeout> | null = null, held = false;
  midiBtn.addEventListener('pointerdown', () => {
    held = false;
    t = setTimeout(() => { held = true; toast(`🎹 ${midiStarted ? 'allowed' : 'not allowed yet'} · ${midiNames.join(', ') || 'no keyboard'} · notes ${midiCount}`, 8000); }, 1500);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => midiBtn.addEventListener(ev, () => clearTimeout(t!)));
  midiBtn.addEventListener('click', () => {
    if (held) return;
    startAudio();
    if (!midiStarted) connectMidi(true);
    else if (!midiNames.length) { toast('🔌🎹', 5000); say(KB_PLUG); }
    else cluck(1);
  });
}

/* ---------- HOME ---------- */
// The big ▶ "keep going" button: a song the kid's last lessons opened and has not played yet,
// otherwise the next lesson, otherwise (every lesson done) the open song with the fewest eggs.
// The song that follows a level's lessons: the first open song of level n the kid has no eggs on yet, else the
// open one with the fewest eggs (under 3), else null. The home ▶ and the arrow after a level's last lesson use it.
function levelSong(n: number): Song | null {
  const open = songsForLevel(n).filter(songOpen);
  const eggs = (x: Song) => progress.songs[x.id] || 0;
  return open.find((x) => !eggs(x)) || open.filter((x) => eggs(x) < 3).sort((a, b) => eggs(a) - eggs(b))[0] || null;
}
// After a level's lessons, ▶ offers that level's songs until the kid has eggs on SONGS_BEFORE_NEXT of them.
const SONGS_BEFORE_NEXT = 2;
function keepGoing(): { lesson: [number, number] } | { song: Song } {
  const lv = LEVELS[currentLevel() - 1];
  const prev = LEVELS[lv.n - 2];
  if (prev && levelDone(prev) && !lessonsDone(lv) && songsForLevel(prev.n).filter((x) => progress.songs[x.id]).length < SONGS_BEFORE_NEXT) {
    const s = levelSong(prev.n);
    if (s) return { song: s };
  }
  if (lv.n > 1 && !progress.all && !(progress.open || {})[lv.n]) {
    const fresh = songsForLevel(lv.n).slice(0, songsOpenIn(lv)).find((x) => !progress.songs[x.id]);
    if (fresh) return { song: fresh };
  }
  const i = nextLesson(lv);
  if (i >= 0) return { lesson: [lv.n, i] };
  const open = SONGS.filter((x) => x.level > 0 && songOpen(x));
  const fewest = Math.min(...open.map((x) => progress.songs[x.id] || 0));
  return { song: open.filter((x) => (progress.songs[x.id] || 0) === fewest).pop() || open[0] };
}
function renderHome() {
  const k = keepGoing();
  $('#goWhat').innerHTML = 'song' in k ? `<span>${esc(k.song.emoji)}</span>` : `<span>${LEVELS[k.lesson[0] - 1].emoji}</span><span class="n">${k.lesson[0]}</span>`;
  const eggs = totalEggs();
  const chicks = LEVELS.filter(levelDone).length;
  const days = streak(progress.days);
  $('#coop').innerHTML = `<span class="lbl">🏡</span><span class="cnt">🥚 ${eggs}</span>${chicks ? `<span class="cnt">${'🐥'.repeat(chicks)}</span>` : ''}${days ? `<span class="cnt">🔥 ${days}</span>` : ''}`;
}
$('#coop').addEventListener('click', () => show('nest'));
$('#btnGo').addEventListener('click', () => {
  $('#btnGo').classList.remove('pulse');
  const k = keepGoing();
  if ('song' in k) openSong(k.song.id, 'level'); else openLesson(k.lesson[0], k.lesson[1]);
});
// Learn: lessons, and the games that practise what they teach
function renderLearn() {}

// The coop: eggs from lessons (1 each) and songs (up to 3 each), one chick for every finished level,
// and the practice calendar: a day's egg is laid by finishing DAILY_GOAL songs or lessons that day.
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']; // the calendar runs Sunday to Saturday (streaks.ts)
const CHICK_NOTES = [72, 74, 76, 77, 79, 81, 83, 84, 86, 88];
$('#nestChicks').addEventListener('click', (e) => {
  const c = (e.target as Element).closest<HTMLElement>('[data-chick]');
  if (!c) return;
  playNote(CHICK_NOTES[+c.dataset.chick!] ?? 84, 0.35);
  peck();
  replay(c, 'hop');
});
$('#nest .nestside').addEventListener('click', (e) => { if ((e.target as Element).closest('.chicken')) { cluck(2); act($('#nest .chicken'), 'happy'); } });
const goalPips = (wins: number) => Array.from({ length: DAILY_GOAL }, (_, i) => `<i class="${i < wins ? 'on' : ''}"></i>`).join('');
function renderNest() {
  const eggs = totalEggs();
  const chicks = LEVELS.filter(levelDone).length;
  const days = streak(progress.days);
  const wins = todayWins(progress.days);
  const laid = wins >= DAILY_GOAL;
  $('#nestTotals').innerHTML = `<span>🥚 ${eggs}</span>${chicks ? `<span>${'🐥'.repeat(chicks)}</span>` : ''}`;
  $('#nestStreak').innerHTML = `<span class="fire${days ? '' : ' off'}">🔥</span><span class="n">${days}</span>`;
  $('#nestToday').innerHTML = laid ? '<span class="egg">🥚</span>' : `<span class="pips">${goalPips(wins)}</span>`;
  // one chick per finished level; each one peeps a note when tapped (all of them in a row play the C scale)
  $('#nestChicks').innerHTML = LEVELS.filter(levelDone).map((lv, i) => `<button class="chick" data-chick="${i}" aria-label="Chick">🐥</button>`).join('');
  $('#nestCal').innerHTML = WEEKDAYS.map((d) => `<div class="wd">${d}</div>`).join('') + calendar(progress.days).map((row) => row.map((d) => `<div class="day${d.egg ? ' egg' : ''}${d.today ? ' today' : ''}${d.future ? ' future' : ''}">
    <span class="dt">${d.date}</span>${d.egg ? '<span class="em">🥚</span>' : d.today ? `<span class="pips">${goalPips(d.wins)}</span>` : ''}</div>`).join('')).join('');
  act($('#nest .chicken'), 'happy');
  cluck(2);
  say([...coop(eggs, chicks), ...dayTalk(days, laid, wins)]);
}

// First tap: browsers only allow sound after a tap, so the egg on the start screen hatches with a silly chicken noise.
$('#start').addEventListener('pointerdown', async () => {
  await startAudio();
  $('#start').classList.add('hatch');
  silly();
  setTimeout(() => $('#start').remove(), 700);
  // the ears were on last time on this device: turn them on again (no permission prompt once allowed)
  if (deviceFlag(MIC_KEY) === '1') earsOn(false);
  // two or more kids share the tablet: ask who is playing first
  if (players.list().length > 1) { show('who'); setTimeout(() => current === 'who' && say(whoPlays), 900); return; }
  setTimeout(() => act($('#home .chicken'), 'happy', 900), 500);
  // first time on this device: say hello and point at the big green button
  if (!deviceFlag(WELCOME_KEY) && !Object.keys(progress.lessons).length && !Object.keys(progress.songs).length) {
    setDeviceFlag(WELCOME_KEY, '1');
    $('#btnGo').classList.add('pulse');
    setTimeout(() => current === 'home' && say(WELCOME), 1100);
  }
}, { once: true });
const WELCOME_KEY = 'cp-device:welcomed';

/* ---------- PLAYERS: who is playing? ---------- */
// Each kid has their own chicken (and eggs, chicks, open songs). Every chicken in the app wears the player's colors.
function lookLikePlayer() {
  const p = players.current();
  lookOf(p).split(';').forEach((d) => { const [k, v] = d.split(':'); document.documentElement.style.setProperty(k, v); });
  $('#btnWho').innerHTML = `${avatarChicken(p.avatar)}<span class="nm">${esc(p.name)}</span>`;
}
function usePlayer(id: string) {
  players.use(id);
  progress = loadProgress();
  window.__cp.progress = progress;
  lookLikePlayer();
  setNamesBtn();
  loadMySongs();
}
$('#btnWho').addEventListener('click', () => { show('who'); say(whoPlays); });
function renderWho() {
  const cur = players.current().id;
  $('#players').innerHTML = players.list().map((p) => `<div class="player${p.id === cur ? ' cur' : ''}">
    <button class="pick" data-player="${esc(p.id)}">${avatarChicken(p.avatar)}<span class="nm">${esc(p.name)}</span></button>
    <button class="btn round edit" data-edit="${esc(p.id)}" aria-label="Change">✏️</button></div>`).join('')
    + (players.list().length < MAX_PLAYERS ? '<div class="player"><button class="pick add" data-add aria-label="New player: hold"><span class="plus">➕</span></button></div>' : '');
}
// Adding a chicken takes a deliberate 1.2 s hold on ➕ (random taps used to fill the coop). A short tap says so.
{
  let t: ReturnType<typeof setTimeout> | null = null, b: HTMLElement | null = null;
  const cancel = (short: boolean) => {
    if (!b) return;
    clearTimeout(t!);
    b.classList.remove('holding');
    if (short) { replay(b, 'nope'); say(ADD_HOLD); }
    b = null;
  };
  $('#players').addEventListener('pointerdown', (e) => {
    const a = (e.target as Element).closest<HTMLElement>('[data-add]');
    if (!a) return;
    e.preventDefault();
    b = a;
    a.classList.add('holding');
    t = setTimeout(() => { if (!b) return; b.classList.remove('holding'); b = null; cluck(1); openEditor(null); }, 1200);
  });
  $('#players').addEventListener('pointerup', () => cancel(true));
  ['pointerleave', 'pointercancel'].forEach((ev) => $('#players').addEventListener(ev, () => cancel(false)));
}
function startAs(id: string) {
  usePlayer(id);
  show('home');
  act($('#home .chicken'), 'happy', 900);
  cluck(2);
  say(hello(players.current().name));
}
$('#players').addEventListener('click', (e) => {
  const ed = (e.target as Element).closest<HTMLElement>('[data-edit]');
  if (ed) return openEditor(ed.dataset.edit === 'new' ? null : ed.dataset.edit!);
  const b = (e.target as Element).closest<HTMLElement>('[data-player]');
  if (b) startAs(b.dataset.player!);
});
// New player, or change a player's chicken and name. Typing a name is optional: the chicken's own name is used.
// avatar is set by openEditor before the editor shows
const ED = { id: null, avatar: null } as unknown as { id: string | null; avatar: string };
function openEditor(id: string | null) {
  const p = players.list().find((x) => x.id === id);
  const used = players.list().map((x) => x.avatar);
  ED.id = p ? p.id : null;
  ED.avatar = p ? p.avatar : (AVATARS.find((a) => !used.includes(a.id)) || AVATARS[0]).id;
  $<HTMLInputElement>('#edName').value = p && p.name !== avatarOf(p).name ? p.name : '';
  paintEditor();
  $('#editor').classList.add('show');
  say(pickChicken);
}
function paintEditor() {
  $('#edAvatars').innerHTML = AVATARS.map((a) => `<button class="avbtn${a.id === ED.avatar ? ' on' : ''}" data-av="${a.id}" aria-label="${a.name}">${avatarChicken(a.id)}</button>`).join('');
  $<HTMLInputElement>('#edName').placeholder = '✏️';
}
const closeEditor = () => { $('#editor').classList.remove('show'); $('#edName').blur(); stopTalking(); };
$('#edAvatars').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-av]');
  if (!b) return;
  ED.avatar = b.dataset.av!;
  paintEditor();
  cluck(1);
  act($(`#edAvatars [data-av="${ED.avatar}"] .chicken`), 'happy');
});
$('#edNo').addEventListener('click', closeEditor);
$('#edYes').addEventListener('click', () => {
  closeEditor();
  if (!ED.id) { const p = players.add(ED.avatar, $<HTMLInputElement>('#edName').value); if (p) startAs(p.id); return; }
  players.update(ED.id, ED.avatar, $<HTMLInputElement>('#edName').value);
  if (ED.id === players.current().id) lookLikePlayer();
  renderWho();
});
// Taking a player out of the coop is on the grown-ups' page (parent.ts), not here where any kid can reach it.

// Fade the bottom of a scrolling list while there's more below.
function moreHint(el: HTMLElement) {
  const upd = () => el.classList.toggle('more', el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  el.addEventListener('scroll', upd, { passive: true });
  window.addEventListener('resize', upd);
  return upd;
}
const moreLevel = moreHint($('#level .lvbody'));
const moreSongs = moreHint($('#songCards'));

/* ---------- LEVEL MAP ---------- */
function renderMap() {
  const cur = currentLevel();
  $('#mapNodes').innerHTML = LEVELS.map((lv) => {
    const done = levelDone(lv);
    const state = done ? 'done' : lv.n === cur ? 'here' : lv.n > cur ? 'later' : '';
    return `<button class="node ${state}" data-level="${lv.n}" style="--lc:${lv.color}">
      <span class="num">${done ? '🐥' : lv.n}</span><span class="em">${lv.emoji}</span><span class="nm">${lv.title}</span>
      <span class="pips">${lv.lessons.map((l) => `<i class="${progress.lessons[l.id] ? 'on' : ''}"></i>`).join('')}</span></button>`;
  }).join('');
  requestAnimationFrame(drawMapPath);
  const chicks = LEVELS.filter(levelDone).length;
  $('#mapStars').innerHTML = LEVELS.map((lv) => `<i class="${levelDone(lv) ? 'on' : lv.n === cur ? 'cur' : ''}" style="--lc:${lv.color}"></i>`).join('') + `<b>🐥 ${chicks}/10</b>`;
  $('#btnKey').classList.toggle('on', !!progress.all);
}
// The road from level to level (1 to 5 along the top, then back along the bottom to 10): solid up to the
// level the kid is on, dotted after it.
function drawMapPath() {
  const box = $('#mapNodes');
  const nodes = $$('.node', box);
  if (current !== 'map' || !nodes.length) return;
  const r0 = $('#mapPath').getBoundingClientRect();
  const pts = nodes.map((n) => { const r = n.getBoundingClientRect(); return [r.left + r.width / 2 - r0.left, r.top + r.height / 2 - r0.top]; });
  const cur = currentLevel();
  const seg = (a: number[], b: number[]) => `M${a[0].toFixed(0)} ${a[1].toFixed(0)} L${b[0].toFixed(0)} ${b[1].toFixed(0)}`;
  const done = pts.slice(1).map((p, i) => (i + 1 < cur ? seg(pts[i], p) : '')).join(' ');
  const todo = pts.slice(1).map((p, i) => (i + 1 >= cur ? seg(pts[i], p) : '')).join(' ');
  $('#mapPath').setAttribute('viewBox', `0 0 ${r0.width.toFixed(0)} ${r0.height.toFixed(0)}`);
  $('#mapPath').innerHTML = `<path class="road" d="${done} ${todo}"/><path class="done" d="${done}"/><path class="todo" d="${todo}"/>`;
}
window.addEventListener('resize', () => requestAnimationFrame(drawMapPath));
let levelN = 1;
$('#mapNodes').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-level]');
  if (!b) return;
  levelN = +b.dataset.level!;
  show('level');
  sayLevel();
});
// Grown-ups: hold the key for 3 seconds to open (or close) every level (also a switch on the grown-ups' page).
holdGate($('#btnKey'), () => {
  progress.all = !progress.all;
  save();
  toast(progress.all ? '🔓 All songs are open (grown-up mode)' : '🔒 Songs open as lessons are done again');
  renderMap();
}, toast);

/* ---------- ONE LEVEL: 4 lessons, 5 songs ---------- */
const eggRow = (n: number) => [0, 1, 2].map((i) => `<span class="${i < n ? '' : 'no'}">🥚</span>`).join('');
function songCard(s: Song) {
  if (!songOpen(s)) return `<button class="card song locked" data-song="${s.id}"><div class="em">🔒</div><div class="t">${esc(songName(s))}</div></button>`;
  return `<button class="card song" data-song="${s.id}"><div class="em">${esc(s.emoji)}</div><div class="t">${esc(songName(s))}</div>${otherName(s) ? `<div class="orig">${esc(otherName(s))}</div>` : ''}<div class="eggs">${eggRow(progress.songs[s.id] || 0)}</div></button>`;
}
function renderLevel() {
  listShownAt = performance.now();
  const lv = LEVELS[levelN - 1];
  $('#levelTitle').textContent = `${lv.emoji} Level ${lv.n}: ${lv.title}`;
  $('#level').style.setProperty('--lc', lv.color);
  const nx = nextLesson(lv);
  $('#levelLessons').innerHTML = lv.lessons.map((l, i) => {
    const done = progress.lessons[l.id];
    return `<button class="card lesson${i === nx ? ' next' : ''}${done ? ' done' : ''}" data-lesson="${l.id}"><div class="em">${l.emoji}</div>
      <div class="t">${l.title}</div><div class="badge">${done ? '✅' : i === nx ? '👉' : ''}</div></button>`;
  }).join('');
  $('#levelSongs').innerHTML = songsForLevel(lv.n).map(songCard).join('');
  $('#level .lvbody').scrollTop = 0;
  requestAnimationFrame(moreLevel);
  $('#levelPrev').style.visibility = lv.n > 1 ? '' : 'hidden';
  $('#levelNext').style.visibility = lv.n < 10 ? '' : 'hidden';
  $('#levelNext').classList.toggle('pulse', levelDone(lv) && lv.n < 10);
}
// the level's name is said out loud (kids who can't read it yet)
const sayLevel = () => { const lv = LEVELS[levelN - 1]; say(levelIntro(lv.n, lv.title)); };
$('#levelPrev').addEventListener('click', () => { levelN = Math.max(1, levelN - 1); renderLevel(); sayLevel(); });
$('#levelNext').addEventListener('click', () => { levelN = Math.min(10, levelN + 1); renderLevel(); sayLevel(); });
$('#levelLessons').addEventListener('click', (e) => {
  const c = (e.target as Element).closest<HTMLElement>('[data-lesson]');
  if (!c) return;
  const lv = LEVELS[levelN - 1];
  openLesson(lv.n, lv.lessons.findIndex((l) => l.id === c.dataset.lesson));
});
// A double tap on Play Songs (or a level) must not land its second tap on a song card.
let listShownAt = 0;
function songTap(e: Event) {
  if (performance.now() - listShownAt < 450) return;
  const ed = (e.target as Element).closest<HTMLElement>('[data-editsong]');
  if (ed) { e.stopPropagation(); return write.open(ed.dataset.editsong!); }
  const c = (e.target as Element).closest<HTMLElement>('[data-song]');
  if (!c) return;
  const s = songById(c.dataset.song!)!;
  if (!songOpen(s)) {
    cluck(1);
    return ask(`🔓 ${LEVELS[s.level - 1].emoji} ${s.level}`, openSongsAsk(s.level), () => {
      progress.open = { ...(progress.open || {}), [s.level]: true };
      save();
      if (current === 'level') renderLevel(); else renderSongs();
      openSong(s.id, current);
    });
  }
  openSong(s.id, current);
}
$('#levelSongs').addEventListener('click', songTap);

/* ---------- chicken names or real names (per kid) ---------- */
function setNamesBtn() {
  setRealNames(!!progress.realNames);
  document.querySelectorAll<HTMLElement>('.namesbtn').forEach((b) => { b.textContent = '🏷️'; b.classList.toggle('on', !!progress.realNames); });
}
document.querySelectorAll('.namesbtn').forEach((b) => b.addEventListener('click', () => {
  progress.realNames = !progress.realNames;
  save();
  setNamesBtn();
  say(progress.realNames ? NAMES_REAL : NAMES_CHICKEN);
  if (current === 'level') renderLevel(); else renderSongs();
}));
setNamesBtn();

/* ---------- ALL SONGS ---------- */
// the kid's own songs (Write a Song) come first, with a ➕ to write another
const mySongCard = (s: Song) => `<button class="card song mine" data-song="${esc(s.id)}"><div class="em">${esc(s.emoji)}</div><div class="t">${esc(s.title)}</div><span class="editsong" data-editsong="${esc(s.id)}" aria-label="Change">✏️</span></button>`;
function renderSongs() {
  listShownAt = performance.now();
  $('#songCards').innerHTML = `<div class="lvrow mine" style="--lc:#9b6bff"><div class="lvtag">✏️</div><div class="mycards">
    ${userSongs().map(mySongCard).join('')}<button class="card addsong" data-write aria-label="Write a song"><div class="em">➕</div></button></div></div>` + LEVELS.map((lv) => `<div class="lvrow" style="--lc:${lv.color}"><div class="lvtag">${lv.n}<small>${lv.emoji}</small></div>
    ${songsForLevel(lv.n).map(songCard).join('')}</div>`).join('');
  requestAnimationFrame(moreSongs);
  $('#songJump').innerHTML = LEVELS.map((lv) => `<button class="jump" data-jump="${lv.n}" style="--lc:${lv.color}" aria-label="Level ${lv.n}">${lv.n}</button>`).join('');
}
$('#songCards').addEventListener('click', songTap);
// the level buttons above the list scroll to that level's row
$('#songJump').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-jump]');
  if (!b) return;
  cluck(1);
  $$('#songCards .lvrow')[+b.dataset.jump!]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* ---------- PLAY A SONG ---------- */
// A song is played as "events": each moment where the active hand(s) start a note. In two-hand mode an event
// can need two (or more) keys; taps and MIDI must press them all, the mic only needs one (it can't hear chords).
const playKb = makeKeyboard($('#playKb'), (m) => noteIn(m, 'tap'), keyUp);
// song is set by openSong before anything reads it
const P: PlayState = { song: null as unknown as Song, e: 0, events: [], hands: 'rh', mistakes: 0, missed: false, wrongRow: 0, drawn: null, stopDemo: null, back: 'songs',
  // play-with-the-beat and echo follow the melody note by note (P.i)
  i: 0, mode: null, tok: null, beat: null, loop: null, judge: null, stopEcho: null, phrases: [], ph: 0, turn: false, echoWrong: 0, wrongKeys: 0, rightKeys: 0, chordHits: 0, burst: { last: 0, n: 0, right: 0 } };
const playCard = $('#playStaff');
// the note lane: notes fall onto their keys (src/highway.ts). In 🥁 and 🔁 they fall in time; in plain
// play they wait on the line for the right key, then the next ones slide down.
const playLane = makeLane($('#playLane') as HTMLCanvasElement, playKb, $('#playKb'));
const laneFinger = (shift = 0) => (i: number, id: string, m: number) => fingerFor({ part: id as Part, i: i + shift, m } as Need) as number | undefined;
// how note i went, from a BeatJudge (its items only list the notes that are played)
const judged = (j: BeatJudge) => {
  const by = new Map<number, (typeof j.items)[number]>();
  j.items.forEach((it) => by.set(it.i, it));
  return (i: number): LaneResult => by.get(i)?.result;
};
// While the lane runs, the staff slides along with it: the music under the yellow mark is what is due now.
// beat0: the song beat (as drawn) of the lane's first note
function flowStaff(start: number, beatMs: number, beat0: number) {
  playCard.classList.add('flow');
  return (now: number) => { if (P.drawn) focusX(playCard, P.drawn, P.drawn.countAt(Math.max(beat0, beat0 + (now - start) / beatMs))); };
}
type PlayState = {
  song: Song; e: number; events: SongEvent[]; hands: Hands; mistakes: number; missed: boolean; wrongRow: number;
  drawn: Drawn | null; stopDemo: (() => void) | null; back: string;
  i: number; mode: 'beat' | 'echo' | 'spot' | null; tok: object | null; beat: ReturnType<typeof startBeat> | null;
  loop: ReturnType<typeof setInterval> | null; judge: BeatJudge | null; stopEcho: (() => void) | null;
  phrases: [number, number][]; ph: number; turn: boolean; echoWrong: number;
  // every key pressed this try, right and wrong (slapping the whole keyboard must not win eggs)
  wrongKeys: number; rightKeys: number;
  // keys struck together (a fist or a flat hand): right notes inside such a burst count as wrong
  chordHits: number; burst: { last: number; n: number; right: number };
  solo?: Part | null; soloNotes?: Note[] | null; shown?: number; grade?: string;
};
const playChicken = () => $('#playChicken');
const HANDS: Record<Hands, string> = { rh: '🫱', lh: '🫲', both: '🙌' };
const twoHands = () => !!(P.song && P.song.lh);

// [{ beat, items: [{ part: 'rh'|'lh', i, n }] }] for the hands being played
function buildEvents() {
  const map = new Map<number, SongEvent>();
  const add = (notes: Note[], part: Part) => {
    let beat = 0;
    notes.forEach((n, i) => {
      const cont = i > 0 && (notes[i - 1] as Sounding).tie;
      if (!n.r && !cont) {
        const k = Math.round(beat * 1000);
        if (!map.has(k)) map.set(k, { beat, items: [] } as unknown as SongEvent);
        map.get(k)!.items.push({ part, i, n });
      }
      beat += BEATS[n.d];
    });
  };
  if (P.hands !== 'lh' || !twoHands()) add(partNotes('rh'), 'rh');
  if (P.hands !== 'rh' && twoHands()) add(partNotes('lh'), 'lh');
  P.events = [...map.values()].sort((x, y) => x.beat - y.beat);
  P.events.forEach((ev) => { ev.need = ev.items.flatMap((it) => it.n.keys.map((k) => ({ ...k, part: it.part, i: it.i }))); });
}
const evNow = () => P.events[P.e];
// A hand's notes as played now: moved up or down by octaves when it's shown in the other clef.
const partNotes = (name: Part): Note[] => (P.solo === name && P.soloNotes) || (name === 'lh' ? P.song.lh : P.song.notes);
// Octaves to move a part so it sits on the other clef (middle of the notes near B4 on treble, D3 on bass).
function shiftTo(notes: Note[], clef: string): Note[] {
  const ms = notes.filter((n) => !n.r).flatMap((n) => n.keys.map((k) => k.m)).sort((a, b) => a - b);
  const mid = ms.length ? ms[Math.floor(ms.length / 2)] : 60;
  const oct = Math.round(((clef === 'bass' ? 50 : 71) - mid) / 12);
  if (!oct) return notes;
  return notes.map((n): Note => (n.r ? n : { ...n, keys: n.keys.map((k) => ({ ...k, m: k.m + 12 * oct, oct: k.oct + oct })), m: n.m + 12 * oct }));
}
const fingersOf = (part: Part) => (part === 'lh' ? P.song.lhFingers : P.song.fingers) || [];
// a chord's fingers are listed lowest key first
const fingerFor = (k: Need) => {
  const f = fingersOf(k.part)[k.i];
  if (!Array.isArray(f)) return f;
  const keys = (partNotes(k.part)[k.i].keys as Pitch[]).map((x) => x.m).sort((a, b) => a - b);
  return f[keys.indexOf(k.m)];
};

function setLetters() {
  const on = progress.letters;
  $('#btnLetters').classList.toggle('off', !on);
  playKb.setLetters(on ? 'all' : 'none');
  [P.drawn, P.drawn && P.drawn.lh].forEach((d) => d && d.letterEls.forEach((g) => g && g.querySelectorAll<SVGElement>('circle:not(.fing circle), text.lt:not(.fing text)').forEach((x) => { if (!x.closest('.fing')) x.style.display = on ? '' : 'none'; })));
}
$('#btnLetters').addEventListener('click', () => { progress.letters = !progress.letters; save(); setLetters(); setNormalBtn(); say(LETTER_WORDS[progress.letters ? 1 : 0]); });
$('#btnPlayBack').addEventListener('click', () => show(P.back));
$('#btnClef').addEventListener('click', () => {
  progress.clefFlip = !progress.clefFlip;
  save();
  drawSong();
  restartSong(false);
  setNormalBtn();
  say(CLEF_WORDS[$('#btnClef').dataset.clef as 'treble' | 'bass']);
});
$('#btnHands').addEventListener('click', () => {
  P.hands = ({ rh: 'lh', lh: 'both', both: 'rh' } as const)[P.hands];
  progress.hands = P.hands;
  save();
  drawSong();
  restartSong(false);
  setNormalBtn();
  say(HAND_WORDS[P.hands]);
});

function drawSong() {
  const s = P.song;
  // both hands: the grand staff gets the room (CSS), and plain play drops the lane for it
  playCard.closest('.stage')!.classList.toggle('grand', bothHandsView());
  $('#btnHands').style.display = twoHands() ? '' : 'none';
  $('#btnHands').textContent = HANDS[P.hands];
  // One hand at a time can be read on either clef (remembered per player).
  const one = P.hands !== 'both' || !twoHands();
  const hand = P.hands === 'lh' && twoHands() ? 'lh' : 'rh';
  const home = hand === 'lh' ? 'bass' : s.clef || 'treble';
  const flip = one && !!progress.clefFlip;
  const clef = flip ? (home === 'bass' ? 'treble' : 'bass') : home;
  $('#btnClef').style.display = one ? '' : 'none';
  $('#btnClef').innerHTML = glyphSvg(clef === 'bass' ? 'bass' : 'treble');
  $('#btnClef').dataset.clef = clef;
  // On a phone the grand staff is tiny, so one hand alone gets just its own staff; so does a flipped clef.
  // P.solo names the hand drawn on its own (beat and echo modes follow it); P.soloNotes are its notes as shown.
  // only both hands draws the grand staff: one hand gets one big staff
  const grand = twoHands() && !flip && P.hands === 'both';
  P.solo = !grand && (flip || hand === 'lh') ? hand : null;
  P.soloNotes = null;
  if (P.solo) {
    const src = hand === 'lh' ? s.lh : s.notes;
    P.soloNotes = flip ? shiftTo(src, clef) : src;
  }
  const toks = (ns: Note[] | null | undefined) => (ns || []).filter((n) => !n.r).flatMap((n) => n.keys.map((k) => k.m));
  const all = P.solo ? toks(P.soloNotes) : toks(s.notes).concat(P.hands !== 'rh' ? toks(s.lh) : []);
  playKb.setRange(Math.min(...all), Math.max(...all));
  if (P.solo) {
    P.drawn = drawStaff(playCard, P.soloNotes!, {
      scroll: true, lyrics: true, bars: s.bars !== false, clef, time: s.time, pickup: s.pickup, onTapBeat: jumpToBeat,
      key: s.key && s.key !== 'C' ? s.key : null, sig: s.keySig, fingers: hand === 'lh' ? s.lhFingers : s.fingers,
    });
    buildEvents();
    return;
  }
  P.drawn = drawStaff(playCard, s.notes, {
    scroll: true, lyrics: true, bars: s.bars !== false, clef: s.clef, time: s.time, pickup: s.pickup, onTapBeat: jumpToBeat,
    key: s.key && s.key !== 'C' ? s.key : null, sig: s.keySig, lh: grand ? s.lh : null, chords: grand ? s.chords : null,
    fingers: s.fingers, lhFingers: s.lhFingers,
  });
  // the hand that isn't being played is greyed out
  const dim = (d: Drawn['lh'], on: boolean) => d && [d.noteEls, d.letterEls].forEach((list) => list.forEach((e) => e && e.classList.toggle('dim', on)));
  dim(P.drawn, twoHands() && P.hands === 'lh');
  dim(P.drawn.lh, P.hands === 'rh');
  buildEvents();
}
function openSong(id: string, back = 'songs') {
  show('play');
  P.song = songById(id)!;
  P.back = back === 'level' || back === 'parent' ? back : 'songs'; // parent: a grown-up tried an added song
  // bass-clef songs have the melody in the left hand: start there unless both hands were picked
  const pref = progress.hands || 'rh';
  P.hands = !twoHands() ? 'rh' : P.song.melodyHand === 'lh' && pref === 'rh' ? 'lh' : pref;
  if (P.song.level) levelN = P.song.level;
  // speed is for one song only: every song starts at normal speed
  if (progress.speed !== undefined) { delete progress.speed; save(); }
  closeMore();
  setRealKeys();
  // the lane takes its space before the staff is drawn (the staff picks grand or single by its height)
  $('#playLane').classList.toggle('on', roomForLane());
  playCard.closest('.stage')!.classList.toggle('laneOn', roomForLane());
  $('#playTitle').innerHTML = `${esc(P.song.emoji)} ${esc(songName(P.song))}${otherName(P.song) ? `<small>${esc(otherName(P.song))}</small>` : ''}`;
  drawSong();
  restartSong(true);
  onNote = playInput;
  leaveHooks.push(stopDemo, stopMode, stopHint, closeMore);
  setSpeedBtn();
  setNormalBtn();
  askForEars();
}
function restartSong(first: boolean) {
  stopDemo();
  stopMode();
  P.e = 0; P.i = 0; P.mistakes = 0; P.missed = false; P.wrongRow = 0; P.wrongKeys = 0; P.rightKeys = 0; P.chordHits = 0; P.burst = { last: 0, n: 0, right: 0 };
  markUpTo(0);
  setLetters();
  setCurrent();
  const ev = evNow();
  if (first && ev) say(letsPlay(P.song, ev.need[0].label, realNames()));
}
// grey out every note that starts before `beat`, un-grey the rest
function markUpTo(beat: number) {
  [P.drawn, P.drawn!.lh].forEach((d) => {
    if (!d) return;
    d.beats.forEach((b, j) => [d.noteEls[j], d.letterEls[j], d.lyricEls[j]].forEach((e) => e && e.classList.toggle('done', b < beat - 1e-6)));
  });
}
function setCurrent() {
  const ev = evNow();
  $('#playProg').style.width = (P.e / Math.max(1, P.events.length)) * 100 + '%';
  if (!ev) { focusX(playCard, P.drawn!, null); playKb.setTarget(null); playKb.setFingers({}); expectNote(null); return; }
  ev.got = new Set();
  W.rate = 0;
  W.to = ev.beat;
  if (!P.mode && (!playLane.on || playLane.run !== W.run || !W.run)) waitLane();
  markUpTo(ev.beat);
  focusX(playCard, P.drawn!, P.drawn!.beatX(ev.beat));
  expectNote(ev.need[0].m);
  playKb.setTarget(ev.need.map((k) => k.m));
  playKb.setFingers(Object.fromEntries(ev.need.map((k) => [k.m, fingerFor(k)]).filter((x) => x[1])));
  bubble($('#playBubble'), `👉 ${needHtml(ev.need)}`);
  if (!P.mode) armHint($('#btnHint'));
}
/* the waiting lane (plain play and 👂 Listen): W.to is the beat that should sit on the line; the lane
   slides there smoothly. While 👂 plays, the beat runs on with the music (W.rate beats per ms). */
const W = { to: 0, shown: 0, last: 0, rate: 0, at: 0, cap: 0, run: null as object | null };
function laneBeat(now: number) {
  const want = W.rate ? Math.min(W.cap, W.to + (now - W.at) * W.rate) : W.to;
  const dt = Math.min(200, now - (W.last || now));
  W.last = now;
  W.shown = W.rate ? want : W.shown + (want - W.shown) * (1 - Math.exp(-dt / 110));
  return W.shown;
}
// when each note of a part starts, in beats
const partBeats = (notes: Note[]) => { let b = 0; return notes.map((n) => { const x = b; b += BEATS[n.d] || 1; return x; }); };
// A phone held sideways has no room for both the lane and a readable staff: there, plain play keeps just
// the staff (playing in time still gets the lane).
const bothHandsView = () => twoHands() && P.hands === 'both';
const roomForLane = () => innerHeight >= 500 && !bothHandsView();
function waitLane() {
  if (!roomForLane()) { if (playLane.run === W.run) playLane.stop(); W.run = null; return; }
  const hands: Part[] = !twoHands() ? ['rh'] : P.hands === 'both' ? ['rh', 'lh'] : [P.hands as Part];
  const parts = hands.map((id) => ({ notes: partNotes(id), id, lh: id === 'lh' && hands.length > 1 }));
  const beats = Object.fromEntries(parts.map((p) => [p.id, partBeats(p.notes)]));
  const s = P.song;
  W.shown = W.to; W.last = 0; W.rate = 0;
  playLane.start({
    parts, beatNow: laneBeat, per: barBeats(s.time), every: peckEvery(s.time), barBeat: s.pickup || 0,
    // notes before the beat on the line have been played
    result: (i, id) => (beats[id][i] < W.shown - 0.02 ? 'good' : null),
    finger: laneFinger(), letters: () => !!progress.letters,
  });
  W.run = playLane.run;
}
// Beat and echo modes step through the melody one note at a time.
// They follow the hand being played, or the melody when both are.
const modeHand = () => (!twoHands() ? 'rh' : P.hands === 'both' ? P.song.melodyHand : P.hands);
// .m is only read from notes, never rests (settle() steps over those)
const notesP = () => partNotes(modeHand()) as Sounding[];
const melDrawn = () => (!P.solo && modeHand() === 'lh' && P.drawn!.lh ? P.drawn!.lh : P.drawn!);
const focusMel = (i: number) => focusX(playCard, P.drawn!, melDrawn().xs[i]);
const skippable = (i: number) => notesP()[i] && (notesP()[i].r || (i > 0 && (notesP()[i - 1] as Sounding).tie));
const matches = (n: Note, m: number) => n.keys.some((k) => pc(k.m) === pc(m));
const markDone = (i: number) => [melDrawn().noteEls[i], melDrawn().letterEls[i], melDrawn().lyricEls[i]].forEach((e) => e && e.classList.add('done'));
// step over rests and tied notes
function settle() {
  while (P.i < notesP().length && skippable(P.i)) { markDone(P.i); P.i++; }
}
// Tap the music to go back (or ahead) to that spot.
function jumpToBeat(beat: number) {
  if (current !== 'play' || P.mode) return;
  stopDemo();
  const e = P.events.findIndex((ev) => ev.beat >= beat - 1e-6);
  P.e = e < 0 ? P.events.length - 1 : e;
  P.missed = false; P.wrongRow = 0;
  setCurrent();
  const ev = evNow();
  if (ev) { playNote(ev.need.map((k) => k.m), 0.7); act(playChicken(), 'peck', 300); }
}
// Three or more keys held down at once that the music doesn't ask for is a fist or a flat hand: the right
// notes in that handful don't count (also the ones pressed just before it reached three).
const midiHeld = new Map<number, number>(); // key -> when it went down (a lost note-off expires after 2 s)
function heldNow(source: NoteSource) {
  if (source !== 'midi') return playKb.held;
  const now = performance.now();
  midiHeld.forEach((t, m) => { if (now - t > 2000) midiHeld.delete(m); });
  return midiHeld.size;
}
function pressed(source: NoteSource, right: boolean, many: boolean) {
  if (source === 'mic') return; // the mic hears one note at a time
  const held = heldNow(source), b = P.burst;
  if (held <= 1) { b.n = 0; b.right = 0; b.last = 0; }
  b.n = held;
  if (right) b.right++;
  if (held >= 3 && !many) {
    P.chordHits += b.last ? (right ? 1 : 0) : b.right; // b.last: this handful was already counted
    b.last = 1;
  }
}
function playInput(m: number, source: NoteSource) {
  if (P.mode === 'beat') return beatInput(m, source);
  if (P.mode === 'echo') return echoInput(m);
  if (P.mode === 'spot') return spotInput(m, source);
  if (P.stopDemo) return;
  const ev = evNow();
  if (!ev) return;
  const hit = ev.need.find((k) => pc(k.m) === pc(m) && !ev.got.has(k));
  pressed(source, !!hit, ev.need.length >= 3);
  if (hit) {
    ev.got.add(hit);
    P.rightKeys++;
    playKb.flash(hit.m, 'good', 300);
    peck();
    act(playChicken(), 'peck', 300);
    if (source !== 'mic' && ev.got.size < ev.need.length) return;
    P.e++; P.missed = false; P.wrongRow = 0;
    if (P.e >= P.events.length) { markUpTo(1e9); return finishSong(); }
    const gap = evNow().beat - (ev.beat + Math.min(...ev.items.map((it) => BEATS[it.n.d])));
    setCurrent();
    if (gap > 0.01) bubble($('#playBubble'), `🤫 👉 ${needHtml(evNow().need)}`);
    else if (P.e % 6 === 0) { bubble($('#playBubble'), `${pick(PRAISE)} 👉 ${needHtml(evNow().need)}`); act(playChicken(), 'happy'); }
  } else if (!ev.need.some((k) => pc(k.m) === pc(m))) {
    if (!P.missed) { P.mistakes++; missedNote(ev.need[0].label); }
    P.missed = true;
    P.wrongRow++;
    P.wrongKeys++;
    playKb.flash(m, 'bad', 500);
    act(playChicken(), 'oops');
    bubble($('#playBubble'), `${bigLetter(m)} 🙈 👉 ${needHtml(ev.need)}`);
    playCard.classList.remove('shake'); void playCard.offsetWidth; playCard.classList.add('shake');
    if (P.wrongRow === 2) { say(oopsFind(ev.need[0].label)); nudgeHint($('#btnHint')); }
  }
}
// Eggs come from the share of notes played right, so a long song with a few slips still earns two.
// No egg (and no practice credit) when nothing was played in time, or when wrong keys far outnumber the
// right ones (a flat hand slapping the keyboard).
const MASH_MIN = 4;
function songResult(): { eggs: number; score?: string; words?: string } {
  const mashed = (right: number) => { const w = P.wrongKeys + P.chordHits, r = right - P.chordHits; return w >= MASH_MIN && w > r; };
  if (P.mode === 'beat' && P.judge) {
    const c = P.judge.counts(), n = P.judge.items.length || 1;
    const hits = c.good + c.early + c.late;
    const score = `🎯 ${hits} · 🙈 ${c.miss}`;
    if (!hits) return { eggs: 0, score, words: NO_NOTES };
    if (mashed(hits)) return { eggs: 0, score, words: TOO_MANY_KEYS };
    const share = (c.good + 0.5 * (c.early + c.late)) / n;
    const eggs = share >= 0.85 ? 3 : share >= 0.5 ? 2 : share >= 0.25 ? 1 : 0;
    return { eggs, score, words: eggs ? undefined : NO_NOTES };
  }
  if (mashed(P.rightKeys)) return { eggs: 0, words: TOO_MANY_KEYS };
  const n = P.mode === 'echo' ? notesP().filter((x, i) => !x.r && !skippable(i)).length : P.events.length;
  const share = 1 - P.mistakes / Math.max(1, n);
  return { eggs: P.mistakes === 0 ? 3 : share >= 0.8 ? 2 : 1 };
}
function finishSong() {
  const mode = P.mode;
  const { eggs, score, words } = songResult();
  stopMode();
  playKb.setTarget(null);
  playKb.setFingers({});
  $('#playProg').style.width = '100%';
  // a kid's own song is practice (it counts for today) but its eggs don't go in the coop
  if (eggs && P.song.level) progress.songs[P.song.id] = Math.max(progress.songs[P.song.id] || 0, eggs);
  save();
  const rec = recs.finish({ open: false });
  const list = songsForLevel(P.song.level);
  const nxt = list[list.indexOf(P.song) + 1];
  party(eggs, {
    again: () => { openSong(P.song.id, P.back); if (mode === 'beat') startBeatMode(); if (mode === 'echo') startEcho(); },
    next: () => (P.back === 'parent' ? show('parent') : nxt && songOpen(nxt) ? openSong(nxt.id, P.back) : show(P.song.level ? 'level' : 'songs')),
    words: words || songDone(eggs),
    rec,
    day: eggs ? dayWin() : null,
    back: P.back,
    score,
  });
}
function stopDemo() {
  if (P.stopDemo) { P.stopDemo(); P.stopDemo = null; }
  $('#btnListen').textContent = '👂';
  act(playChicken(), 'happy', 1);
  playChicken()?.classList.remove('dance');
}
// The notes of a part from `beat` on, with rests in front if its first note starts later (keeps hands in step).
// Returns { notes, beats } where beats[j] is when notes[j] starts.
function from(notes: Note[], beat: number) {
  let b = 0;
  const out: Note[] = [];
  const beats: number[] = [];
  notes.forEach((n) => {
    if (b >= beat - 1e-6) { out.push(n); beats.push(b); }
    b += BEATS[n.d];
  });
  let gap = (beats[0] ?? beat) - beat;
  const lead: Note[] = [];
  for (const [d, v] of [['h', 2], ['q', 1], ['8', 0.5]] as [string, number][]) while (gap >= v - 1e-6) { lead.push({ r: true, d, keys: [] } as unknown as Note); gap -= v; }
  let t = beat;
  const leadBeats = lead.map((n) => { const x = t; t += BEATS[n.d]; return x; });
  return { notes: lead.concat(out), beats: leadBeats.concat(beats) };
}
// Listen plays the song (both hands) from where you are, or from the start once it's finished.
$('#btnListen').addEventListener('click', () => {
  if (P.stopDemo) { stopDemo(); setCurrent(); return; }
  if (P.mode) { stopMode(); setCurrent(); }
  stopTalking();
  $('#btnListen').textContent = '⏹️';
  playChicken().classList.add('dance');
  playKb.setTarget(null);
  playKb.setFingers({});
  const start = P.e < P.events.length ? evNow().beat : 0;
  const r = from(partNotes('rh'), start);
  const tempo = P.song.tempo * speed();
  const stops: (() => void)[] = [];
  if (!P.mode && (playLane.run !== W.run || !W.run)) waitLane();
  stops.push(playSequence(r.notes, tempo, (j) => {
    const n = r.notes[j] as Sounding;
    // the lane runs on with the music from this note to the next
    W.to = r.beats[j]; W.at = performance.now(); W.rate = tempo / 60000; W.cap = r.beats[j] + (BEATS[n.d] || 1);
    focusX(playCard, P.drawn!, P.drawn!.beatX(r.beats[j]));
    if (n.r) { bubble($('#playBubble'), '🤫'); return; }
    playKb.flash(n.m, 'hl', 350);
    bubble($('#playBubble'), `🎵 ${bigLetter(n.m, n.label)}`);
  }, () => { P.stopDemo = null; stopDemo(); setCurrent(); }, 0.8));
  if (twoHands()) {
    const l = from(partNotes('lh'), start);
    stops.push(playSequence(l.notes, tempo, (j) => { const n = l.notes[j]; if (!n.r) n.keys.forEach((k) => playKb.flash(k.m, 'hl', 350)); }, null, 0.55));
  }
  P.stopDemo = () => stops.forEach((f) => f());
});
// start over: back to the first note, mistakes forgiven
$('#btnRestart').addEventListener('click', () => {
  cluck(); act(playChicken(), 'happy');
  if (P.mode === 'beat') return startBeatMode();
  if (P.mode === 'echo') return startEcho();
  restartSong(false);
  say(FROM_THE_TOP);
});

/* ---------- SPEED: snail, turtle, bunny ---------- */
// Slows down Listen, play-with-the-beat and echo. Remembered on this device.
const speed = () => (SPEEDS.includes(progress.speed!) ? progress.speed! : 1);
const SPEED_ICON = ['🐌', '🐢', '🐇'];
function setSpeedBtn() { $('#btnSpeed').textContent = SPEED_ICON[SPEEDS.indexOf(speed())]; $('#btnSpeed').classList.toggle('changed', speed() !== 1); }
$('#btnSpeed').addEventListener('click', () => {
  const k = (SPEEDS.indexOf(speed()) + SPEEDS.length - 1) % SPEEDS.length; // bunny → turtle → snail → bunny
  progress.speed = SPEEDS[k];
  save();
  setSpeedBtn();
  setNormalBtn();
  act(playChicken(), 'happy');
  // a running play-along starts over at the new speed; echo uses it from the next phrase
  if (P.mode === 'beat') return startBeatMode();
  if (!(P.mode === 'echo' && P.turn)) say(SPEED_WORDS[k]);
});

// Leaves play-with-the-beat or echo and goes back to plain "find the next note" playing.
function stopMode() {
  P.tok = null;
  playLane.stop();
  playCard.classList.remove('flow');
  if (P.beat) { P.beat.stop(); P.beat = null; }
  clearInterval(P.loop!);
  P.loop = null;
  if (P.stopEcho) { P.stopEcho(); P.stopEcho = null; }
  P.mode = null; P.judge = null; P.turn = false;
  $('#btnBeat').classList.remove('on');
  $('#btnEcho').classList.remove('on');
  $('#btnSpot').classList.remove('on');
  spot = null;
  setMoreBadge();
  playChicken()?.classList.remove('dance');
  [P.drawn, P.drawn && P.drawn.lh].forEach((d) => d && [d.noteEls, d.letterEls, d.lyricEls].forEach((list) => list.forEach((e) => e && e.classList.remove('miss', 'later'))));
}
// start one of the modes from the top of the song; returns a token that goes stale when the mode stops
function startMode(mode: 'beat' | 'echo') {
  stopTalking();
  restartSong(false);
  P.mode = mode;
  P.tok = {};
  playLane.stop();
  $(mode === 'beat' ? '#btnBeat' : '#btnEcho').classList.add('on');
  setMoreBadge();
  playKb.setTarget(null);
  playKb.setFingers({});
  expectNote(null);
  return P.tok;
}

/* ---------- PLAY WITH THE BEAT ---------- */
// The chicken pecks the beat (one bar to count in), the song moves along in time, and each note is
// scored for the right key at the right moment. Eggs come from how many notes were on the beat.
function startBeatMode() {
  const tok = startMode('beat');
  const s = P.song;
  const bpm = s.tempo * speed(), beatMs = 60000 / bpm;
  const per = barBeats(s.time), every = peckEvery(s.time);
  const lead = per - (s.pickup || 0); // beats from the first peck to the first note
  bubble($('#playBubble'), '🥁 👂');
  say(BEAT_START, () => {
    if (tok !== P.tok) return;
    P.beat = startBeat({
      bpm, every,
      accent: (k) => (k * every) % per === 0,
      onBeat: (k) => {
        if (tok !== P.tok) return;
        act(playChicken(), 'peck', Math.min(280, beatMs * every * 0.6));
        const b = k * every;
        if (b < lead - 1e-6) {
          const n = Math.ceil(lead / every);
          bubble($('#playBubble'), `<span class="count">${Array.from({ length: n }, (_, j) => `<i class="${j === k ? 'on' : ''}">${j + 1}</i>`).join('')}</span>`);
        }
      },
    });
    const start = P.beat.t0 + lead * beatMs;
    P.judge = new BeatJudge(notesP(), beatMs, start);
    playLane.start({ parts: [{ notes: notesP(), id: modeHand() }], start, beatMs, per, every, barAt: P.beat.t0, result: judged(P.judge), finger: laneFinger(), letters: () => !!progress.letters, onFrame: flowStaff(start, beatMs, 0) });
    P.shown = -1;
    P.loop = setInterval(beatLoop, 40);
  });
}
const GRADE: Record<string, string> = { good: '🎯', early: '👍', late: '👍' };
function paintJudge() {
  const j = P.judge!;
  j.items.forEach((it) => {
    if (it.result === 'miss') { markDone(it.i); melDrawn().noteEls[it.i]?.classList.add('miss'); }
  });
}
function beatLoop() {
  const j = P.judge;
  if (!j) return;
  const now = performance.now();
  if (j.tick(now).length) paintJudge();
  if (j.done) return finishSong();
  const k = j.current(now);
  if (k === null || k === P.shown) return;
  // show the next note a moment before it's due
  const it = j.items[k];
  if (it.t - now > Math.max(600, j.beatMs)) return;
  P.shown = k;
  P.i = it.i;
  const n = notesP()[it.i];
  if (!playLane.on) focusMel(it.i);
  playKb.setTarget(n.m);
  expectNote(n.m);
  $('#playProg').style.width = (it.i / notesP().length) * 100 + '%';
  bubble($('#playBubble'), `${P.grade ? `<span class="grade">${P.grade}</span> ` : ''}👉 ${bigLetter(n.m, n.label)}`);
  P.grade = '';
}
function beatInput(m: number, source: NoteSource) {
  const j = P.judge;
  if (!j) return; // still counting in
  const r = j.input(m, struckAt(source));
  if (!r || r.grade === 'wrong') P.wrongKeys++;
  pressed(source, !!r && r.grade !== 'wrong', false);
  if (!r) return;
  if (r.grade === 'wrong') { playKb.flash(m, 'bad', 400); act(playChicken(), 'oops'); return; }
  const i = j.items[r.k].i;
  markDone(i);
  paintJudge();
  playKb.flash(notesP()[i].m, 'good', 300);
  P.grade = GRADE[r.grade];
  if (r.grade === 'good') act(playChicken(), 'happy', 400);
  if (j.done) setTimeout(() => P.judge === j && finishSong(), 400);
}
$('#btnBeat').addEventListener('click', () => {
  if (P.mode === 'beat') { stopMode(); restartSong(false); return; }
  stopDemo();
  startBeatMode();
});

/* ---------- ECHO: the chicken plays a bit, you play it back ---------- */
function startEcho() {
  const tok = startMode('echo');
  P.phrases = phrases(notesP(), P.song);
  P.ph = 0;
  bubble($('#playBubble'), '🦜 👂');
  say(ECHO_START, () => tok === P.tok && echoPlay());
}
function echoPlay() {
  const tok = P.tok;
  const [a, b] = P.phrases[P.ph];
  const d = melDrawn();
  P.turn = false;
  P.echoWrong = 0;
  P.missed = false;
  markUpTo(d.beats[a]);
  [d.noteEls, d.letterEls, d.lyricEls].forEach((list) => list.forEach((e, j) => e && e.classList.toggle('later', j >= b)));
  playKb.setTarget(null);
  expectNote(null);
  $('#playProg').style.width = (a / notesP().length) * 100 + '%';
  playChicken().classList.add('dance');
  bubble($('#playBubble'), '🐔 🎵');
  const part = notesP().slice(a, b);
  P.stopEcho = playSequence(part, P.song.tempo * speed(), (j) => {
    focusMel(a + j);
    part[j].r || part[j].keys.forEach((k) => playKb.flash(k.m, 'hl', 350));
  }, () => {
    P.stopEcho = null;
    if (tok !== P.tok) return;
    playChicken().classList.remove('dance');
    P.i = a;
    settle();
    P.turn = true;
    focusMel(P.i);
    expectNote(notesP()[P.i].m);
    act(playChicken(), 'happy');
    bubble($('#playBubble'), '🐣 👉 🎹');
    armHint($('#btnHint'));
  });
}
function echoInput(m: number) {
  if (!P.turn) return;
  const [, b] = P.phrases[P.ph];
  const n = notesP()[P.i];
  if (matches(n, m)) {
    markDone(P.i);
    playKb.flash(n.m, 'good', 300);
    act(playChicken(), 'peck', 300);
    P.i++; P.missed = false;
    settle();
    if (P.i >= b) return echoPhraseDone();
    const x = notesP()[P.i];
    focusMel(P.i);
    expectNote(x.m);
    // after a slip, the glowing key shows the way; otherwise it's all by ear
    playKb.setTarget(P.echoWrong ? x.m : null);
    if (P.echoWrong) bubble($('#playBubble'), `👉 ${bigLetter(x.m, x.label)}`);
  } else {
    if (!P.missed) P.mistakes++;
    P.missed = true;
    P.echoWrong++;
    playKb.flash(m, 'bad', 500);
    act(playChicken(), 'oops');
    playCard.classList.remove('shake'); void playCard.offsetWidth; playCard.classList.add('shake');
    if (P.echoWrong >= 3) {
      // hear it again from the top of the phrase
      P.turn = false;
      const tok = P.tok;
      bubble($('#playBubble'), '🔁 👂');
      say(ECHO_AGAIN, () => tok === P.tok && echoPlay());
      return;
    }
    playKb.setTarget(n.m);
    bubble($('#playBubble'), `${bigLetter(m)} 🙈 👉 ${bigLetter(n.m, n.label)}`);
  }
}
function echoPhraseDone() {
  const tok = P.tok;
  P.turn = false;
  playKb.setTarget(null);
  expectNote(null);
  act(playChicken(), 'happy');
  cluck(2);
  bubble($('#playBubble'), `✅ ${pick(PRAISE)}`);
  setTimeout(() => {
    if (tok !== P.tok) return;
    P.ph++;
    if (P.ph >= P.phrases.length) finishSong();
    else echoPlay();
  }, 1200);
}
$('#btnEcho').addEventListener('click', () => {
  closeMore();
  if (P.mode === 'echo') { stopMode(); restartSong(false); return; }
  stopDemo();
  startEcho();
});
/* ---------- TRICKY SPOT: loop one phrase, slow then faster ---------- */
// 🔁 loops the phrase you're on (tap the music first to pick another spot). The chicken plays it, then you play
// it with the pecks at snail speed; a clean pass goes up to turtle, then bunny. A clean bunny pass fixes it,
// and the song carries on from there.
const SPOT_SPEEDS = [0.5, 0.75, 1];
const SPOT_ICON = ['🐌', '🐢', '🐇'];
type Spot = { a: number; b: number; lvl: number; tries: number };
let spot: Spot | null = null;
function startSpot() {
  stopDemo();
  stopTalking();
  const notes = notesP();
  const tl = timeline(notes);
  const beat = evNow() ? evNow().beat : 0;
  const phs = phrases(notes, P.song);
  const ph = phs.find(([, b]) => tl[b - 1].at + tl[b - 1].len > beat + 1e-6) || phs[phs.length - 1];
  P.mode = 'spot';
  P.tok = {};
  playLane.stop();
  spot = { a: ph[0], b: ph[1], lvl: 0, tries: 0 };
  $('#btnSpot').classList.add('on');
  setMoreBadge();
  const tok = P.tok;
  say(SPOT_START, () => tok === P.tok && spotRound());
}
// one go round the loop: listen at this speed, then play it with the pecks
function spotRound() {
  const tok = P.tok, sp = spot!;
  const d = melDrawn();
  const part = notesP().slice(sp.a, sp.b);
  const tempo = P.song.tempo * SPOT_SPEEDS[sp.lvl];
  markUpTo(d.beats[sp.a]);
  [d.noteEls, d.letterEls, d.lyricEls].forEach((list) => list.forEach((e, j) => e && (e.classList.toggle('later', j >= sp.b), e.classList.remove('miss'))));
  playKb.setTarget(null);
  expectNote(null);
  focusMel(sp.a);
  playChicken().classList.add('dance');
  bubble($('#playBubble'), `🔍 ${SPOT_ICON[sp.lvl]} 👂`);
  P.stopEcho = playSequence(part, tempo, (j) => {
    focusMel(sp.a + j);
    part[j].r || part[j].keys.forEach((k) => playKb.flash(k.m, 'hl', 350));
  }, () => {
    P.stopEcho = null;
    if (tok !== P.tok) return;
    playChicken().classList.remove('dance');
    markUpTo(d.beats[sp.a]);
    const beatMs = 60000 / tempo, per = barBeats(P.song.time);
    P.beat = startBeat({
      bpm: tempo, accent: (k) => k % per === 0,
      onBeat: (k) => {
        if (tok !== P.tok) return;
        act(playChicken(), 'peck', Math.min(280, beatMs * 0.6));
        if (k < per) bubble($('#playBubble'), `<span class="count">${Array.from({ length: per }, (_, j) => `<i class="${j === k ? 'on' : ''}">${j + 1}</i>`).join('')}</span>`);
      },
    });
    const start = P.beat.t0 + per * beatMs;
    P.judge = new BeatJudge(part, beatMs, start);
    playLane.start({ parts: [{ notes: part, id: modeHand() }], start, beatMs, per, barAt: P.beat.t0, result: judged(P.judge), finger: laneFinger(sp.a), letters: () => !!progress.letters, onFrame: flowStaff(start, beatMs, d.beats[sp.a]) });
    P.shown = -1;
    P.loop = setInterval(spotLoop, 40);
  });
}
function spotLoop() {
  const j = P.judge, sp = spot;
  if (!j || !sp) return;
  const now = performance.now();
  j.tick(now).forEach((k) => melDrawn().noteEls[sp.a + j.items[k].i]?.classList.add('miss'));
  if (j.done) return spotPassDone();
  const k = j.current(now);
  if (k === null || k === P.shown) return;
  const it = j.items[k];
  if (it.t - now > Math.max(600, j.beatMs)) return;
  P.shown = k;
  const n = j.notes[it.i] as Sounding;
  if (!playLane.on) focusMel(sp.a + it.i);
  playKb.setTarget(n.m);
  expectNote(n.m);
}
function spotInput(m: number, source: NoteSource) {
  const j = P.judge, sp = spot;
  if (!j || !sp) return;
  const r = j.input(m, struckAt(source));
  if (!r) return;
  if (r.grade === 'wrong') { playKb.flash(m, 'bad', 400); act(playChicken(), 'oops'); return; }
  markDone(sp.a + j.items[r.k].i);
  playKb.flash(m, 'good', 300);
  bubble($('#playBubble'), `${GRADE[r.grade]} ${SPOT_ICON[sp.lvl]}`);
  if (j.done) setTimeout(() => P.judge === j && spotPassDone(), 400);
}
function spotPassDone() {
  const j = P.judge!, sp = spot!;
  if (P.beat) { P.beat.stop(); P.beat = null; }
  playLane.stop();
  playCard.classList.remove('flow');
  clearInterval(P.loop!);
  P.loop = null;
  P.judge = null;
  playKb.setTarget(null);
  expectNote(null);
  const c = j.counts();
  const clean = c.miss === 0 && c.good >= j.items.length / 2;
  const tok = P.tok;
  sp.tries++;
  if (clean && sp.lvl === SPOT_SPEEDS.length - 1) {
    // fixed: back to normal playing, from the start of the spot
    cluck(2); confetti(20); act(playChicken(), 'happy', 900);
    bubble($('#playBubble'), '✅ 🔍 🎉');
    say(SPOT_FIXED);
    const beat = melDrawn().beats[sp.a];
    stopMode();
    jumpToBeat(beat);
    return;
  }
  // after three tries at one speed it goes up anyway (practice still counts)
  if (clean || sp.tries >= 3) { sp.lvl++; sp.tries = 0; cluck(2); act(playChicken(), 'happy', 700); }
  else act(playChicken(), 'oops');
  bubble($('#playBubble'), `🎯 ${c.good + c.early + c.late} · 🙈 ${c.miss}`);
  say(sp.tries === 0 ? SPOT_FASTER : SPOT_AGAIN, () => tok === P.tok && spotRound());
}
$('#btnSpot').addEventListener('click', () => {
  closeMore();
  if (P.mode === 'spot') { stopMode(); setCurrent(); return; }
  if (P.mode) stopMode();
  startSpot();
});

window.addEventListener('resize', () => {
  if (current !== 'play' || !P.drawn) return;
  if (playLane.on && playLane.run !== W.run) return; // playing in time: the staff follows the lane
  if (P.mode) return focusMel(P.i);
  const ev = evNow();
  focusX(playCard, P.drawn, ev ? P.drawn.beatX(ev.beat) : null);
});

/* ---------- 🧰 MORE TOOLS, and BACK TO NORMAL ---------- */
// The song screen shows four big tools (listen, hint, start over, beat). The rest live in the 🧰 drawer.
const moreBtn = $('#btnTools'), moreBox = $('#moreTools');
function closeMore() { moreBox.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); }
moreBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const open = moreBox.hidden;
  moreBox.hidden = !open;
  moreBtn.setAttribute('aria-expanded', String(open));
  if (open) cluck();
});
// a tap anywhere else closes it (the tools inside keep it open, so a kid can see what changed)
document.addEventListener('pointerdown', (e) => {
  if (moreBox.hidden) return;
  const t = e.target as Element;
  if (!t.closest('#moreTools') && !t.closest('#btnTools')) closeMore();
});
// the 🧰 shows what is going on inside it: recording, echo or tricky spot
function setMoreBadge() {
  const on = $('#playRec').classList.contains('on') ? '🔴' : P.mode === 'echo' ? '🦜' : P.mode === 'spot' ? '🔍' : '';
  moreBtn.querySelector('.badge')!.textContent = on;
}
// While recording, the ⏹️ button moves out of the drawer next to the big tools, so it is easy to stop.
const recBtn = $('#playRec');
new MutationObserver(() => {
  const on = recBtn.classList.contains('on');
  const home = on ? $('#play .playtools') : moreBox;
  if (recBtn.parentElement !== home) { if (on) home.insertBefore(recBtn, $('#btnListen')); else home.insertBefore(recBtn, home.firstChild); }
  recBtn.classList.toggle('round', on);
  if (on) closeMore();
  setMoreBadge();
}).observe(recBtn, { attributes: true, attributeFilter: ['class'] });

// Settings a stray tap can change and that stay per kid (hand, clef, letters) show as a pill next to the
// big tools when they are not the normal ones; one tap puts them all back. Speed is per song (see openSong).
const notNormal = () => ({
  hands: twoHands() && (progress.hands || 'rh') !== 'rh',
  clef: !!progress.clefFlip && $('#btnClef').style.display !== 'none',
  letters: !progress.letters,
  speed: speed() !== 1,
});
function setNormalBtn() {
  const n = notNormal();
  const icons: string[] = [];
  if (n.hands) icons.push(`<span>${HANDS[(progress.hands || 'rh') as Hands]}</span>`);
  if (n.clef) icons.push(`<span>${glyphSvg($('#btnClef').dataset.clef === 'bass' ? 'bass' : 'treble')}</span>`);
  if (n.letters) icons.push('<span class="nope">🔤</span>');
  if (n.speed) icons.push(`<span>${SPEED_ICON[SPEEDS.indexOf(speed())]}</span>`);
  const b = $('#btnNormal');
  b.hidden = !icons.length;
  b.querySelector('.what')!.innerHTML = icons.join('');
  $('#btnHands').classList.toggle('changed', n.hands);
  $('#btnClef').classList.toggle('changed', n.clef);
  $('#btnLetters').classList.toggle('changed', n.letters);
}
$('#btnNormal').addEventListener('click', () => {
  const redraw = notNormal().hands || notNormal().clef;
  delete progress.hands; delete progress.clefFlip; delete progress.speed;
  progress.letters = true;
  save();
  if (redraw) {
    stopDemo(); stopMode();
    P.hands = !twoHands() ? 'rh' : P.song.melodyHand === 'lh' ? 'lh' : 'rh';
    drawSong();
    restartSong(false);
  } else setLetters();
  setSpeedBtn();
  setNormalBtn();
  act(playChicken(), 'happy');
  say(BACK_TO_NORMAL);
});
// A real piano is playing (the mic is listening, or a USB keyboard is plugged in): the on-screen keys shrink
// to a strip and the music gets the room.
function setRealKeys() {
  const real = micOn() || midiNames.length > 0;
  if ($('#play').classList.contains('realkeys') === real) return;
  $('#play').classList.toggle('realkeys', real);
  if (current === 'play' && P.drawn) requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
}
new MutationObserver(setRealKeys).observe($('#mic'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(setRealKeys).observe($('#midi'), { attributes: true, attributeFilter: ['class'] });
// A phone turned upright shows "turn me sideways" over the song: stop what is playing, so the round is not
// lost underneath. The kid starts it again when the phone is back on its side.
const upright = matchMedia('(orientation:portrait) and (max-width:700px)');
upright.addEventListener('change', () => {
  if (!upright.matches || current !== 'play') return;
  stopDemo();
  if (P.mode) { stopMode(); restartSong(false); }
  closeMore();
  bubble($('#playBubble'), '⏸️');
});

/* ---------- HINT: the chicken shows (and plays) the next note ---------- */
// The 🐔 button bounces after 8 seconds without a right note, or after two wrong notes in a row.
const STUCK_MS = 8000;
let stuckTimer: ReturnType<typeof setTimeout> | null = null;
function armHint(btn: HTMLElement) { clearTimeout(stuckTimer!); btn.classList.remove('nudge'); stuckTimer = setTimeout(() => btn.classList.add('nudge'), STUCK_MS); }
function nudgeHint(btn: HTMLElement) { clearTimeout(stuckTimer!); btn.classList.add('nudge'); }
function stopHint() { clearTimeout(stuckTimer!); $('#btnHint').classList.remove('nudge'); $('#btnLessonHint').classList.remove('nudge'); }
// play the keys, make them hop, then say the note's name
function showHint(kb: Keyboard, keys: number[], label: string, chicken: Element | null) {
  playNote(keys, 0.8);
  keys.forEach((m) => kb.flash(m, 'hint', 1600));
  act(chicken, 'happy', 600);
  setTimeout(() => say(noteWords(label)), 700);
}
const pulse = (el: Element | null | undefined) => { if (!el) return; el.classList.remove('pulse'); void el.getBoundingClientRect(); el.classList.add('pulse'); };
$('#btnHint').addEventListener('click', () => {
  stopHint();
  if (P.stopDemo || P.mode === 'beat' || P.mode === 'spot') return;
  if (P.mode === 'echo') {
    if (!P.turn) return;
    const n = notesP()[P.i];
    playKb.setTarget(n.m);
    bubble($('#playBubble'), `💡 👉 ${bigLetter(n.m, n.label)}`);
    showHint(playKb, n.keys.map((k) => k.m), n.label, playChicken());
    return armHint($('#btnHint'));
  }
  const ev = evNow();
  if (!ev) return;
  bubble($('#playBubble'), `💡 👉 ${needHtml(ev.need)}`);
  pulse(P.drawn!.cur);
  showHint(playKb, ev.need.map((k) => k.m), ev.need[0].label, playChicken());
  armHint($('#btnHint'));
});
$('#btnLessonHint').addEventListener('click', () => lessonHelp(false));

/* ---------- record and share ---------- */
// Recordings are kept per player; a removed player's recordings go with them
const recs = setupRecordings({ show, toast, ask: (...a) => ask(...a), undo: (f) => offerUndo(f), bubble, bigLetter, player: playerId });
players.onRemove(deletePlayerRecordings);
players.onRemove(deletePlayerSongs);
players.onRemove(deleteDraft);
players.purge(); // players removed over a week ago are deleted for good now
recs.button($('#playRec'), () => ({ title: songName(P.song), emoji: P.song.emoji, song: P.song.id }));
recs.button($('#freeRec'), () => ({ title: 'My song', emoji: '🎹', song: null }));

/* ---------- ear game (src/eartraining.ts) ---------- */
const ears = setupEarTraining({ show, bubble, bigLetter, act, party: (...a) => party(...a), progress: () => progress, save, setInput: (f) => { onNote = f; }, noteIn, keyUp });

/* ---------- learn games: Egg Rush, Echo Game, Twinkle Twist (src/games.ts) ---------- */
const games = setupGames({ show, bubble, bigLetter, act, party: (...a) => party(...a), progress: () => progress, save, setInput: (f) => { onNote = f; }, noteIn, keyUp });

/* ---------- Fresh Tunes sight reading (src/freshtunes.ts) ---------- */
const fresh = setupFreshTunes({ missed: (m) => missedNote(nameOf(m)), show, bubble, bigLetter, act, party: (...a) => party(...a), progress: () => progress, save, setInput: (f) => { onNote = f; }, noteIn, keyUp });

/* ---------- Write a Song (src/write.ts) ---------- */
function loadMySongs() { setUserSongs(listMySongs(playerId())); }
loadMySongs();

/* ---------- private songs from the family's own GitHub repo (src/privatesongs.ts) ---------- */
// The saved copy is used right away (works offline); a fresh copy is fetched in the background on each launch.
type PrivateResult = { added: number; skipped: { id: string; why: string }[] };
let privateResult: PrivateResult = { added: 0, skipped: [] };
function usePrivateSongs(list: unknown[]): PrivateResult {
  const checked = list.map(cleanSong);
  const r = setPrivateSongs(checked.flatMap((c) => ('song' in c ? [c.song] : [])));
  const bad = checked.flatMap((c, i) => ('why' in c ? [{ id: String((list[i] as any)?.id ?? `song ${i + 1}`), why: c.why }] : []));
  privateResult = { added: r.added.length, skipped: [...bad, ...r.skipped] };
  if (current === 'level') renderLevel(); else if (current === 'songs') renderSongs();
  return privateResult;
}
async function refreshPrivateSongs(): Promise<string> {
  const store = browserStore(), src = readSource(store);
  if (!src) return '';
  try {
    const list = await download(src);
    writeSource(store, { ...src, songs: list, at: Date.now(), error: '' });
    usePrivateSongs(list);
    return '';
  } catch (e) {
    const error = (e as Error).message || String(e);
    writeSource(store, { ...src, error });
    return error;
  }
}
{
  const src = readSource(browserStore());
  if (src) { usePrivateSongs(src.songs); if (navigator.onLine !== false) refreshPrivateSongs(); }
}
const privateSongs = {
  source: () => readSource(browserStore()),
  result: () => privateResult,
  // a grown-up typed a repo (and maybe a new token): download now; keep the old token when the box was left empty
  async connect(repo: string, token: string): Promise<string> {
    const store = browserStore(), old = readSource(store);
    const r = /^https:\/\//.test(repo.trim()) && !/github\.com\//.test(repo) ? repo.trim() : repoName(repo);
    if (!r) return 'That doesn\'t look like a GitHub repo. Use owner/name, like chrisstrahl/chicken-piano-songs.';
    writeSource(store, { repo: r, path: old?.path || DEFAULT_PATH, token: token.trim() || old?.token || '', at: old?.repo === r ? old.at : 0, songs: old?.repo === r ? old.songs : [], error: '' });
    const err = await refreshPrivateSongs();
    // a repo or token that didn't work isn't kept: the one from before stays (or none)
    if (err) { if (old) writeSource(store, old); else forgetSource(store); }
    return err;
  },
  forget() { forgetSource(browserStore()); usePrivateSongs([]); },
};

/* ---------- songs a grown-up uploaded as score files (src/uploads.ts, src/scoreimport.ts) ---------- */
let uploadSkipped: { id: string; why: string }[] = [];
function useUploads() {
  const list = listUploads(browserStore());
  const checked = list.map(cleanSong);
  const r = setPrivateSongs(checked.flatMap((c) => ('song' in c ? [c.song] : [])), 'up-');
  uploadSkipped = [...checked.flatMap((c, i) => ('why' in c ? [{ id: list[i].title || list[i].id, why: c.why }] : [])), ...r.skipped];
  if (current === 'level') renderLevel(); else if (current === 'songs') renderSongs();
}
useUploads();
let stopPreview: (() => void) | null = null;
const uploads = {
  list: () => listUploads(browserStore()),
  skipped: () => uploadSkipped,
  max: MAX_UPLOADS,
  read: (name: string, bytes: Uint8Array) => importScore(name, bytes, uploadId()),
  add(song: SongData): boolean { const ok = addUpload(browserStore(), song); if (ok) useUploads(); return ok; },
  remove(id: string) { removeUpload(browserStore(), id); useUploads(); },
  // play the first few bars so a grown-up can hear the file came through right; tap again to stop
  preview(song: SongData): boolean {
    if (stopPreview) { stopPreview(); stopPreview = null; return false; }
    startAudio();
    const notes = parse(song.notes).slice(0, 24);
    const lh = song.lh ? parse(song.lh) : [];
    const beats = notes.reduce((a, n) => a + (BEATS[n.d] || 1), 0);
    let t = 0;
    const lhPart = lh.filter((n) => { const ok = t < beats - 1e-6; t += BEATS[n.d] || 1; return ok; });
    const stops = [playSequence(notes, song.tempo, null, () => { stopPreview = null; }), lhPart.length ? playSequence(lhPart, song.tempo, null, null, 0.55) : () => {}];
    stopPreview = () => stops.forEach((f) => f());
    return true;
  },
};

const write = setupWrite({
  show, bubble, bigLetter, act, ask: (...a) => ask(...a), undo: (f) => offerUndo(f), toast, player: () => players.current(),
  setInput: (f) => { onNote = f; }, noteIn, keyUp, changed: () => { loadMySongs(); if (current === 'songs') renderSongs(); },
});
document.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-write]')) write.open(); });

/* ---------- grown-ups' page (src/parent.ts) ---------- */
const parent = setupParent({
  show, ask: (...a) => ask(...a), toast, players: () => players.list(), levels: LEVELS, songs: SONGS,
  removePlayer(id) {
    if (!players.remove(id)) return false;
    usePlayer(players.current().id);
    return true;
  },
  restorePlayer: (id) => players.restore(id),
  removedPlayers: () => players.removedList(),
  kidSetting(id, key, on) {
    if (id === playerId()) { progress[key] = on; save(); if (key === 'realNames') setNamesBtn(); return; }
    const p = players.progress(id);
    p[key] = on;
    players.save(p, id);
  },
  calibrate,
  lags: () => readJSON<Partial<Record<NoteSource, number>>>(browserStore(), KEYS.lag, {}),
  resetLag: (source) => clearLag(source),
  midi: () => ({ supported: midiSupported(), names: midiNames.slice() }),
  trimmed: (id) => readTrimmed()[id] || null,
  clearTrimmed: (id) => clearTrimmed(id),
  playSong: (id) => { if (songById(id)) openSong(id, 'parent'); },
  progressOf: (id) => (id === playerId() ? progress : players.progress(id)),
  recordingsOf: (id) => listRecordings(id).length,
  avatar: (p) => `<span class="av">${avatarChicken(p.avatar)}</span>`,
  store: browserStore(), maxPlayers: MAX_PLAYERS, limits: { recordings: MAX_SAVED, mysongs: MAX_MYSONGS, uploads: MAX_UPLOADS },
  reload: () => { players.reload(); reloadLags(); usePlayer(players.current().id); },
  privateSongs,
  uploads,
});

/* ---------- ear quizzes: Mystery Melodies, Happy or Sad (src/quizgames.ts) ---------- */
const quizzes = setupQuizzes({ show, bubble, act, party: (...a) => party(...a), progress: () => progress, save, songOpen });

/* ---------- Black-key Jam (src/jam.ts) ---------- */
const jam = setupJam({
  setInput: (f) => { onNote = f; }, noteIn, keyUp, bubble, bigLetter, act,
  micEars: () => micOn() && !midiNames.length,
  record: (b, what) => { const was = recs.on; recs.begin(b, what); return !was && recs.on; },
  stopRecording: () => !!recs.finish({ open: false }),
  recOn: () => recs.on,
  cancelRecording: () => recs.cancel(),
  savedToday: () => progress.jamDay === dayKey(new Date()),
  markSaved: () => { progress.jamDay = dayKey(new Date()); save(); },
});
recs.button($('#jamRec'), () => ({ title: 'Black-key Jam', emoji: '⚫', song: null }));
// Learn: tapping a column's icon says what kind of games it holds
document.querySelectorAll<HTMLElement>('#learn [data-cat]').forEach((b) => b.addEventListener('click', () => say(LEARN_CATS[+b.dataset.cat!])));

/* ---------- yes / no question ---------- */
// danger: the yes answer throws something away. The box turns red, yes becomes a red 🗑️ with words under it,
// and the safe answer is the green one where yes usually sits (kids who can't read press the green button).
function ask(html: string, words: string, onYes: () => void, opts: AskOpts = {}) {
  $('#askText').innerHTML = html;
  $('#ask').classList.toggle('danger', !!opts.danger);
  $('#askYes').textContent = opts.danger ? '🗑️' : '✔️';
  $('#askNo').textContent = opts.danger ? '✋' : '✖️';
  $('#askYesWord').textContent = opts.yes || (opts.danger ? 'Throw away' : 'Yes');
  $('#askNoWord').textContent = opts.no || (opts.danger ? 'Keep it' : 'No');
  $('#askYes').setAttribute('aria-label', $('#askYesWord').textContent!);
  $('#askNo').setAttribute('aria-label', $('#askNoWord').textContent!);
  $('#ask').classList.add('show');
  say(words);
  const close = () => { $('#ask').classList.remove('show'); stopTalking(); };
  $('#askYes').onclick = () => { close(); onYes(); };
  $('#askNo').onclick = close;
}

/* ---------- undo: after something was thrown away, a button brings it back for a few seconds ---------- */
let undoTimer: ReturnType<typeof setTimeout> | null = null;
function offerUndo(restore: () => void, ms = 10000) {
  const box = $('#undo');
  clearTimeout(undoTimer!);
  box.classList.add('show');
  $('#undoBtn').onclick = () => { hideUndo(); restore(); cluck(2); say(UNDO_BACK); };
  undoTimer = setTimeout(hideUndo, ms);
}
function hideUndo() { clearTimeout(undoTimer!); $('#undo').classList.remove('show'); }

/* ---------- CELEBRATION ---------- */
// eggs won (a lesson gives 1, a song up to 3); chick: a level was just finished
// rec: a recording that just stopped with the song, to listen to from here
// day: today's practice (dayWin()); laying today's egg gets its own cheer
function party(eggs: number, { again, next, words, chick = false, rec = null, day = null, max = 3, back, score }: PartyOptions) {
  eggs = Math.max(0, Math.min(max, eggs));
  $('#partyEggs').innerHTML = chick ? '<span>🥚</span><span>🐣</span>'
    : '<span>🥚</span>'.repeat(eggs) + '<span style="filter:grayscale(1) opacity(.25)">🥚</span>'.repeat(max - eggs);
  $('#partyTitle').textContent = eggs === max ? 'BAWK-TASTIC!' : eggs || chick ? 'BAWK!' : '🔁 🎹';
  $('#party').classList.toggle('noegg', !eggs && !chick);
  $('#partyScore').textContent = score || '';
  $('#party').classList.add('show');
  $('#partyChicken').classList.toggle('dance', eggs > 0 || chick);
  // no egg (nothing played, or the keyboard was slapped): no cheering
  if (eggs > 0 || chick) { bawk(); confetti(); }
  const pd = $('#partyDay');
  pd.style.display = day ? '' : 'none';
  if (day) {
    const n = streak(progress.days);
    pd.classList.toggle('laid', day.laid);
    pd.innerHTML = `<span class="pips">${goalPips(day.today)}</span>${day.laid ? `<span class="fire">🔥 ${n}</span>` : ''}`;
    if (day.laid) { words = ([] as string[]).concat(words, dayEgg(n)); setTimeout(() => confetti(40), 2500); }
  }
  setTimeout(() => say(words), 1300);
  const close = () => { $('#party').classList.remove('show'); $('#partyChicken').classList.remove('dance'); };
  $('#partyAgain').onclick = () => { close(); again(); };
  $('#partyNext').onclick = () => { close(); next(); };
  $('#partyHome').textContent = back ? '⬅️' : '🏠';
  $('#partyHome').onclick = () => { close(); show(back || 'home'); };
  $('#partyRec').style.display = rec ? '' : 'none';
  $('#partyRec').onclick = () => { close(); recs.openRec(rec!.id); };
}

/* ---------- LESSON PLAYER ---------- */
const lessonKb = makeKeyboard($('#lessonKb'), (m) => noteIn(m, 'tap'), keyUp);
const lessonLane = makeLane($('#lessonLane') as HTMLCanvasElement, lessonKb, $('#lessonKb'));
// lv is set by openLesson before anything reads it
const L: LessonState = { lv: null as unknown as Level, li: 0, step: 0, sub: 0, stopHear: null, locked: false, hits: 0, got: new Set(), done: false, echo: [], seqPos: 0 };
const lessonCard = $('#lessonStaff');
type LessonState = {
  lv: Level; li: number; step: number; sub: number; stopHear: (() => void) | null; locked: boolean; hits: number;
  got: Set<number>; done: boolean; echo: Note[]; seqPos: number; seqDrawn?: Drawn;
  wrongRow?: number; // wrong keys in a row (two get help, as in songs)
  downAt?: Record<number, number>; // chord steps: when each goal key (pitch class) was last pressed
  // rhythm steps: the scorer while the child plays, tries so far, notes played during a rest, long notes let go early,
  // and when each key was struck (to see how long it was held)
  judge?: BeatJudge | null; tries?: number; slips?: number; short?: number; pressed?: Record<number, { t: number; len: number }>;
};
const lessonChicken = () => $('#lessonChicken');
const lesson = () => L.lv.lessons[L.li];
const stepObj = () => lesson().steps[L.step];
const round = () => (stepObj() as Step<'choice'>).rounds[L.sub];

function openLesson(n: number, i: number) {
  show('lesson');
  L.lv = LEVELS[n - 1]; L.li = i; L.step = 0;
  // backed out of this lesson earlier today: pick up on the same step
  const at = progress.lessonAt;
  if (at && at.id === lesson().id && at.day === dayKey(new Date()) && at.step < lesson().steps.length) L.step = at.step;
  levelN = n;
  onNote = lessonInput;
  onRelease = lessonRelease;
  leaveHooks.push(stopHear, stopHint, stopLessonHelp);
  preloadVoice(lesson().steps.map((st) => [st.say, st.more, (st as Step<'key'>).hint]));
  renderStep();
  askForEars();
}
function stopHear() { L.stopHear && L.stopHear(); L.stopHear = null; }
function hear(tokens: string | undefined, { tempo = 92, vel = 0.8 as number | number[], clap = false } = {}) {
  if (!tokens) return;
  stopHear();
  const notes = parse(tokens);
  act(lessonChicken(), 'happy');
  const tl = timeline(notes);
  const counts = L.seqDrawn ? L.seqDrawn.countEls : [];
  const g = gen;
  L.stopHear = playSequence(notes, tempo, (i) => {
    const n = notes[i];
    if (clap) cluck(1);
    if (!n.r) n.keys.forEach((k) => lessonKb.flash(k.m, 'down', 300));
    // light each beat the note lasts, one after the other
    if (counts.length) for (let b = 0; b < tl[i].len; b++) setTimeout(() => g === gen && L.stopHear && lightBeat(Math.floor(tl[i].at) + b), b * 60000 / tempo);
  }, () => { L.stopHear = null; if (g === gen) lightBeat(-1); }, vel);
}
// say the step's words, then (optionally) play its music
function sayThen(text: string, after?: (() => void) | null) {
  const g = gen;
  say(text, () => { if (g === gen && after) after(); });
}
function staff(tokens: string | undefined, s: { clef?: string; time?: string | null; repeat?: boolean; [k: string]: unknown }, extra: StaffOpts = {}) {
  lessonCard.style.display = '';
  const notes = tokens ? parse(tokens) : [];
  // one or two notes get a short staff, so they're drawn big
  return drawStaff(lessonCard, notes, { minWidth: notes.length && notes.length <= 2 ? 240 : 420, clef: s.clef || 'treble', time: s.time || null, repeat: !!s.repeat, ...extra });
}
function keyboard(on: boolean, rangeTokens?: string | null) {
  $('#lessonKb').parentElement!.style.display = on ? '' : 'none';
  const [lo, hi] = rangeTokens ? range(rangeTokens) : [LOW, HIGH];
  lessonKb.setRange(lo, hi);
  lessonKb.reset();
}
function choices(html: string) {
  $('#lessonChoices').style.display = html ? '' : 'none';
  $('#lessonChoices').innerHTML = html || '';
}

function renderStep() {
  const les = lesson();
  const s = stepObj();
  gen++;
  stopHear();
  Object.assign(L, { sub: 0, locked: false, hits: 0, got: new Set(), done: false, echo: [], seqPos: 0, judge: null, wrongRow: 0, downAt: {} });
  expectNote(null);
  stopLessonHelp();
  progress.lessonAt = { id: les.id, step: L.step, day: dayKey(new Date()) };
  save();
  $('#lessonTitle').textContent = `${les.emoji} ${les.title}`;
  $('#lessonDots').innerHTML = les.steps.map((_, i) => `<i class="${i < L.step ? 'done' : i === L.step ? 'on' : ''}"></i>`).join('');
  $('#btnNext').style.display = 'none';
  $('#btnLessonHint').style.display = ['key', 'seq', 'show'].includes(s.type) ? '' : 'none';
  stopHint();
  $('#btnMore').style.display = s.more ? '' : 'none';
  $('#btnHear').style.display = (s as Step<'show'>).hear || s.type === 'rhythm' || (s.type === 'choice' && s.rounds.some((r) => r.hear)) ? '' : 'none';
  lessonCard.style.display = 'none';
  lessonCard.parentElement!.classList.toggle('rhythm', s.type === 'rhythm');
  lessonCard.parentElement!.classList.toggle('grand', s.type === 'rhythm' && !!s.lh);
  lessonCard.parentElement!.classList.toggle('nostaff', s.type === 'rhythm' && !!s.noStaff);
  L.seqDrawn = undefined;
  choices('');
  ({ show: showStep, key: keyStep, seq: seqStep, name: namePrompt, beats: beatsPrompt, choice: choicePrompt, rhythm: rhythmStep })[s.type]();
}
function nextStep() {
  stopHear();
  if (L.step < lesson().steps.length - 1) { L.step++; renderStep(); return; }
  finishLesson();
}
function finishLesson() {
  const les = lesson();
  const lv = L.lv;
  const songsBefore = songsOpenIn(lv);
  const wasDone = levelDone(lv);
  progress.lessons[les.id] = true;
  delete progress.lessonAt;
  save();
  const newSongs = songsForLevel(lv.n).slice(songsBefore, songsOpenIn(lv)).slice(0, 5);
  const hatched = !wasDone && levelDone(lv);
  const newLevel = hatched && lv.n < 10;
  // several new songs get one line, not one each (a level's end used to queue five)
  const words = lessonDone(newSongs.length > 1 ? [] : newSongs.map(spokenName), (hatched && lv.n) as number);
  if (newSongs.length > 1) words.splice(1, 0, NEW_SONGS);
  if (newSongs.length) setTimeout(() => toast(`🔓 ${newSongs.map((x) => `${x.emoji} ${songName(x)}`).join('  ')}`, 5000), 900);
  const nxt = lv.lessons[L.li + 1] && !progress.lessons[lv.lessons[L.li + 1].id] ? lv.lessons[L.li + 1] : null;
  party(1, {
    max: 1,
    chick: hatched,
    again: () => openLesson(lv.n, L.li),
    // the next lesson first: a new song can need notes the next lessons teach (level 1's songs use C D E,
    // and lesson 1 only taught C). After the level's last lesson the arrow goes to a new song.
    next: () => {
      if (nxt) return openLesson(lv.n, L.li + 1);
      const song = levelSong(lv.n);
      if (song) return openSong(song.id, 'level');
      if (newLevel) { levelN = lv.n + 1; return show('level'); }
      show('level');
    },
    words,
    day: dayWin(),
    back: 'level',
  });
  // the last level: a much bigger party
  if (hatched && lv.n === LEVELS.length) { const g = gen; [600, 1400, 2200, 3000].forEach((t) => setTimeout(() => g === gen && confetti(60), t)); $('#party').classList.add('champion'); leaveHooks.push(() => $('#party').classList.remove('champion')); }
}
function stepDone() {
  L.done = true;
  expectNote(null);
  stopLessonHelp();
  lessonKb.setTarget(null);
  act(lessonChicken(), 'happy');
  cluck(2);
  bubble($('#lessonBubble'), `✅ ${pick(PRAISE)}`);
  $('#btnNext').style.display = '';
}
$('#btnNext').addEventListener('click', nextStep);
$('#btnSay').addEventListener('click', () => say(stepObj().say));
$('#btnMore').addEventListener('click', () => say(stepObj().more));
$('#btnHear').addEventListener('click', () => {
  const s = stepObj();
  stopTalking();
  if (s.type === 'choice') { const r = round(); return hear(r.hear, { tempo: r.tempo, vel: r.vel }); }
  if (s.type === 'rhythm') { if (!L.judge && !L.done) { stopHear(); rhythmDemo(); } return; }
  hear((s as Step<'show'>).hear, { clap: (s as Step<'show'>).clap, vel: (s as Step<'show'>).hearVel || 0.8 });
});
$('#btnLessonBack').addEventListener('click', () => show('level'));

/* show: explain, then do it. Every show step has a goal: play the glowing keys `times` times. */
const goalPcs = (s: Step<'show'>) => [...new Set(ms(s.goal).map(pc))];
const labelFor = (s: Step<'show'>, p: number) => { const k = parse(s.goal).flatMap((n) => n.keys).find((x) => pc(x.m) === p); return k ? k.label : nameOf(p); };
function needed(s: Step<'show'>) { const g = goalPcs(s); return { times: s.times || 1, distinct: Math.min(s.times || 1, g.length) }; }
function goalHtml(s: Step<'show'>) {
  const { times } = needed(s);
  return `<span class="goal">${Array.from({ length: times }, (_, i) => (i < L.hits ? '🥚' : '<i class="egg0">🥚</i>')).join('')}</span>`;
}
function showStep() {
  const s = stepObj() as Step<'show'>;
  const k = s.keys || {};
  // without a range, make sure every highlighted key fits (F5 in Line Notes)
  keyboard(true, k.range || (k.hl && `${k.hl} C E5`));
  const hl = ms(k.hl);
  lessonKb.setHL(hl);
  lessonKb.setGroups(k.groups as boolean);
  lessonKb.setLetters(k.letters || 'all');
  // right hand: thumb (1) on the lowest key; left hand: pinky (5) on the lowest key
  if (k.fingers) { const up = [...hl].sort((a, b) => a - b); lessonKb.setFingers(Object.fromEntries(up.map((m, i) => [m, k.fingers === 'lh' ? up.length - i : i + 1]))); }
  if (s.staff !== undefined) L.seqDrawn = staff(s.staff, s, { letters: !s.clap && !s.lh, counts: !!s.count, lh: s.lh ? parse(s.lh) : null });
  const g = goalPcs(s);
  if (g.length === 1) expectNote(ms(s.goal)[0]);
  bubble($('#lessonBubble'), `${s.text} ${goalHtml(s)}`);
  sayThen(s.say, s.hear ? () => hear(s.hear, { clap: s.clap, vel: s.hearVel || 0.8 }) : () => hopKeys(s.together ? [ms(s.goal)] : ms(s.goal).map((m) => [m])));
  armLessonHelp();
}
// Act the bubble out: the keys to play hop one after the other (a chord's keys hop together)
function hopKeys(groups: number[][]) {
  const g = gen;
  groups.forEach((keys, i) => setTimeout(() => { if (g === gen && !L.done) keys.forEach((m) => lessonKb.flash(m, 'hint', 600)); }, i * 450));
}
// a show step whose keys have no letters yet (Find C's black keys, High and Low): help in pictures, not note names
const unnamed = (s: Step<'show'>) => (s.keys || {}).letters === 'none';
function showInput(m: number, source: NoteSource) {
  const s = stepObj() as Step<'show'>;
  if (s.echo) {
    L.echo.push(noteOf(m, 'q'));
    if (L.echo.length > 8) L.echo.shift();
    lessonCard.style.display = '';
    drawStaff(lessonCard, L.echo, { minWidth: 420, clef: s.clef || 'treble' });
  }
  if (L.done) return;
  const g = goalPcs(s);
  if (g.includes(pc(m)) && s.together && source !== 'mic') {
    // a chord: every goal key down within a moment of each other (the mic only hears one, so one is enough there)
    const now = performance.now();
    L.downAt![pc(m)] = now;
    lessonKb.flash(m, 'good', 400);
    L.wrongRow = 0;
    if (!g.every((p) => now - (L.downAt![p] ?? -1e9) < CHORD_MS)) return;
  }
  if (g.includes(pc(m))) {
    armLessonHelp();
    lessonKb.setTarget(null);
    L.wrongRow = 0;
    lessonKb.flash(m, 'good', 400);
    act(lessonChicken(), 'peck', 300);
    if (s.together) { L.hits = needed(s).times; g.forEach((p) => L.got.add(p)); return stepDone(); }
    L.hits++;
    L.got.add(pc(m));
    if (g.length >= 7) say(noteWords(nameOf(m)));
    const { times, distinct } = needed(s);
    if (L.hits >= times && L.got.size >= distinct) return stepDone();
    // all the taps used up on the same key? wait for the missing ones
    if (L.hits >= times) L.hits = times - 1;
    const rest = g.filter((p) => !L.got.has(p));
    const hint = L.hits >= times - 1 && rest.length && L.got.size < distinct ? ` 👉 ${bigLetter(rest[0], labelFor(s, rest[0]))}` : '';
    bubble($('#lessonBubble'), `${bigLetter(m, labelFor(s, pc(m)))} ${goalHtml(s)}${hint}`);
  } else {
    lessonKb.flash(m, 'bad', 500);
    act(lessonChicken(), 'oops');
    const want = g.find((p) => !L.got.has(p)) ?? g[0];
    // no letters taught yet: keep the picture, don't answer in note names
    if (unnamed(s)) bubble($('#lessonBubble'), `🙈 ${s.text} ${goalHtml(s)}`);
    else bubble($('#lessonBubble'), `${bigLetter(m)} 🙈 👉 ${bigLetter(want, labelFor(s, want))} ${goalHtml(s)}`);
    lessonWrong();
  }
}
const CHORD_MS = 600; // a chord's keys count as together when pressed within this

/* Help comes by itself, as in songs: after two wrong keys in a row, or a long wait, the chicken says what to
   find and the key glows (solid, like a song's next key). The 🐔 button does the same at any time. */
const LESSON_STUCK_MS = 12000;
let lessonStuck: ReturnType<typeof setTimeout> | null = null;
function stopLessonHelp() { clearTimeout(lessonStuck!); lessonStuck = null; }
function armLessonHelp() {
  armHint($('#btnLessonHint'));
  stopLessonHelp();
  const g = gen;
  lessonStuck = setTimeout(() => { if (g === gen && current === 'lesson' && !L.done && !L.locked) lessonHelp(true); }, LESSON_STUCK_MS);
}
function lessonWrong() {
  L.wrongRow = (L.wrongRow || 0) + 1;
  const s = stepObj();
  if (L.wrongRow === 2) lessonHelp(true);
  else if (L.wrongRow === 1 && s.type === 'show' && s.wrong) say(s.wrong);
}
// what to find now in a key, seq or show step: the key, its name, and the words to say
function lessonWant(): { keys: number[]; label: string; words: string } | null {
  const s = stepObj();
  if (s.type === 'key') { const n = (parse(s.targets) as Sounding[])[L.sub]; return { keys: [n.m], label: n.label, words: noteWords(n.label) }; }
  if (s.type === 'seq') { const n = (parse(s.seqs[L.sub]) as Sounding[])[L.seqPos]; return n ? { keys: [n.m], label: n.label, words: noteWords(n.label) } : null; }
  if (s.type === 'show') {
    const g = goalPcs(s);
    if (s.together) return { keys: ms(s.goal), label: labelFor(s, g[0]), words: unnamed(s) ? EAR_HINT : s.say };
    const want = g.find((p) => !L.got.has(p)) ?? g[0];
    const m = ms(s.goal).find((x) => pc(x) === want)!;
    return { keys: [m], label: labelFor(s, want), words: unnamed(s) ? s.wrong || EAR_HINT : noteWords(labelFor(s, want)) };
  }
  return null;
}
// auto: help that came by itself says "Oops! Find D" like a song does
function lessonHelp(auto: boolean) {
  stopHint();
  stopLessonHelp();
  if (L.locked || L.done) return;
  const w = lessonWant();
  if (!w) return;
  const s = stepObj();
  if (s.type === 'seq') pulse(L.seqDrawn && L.seqDrawn.cur);
  lessonKb.setTarget(w.keys.length > 1 ? w.keys : w.keys[0]);
  playNote(w.keys, 0.8);
  w.keys.forEach((m) => lessonKb.flash(m, 'hint', 1600));
  act(lessonChicken(), 'happy', 600);
  const named = !(s.type === 'show' && (unnamed(s) || s.together));
  const g = gen;
  setTimeout(() => g === gen && say(auto && named ? oopsFind(w.label) : w.words), 700);
  armLessonHelp();
}

/* key: find each target, one at a time */
function keyStep() {
  const s = stepObj() as Step<'key'>;
  keyboard(true, s.range);
  lessonKb.setLetters(s.letters || 'all');
  keyPrompt(true);
}
function keyPrompt(first: boolean) {
  const s = stepObj() as Step<'key'>;
  const n = (parse(s.targets) as Sounding[])[L.sub];
  expectNote(n.m);
  lessonKb.setTarget(null); // a hint may have lit the last one
  bubble($('#lessonBubble'), `🎹 ${bigLetter(n.m, n.label)}`);
  if (first) sayThen(s.say); else say(noteWords(n.label));
  L.wrongRow = 0;
  armLessonHelp();
}
function keyInput(m: number) {
  const s = stepObj() as Step<'key'>;
  const targets = (parse(s.targets) as Sounding[]);
  const n = targets[L.sub];
  if (pc(m) === pc(n.m)) {
    lessonKb.flash(m, 'good', 500);
    quizRight(() => advanceSub(targets.length, () => keyPrompt(false)));
  } else {
    lessonKb.flash(m, 'bad', 500);
    bubble($('#lessonBubble'), `${bigLetter(m)} 🙈 👉 ${bigLetter(n.m, n.label)}`);
    L.wrongRow = (L.wrongRow || 0) + 1;
    if (L.wrongRow === 2) lessonHelp(true); else quizWrong();
  }
}

/* seq: play a little tune in order */
function seqStep() {
  const s = stepObj() as Step<'seq'>;
  keyboard(true, s.range || s.seqs.join(' '));
  if (s.read) lessonKb.setLetters('none');
  seqPrompt(true);
}
function seqPrompt(first: boolean) {
  const s = stepObj() as Step<'seq'>;
  const tune = (parse(s.seqs[L.sub]) as Sounding[]);
  L.seqPos = 0;
  L.seqDrawn = staff(s.seqs[L.sub], s, { letters: !s.read });
  lessonKb.setHL(s.read ? [] : tune.map((n) => n.m));
  seqTarget();
  if (first) sayThen(s.say);
}
function seqTarget() {
  const s = stepObj() as Step<'seq'>;
  const tune = (parse(s.seqs[L.sub]) as Sounding[]);
  const n = tune[L.seqPos];
  lessonKb.setTarget(s.read ? null : n.m);
  expectNote(n.m);
  L.seqDrawn!.cur.setAttribute('x', (L.seqDrawn!.xs[L.seqPos] - 22) as unknown as string);
  L.seqDrawn!.noteEls.forEach((e, j) => e && e.classList.toggle('done', j < L.seqPos));
  L.wrongRow = 0;
  armLessonHelp();
  bubble($('#lessonBubble'), `${tune.map((x, j) => (j < L.seqPos ? '🥚' : j === L.seqPos ? (s.read ? '👀' : bigLetter(x.m, x.label)) : '<i class="egg0">🥚</i>')).join('')}`);
}
function seqInput(m: number) {
  const s = stepObj() as Step<'seq'>;
  const tune = (parse(s.seqs[L.sub]) as Sounding[]);
  const n = tune[L.seqPos];
  if (pc(m) === pc(n.m)) {
    lessonKb.flash(m, 'good', 300);
    peck();
    act(lessonChicken(), 'peck', 300);
    L.seqPos++;
    if (L.seqPos >= tune.length) { lessonKb.setTarget(null); return quizRight(() => advanceSub(s.seqs.length, () => seqPrompt(false))); }
    seqTarget();
  } else {
    lessonKb.flash(m, 'bad', 500);
    act(lessonChicken(), 'oops');
    lessonWrong();
  }
}

/* name: what note is this? */
function namePrompt() {
  const s = stepObj() as Step<'name'>;
  const n = (parse(s.notes) as Sounding[])[L.sub];
  // the eggs are the answer, so no screen keyboard (the staff gets its room); a played key still answers
  if (L.sub === 0) { keyboard(false); sayThen(s.say); }
  expectNote(n.m);
  staff(`${n.letter}${n.keys[0].acc}${n.keys[0].oct}:w`, s, { letters: false });
  bubble($('#lessonBubble'), '🤔 ❓');
  const pool = [...s.pool];
  const others = shuffle(pool.filter((l) => l !== n.letter));
  const opts = pool.length <= 4 ? pool : shuffle([n.letter, ...others.slice(0, 2)]);
  choices(opts.map((l) => `<button class="choice" data-ans="${l}" style="color:${COLORS[l]}">${l}</button>`).join(''));
}
function nameAnswer(ans: string, btn: HTMLElement | null) {
  const s = stepObj() as Step<'name'>;
  const notes = (parse(s.notes) as Sounding[]);
  const n = notes[L.sub];
  if (ans === n.letter) {
    btn && btn.classList.add('right');
    playNote(n.m, 0.8);
    quizRight(() => advanceSub(notes.length, namePrompt));
  } else {
    if (btn) { btn.classList.remove('wrong'); void btn.offsetWidth; btn.classList.add('wrong'); }
    quizWrong();
  }
}

/* beats: how many beats does this note get? */
const BEAT_LABEL = (b: number) => (b === 0.5 ? '½' : String(b));
function beatsPrompt() {
  const s = stepObj() as Step<'beats'>;
  const d = s.durs[L.sub];
  if (L.sub === 0) { keyboard(false); sayThen(s.say); }
  staff(`G:${d}`, s, { letters: false });
  bubble($('#lessonBubble'), '👏 ❓');
  const right = BEATS[d];
  const all = [0.5, 1, 2, 3, 4];
  const opts = [right, ...shuffle(all.filter((b) => b !== right)).slice(0, 2)].sort((a, b) => a - b);
  choices(opts.map((b) => `<button class="choice" data-ans="${BEAT_LABEL(b)}">${BEAT_LABEL(b)}<small>${b >= 1 ? '👏'.repeat(b) : '👏½'}</small></button>`).join(''));
}

/* choice: look or listen, then pick */
function choicePrompt() {
  const s = stepObj() as Step<'choice'>;
  const r = round();
  const hl = ms(r.hl);
  keyboard(hl.length > 0, r.hl ? r.hl : null);
  if (hl.length) { lessonKb.setHL(hl); lessonKb.setLetters('none'); }
  if (r.staff !== undefined) staff(r.staff, { clef: r.clef, time: r.time, repeat: r.repeat }, { letters: false });
  else lessonCard.style.display = 'none';
  bubble($('#lessonBubble'), r.ask ? `<span class="ask">${r.ask}</span> = ❓` : r.hear ? '👂 ❓' : '🤔 ❓');
  choices(r.options.map((o) => `<button class="choice${o.length > 2 ? ' wide' : ''}" data-ans="${o}">${o}</button>`).join(''));
  const play = r.hear ? () => hear(r.hear, { tempo: r.tempo, vel: r.vel ?? 0.8 }) : null;
  if (L.sub === 0) sayThen(s.say, play);
  else if (play) { const g = gen; setTimeout(() => g === gen && play(), 500); }
}
function choiceAnswer(ans: string, btn: HTMLElement) {
  const s = stepObj() as Step<'choice'>;
  if (ans === round().answer) {
    btn.classList.add('right');
    quizRight(() => advanceSub(s.rounds.length, () => { gen++; choicePrompt(); }));
  } else {
    btn.classList.remove('wrong'); void btn.offsetWidth; btn.classList.add('wrong');
    quizWrong();
    if (round().hear) { const g = gen; setTimeout(() => g === gen && hear(round().hear, { tempo: round().tempo, vel: round().vel ?? 0.8 }), 700); }
  }
}

function quizRight(after: () => void) {
  L.locked = true;
  act(lessonChicken(), 'happy');
  cluck(2);
  bubble($('#lessonBubble'), `✅ ${pick(PRAISE)}`);
  const g = gen;
  setTimeout(() => { if (g !== gen) return; L.locked = false; after(); }, 1100);
}
function quizWrong() {
  act(lessonChicken(), 'oops');
  const s = stepObj() as Step<'key'>;
  if (s.hint) say(s.hint);
}
function advanceSub(total: number, prompt: () => void) {
  L.sub++;
  if (L.sub >= total) nextStep(); else prompt();
}
$('#lessonChoices').addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-ans]');
  if (!b || L.locked) return;
  const s = stepObj();
  if (s.type === 'name') nameAnswer(b.dataset.ans!, b);
  else if (s.type === 'beats') {
    if (b.dataset.ans === BEAT_LABEL(BEATS[s.durs[L.sub]])) { b.classList.add('right'); quizRight(() => advanceSub(s.durs.length, beatsPrompt)); }
    else { b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); quizWrong(); }
  } else if (s.type === 'choice') choiceAnswer(b.dataset.ans!, b);
});
function lessonInput(m: number, source: NoteSource) {
  if (L.locked) return;
  const s = stepObj();
  if (s.type === 'rhythm') rhythmInput(m, source);
  else if (s.type === 'show') showInput(m, source);
  else if (s.type === 'key') keyInput(m);
  else if (s.type === 'seq') seqInput(m);
  else if (s.type === 'name') { if (pc(m) === pc((parse(s.notes) as Sounding[])[L.sub].m)) nameAnswer((parse(s.notes) as Sounding[])[L.sub].letter, $(`#lessonChoices [data-ans="${(parse(s.notes) as Sounding[])[L.sub].letter}"]`)); else { lessonKb.flash(m, 'bad', 500); quizWrong(); } }
}

/* rhythm: the chicken plays it with the pecks, then counts in one bar and the child plays it back in time.
   The beat numbers under the staff light up as the beats go by, so a half note is seen to last two of them. */
const RHYTHM_TEMPO = 72;
const rhythmNotes = (s: Step<'rhythm'>) => parse(s.play || s.staff);
const rhythmBeatMs = (s: Step<'rhythm'>) => 60000 / (s.tempo || RHYTHM_TEMPO);
// how many beats note i sounds for, ties included
const holdBeats = (notes: Note[], i: number) => { let b = BEATS[notes[i].d] || 1; for (let j = i; (notes[j] as Sounding).tie && notes[j + 1]; j++) b += BEATS[notes[j + 1].d] || 1; return b; };
function lightBeat(b: number) {
  const d = L.seqDrawn;
  if (!d || !d.countEls.length) return;
  d.countEls.forEach((e, j) => e.classList.toggle('on', j === b));
  d.cur.setAttribute('x', String(b < 0 ? -10000 : d.countAt(b) - 22));
}
function rhythmStep() {
  const s = stepObj() as Step<'rhythm'>;
  const all = s.play || s.staff;
  keyboard(true, s.range || `${all} C E5`);
  const keys = [...new Set(ms(all))];
  lessonKb.setHL(keys);
  lessonKb.setLetters('hl');
  if (new Set(keys.map(pc)).size === 1) expectNote(keys[0]);
  if (!s.noStaff) L.seqDrawn = staff(s.staff, s, { letters: !s.lh, counts: true, lh: s.lh ? parse(s.lh) : null });
  L.tries = 0;
  bubble($('#lessonBubble'), '👂 🐔');
  sayThen(s.say, rhythmDemo);
}
// Pecks the beat: one bar to count in, then the rhythm. demo: the chicken plays the notes itself.
// Returns the time (performance.now) the first note is due.
function rhythmRun(demo: boolean, onEnd?: () => void) {
  const s = stepObj() as Step<'rhythm'>;
  const g = gen;
  const notes = rhythmNotes(s), tl = timeline(notes);
  const total = tl.length ? tl[tl.length - 1].at + tl[tl.length - 1].len : 0;
  const per = barBeats(s.time), beatMs = rhythmBeatMs(s);
  const timers: ReturnType<typeof setTimeout>[] = [];
  const beat = startBeat({
    bpm: 60000 / beatMs,
    accent: (k) => k % per === 0,
    onBeat: (k) => {
      if (g !== gen) return;
      act(lessonChicken(), 'peck', Math.min(280, beatMs * 0.6));
      const b = k - per;
      if (b < 0) {
        bubble($('#lessonBubble'), `<span class="count">${Array.from({ length: per }, (_, j) => `<i class="${j === k ? 'on' : ''}">${j + 1}</i>`).join('')}</span>`);
        return;
      }
      if (b === 0) bubble($('#lessonBubble'), demo ? '👂 🐔' : '🎹 🥁');
      if (b >= total) {
        lightBeat(-1);
        if (onEnd) { stop(); onEnd(); }
        return;
      }
      lightBeat(b);
      if (demo) tl.filter((t) => t.play && t.at >= b - 1e-6 && t.at < b + 1 - 1e-6).forEach((t) => timers.push(setTimeout(() => {
        if (g !== gen) return;
        const n = notes[t.i];
        if (n.r) return;
        const keys = n.keys.map((x) => x.m);
        playNote(keys, (holdBeats(notes, t.i) * beatMs * 0.95) / 1000);
        keys.forEach((m) => lessonKb.flash(m, 'down', Math.min(500, holdBeats(notes, t.i) * beatMs)));
      }, (t.at - b) * beatMs)));
    },
  });
  const loop = setInterval(rhythmLoop, 40);
  const stop = () => { beat.stop(); timers.forEach(clearTimeout); clearInterval(loop); if (L.stopHear === stop) { L.stopHear = null; lessonLane.stop(); } };
  stopHear();
  L.stopHear = stop;
  // the notes fall onto their keys: in the chicken's go they sink in as it plays them, in the child's go
  // they light up or turn grey as the judge scores them
  const start = beat.t0 + per * beatMs;
  const at = new Map(tl.map((t) => [t.i, t.at]));
  // a grand staff (both hands) needs the room more than the lane does
  if (!s.lh) lessonLane.start({
    notes, start, beatMs, per, barAt: beat.t0, letters: () => true,
    result: demo ? (i) => (performance.now() >= start + (at.get(i) || 0) * beatMs ? 'good' : null) : (i) => {
      const it = L.judge && L.judge.items.find((x) => x.i === i);
      return it ? it.result : null;
    },
  });
  return start;
}
function rhythmDemo() {
  const g = gen;
  L.judge = null;
  rhythmMarks(null);
  rhythmRun(true, () => setTimeout(() => g === gen && rhythmTurn(), 400));
}
function rhythmTurn() {
  const s = stepObj() as Step<'rhythm'>;
  const g = gen;
  bubble($('#lessonBubble'), '🎹 👂');
  say(RHYTHM_TURN, () => {
    if (g !== gen) return;
    Object.assign(L, { slips: 0, short: 0, pressed: {} });
    const t1 = rhythmRun(false);
    L.judge = new BeatJudge(rhythmNotes(s), rhythmBeatMs(s), t1);
  });
}
// color the drawn notes by how they went (only when the staff shows exactly what is judged)
function rhythmMarks(j: BeatJudge | null) {
  const s = stepObj() as Step<'rhythm'>;
  const d = L.seqDrawn;
  if (!d || s.play) return;
  d.noteEls.forEach((e) => e && e.classList.remove('done', 'miss'));
  if (j) j.items.forEach((it) => { const e = d.noteEls[it.i]; if (e && it.result) e.classList.add(it.result === 'miss' ? 'miss' : 'done'); });
}
function rhythmLoop() {
  const j = L.judge;
  if (!j) return;
  if (j.tick(performance.now()).length) { rhythmMarks(j); act(lessonChicken(), 'oops'); }
  if (j.done) rhythmFinish();
}
function rhythmFinish() {
  const j = L.judge!;
  L.judge = null;
  stopHear();
  lightBeat(-1);
  rhythmMarks(j);
  const c = j.counts();
  // no need to be perfect: pass when 3 of 4 notes land on or near the beat (and half right on it)
  const n = j.items.length, hits = c.good + c.early + c.late;
  const ok = hits >= n * 0.75 && (L.slips || 0) <= 1 && c.good >= n / 2;
  const score = `🎯 ${hits}/${n} · 🙈 ${c.miss}`;
  L.tries = (L.tries || 0) + 1;
  if (ok || L.tries >= 3) {
    stepDone();
    // the bubble says what the voice says: held too short gets the ⏳
    const hold = ok && !!L.short;
    bubble($('#lessonBubble'), `✅ ${score}${hold ? ' ⏳ ✋' : ''}`);
    say(ok ? (hold ? RHYTHM_HOLD : RHYTHM_GOOD) : RHYTHM_OK);
    return;
  }
  const g = gen;
  act(lessonChicken(), 'oops');
  bubble($('#lessonBubble'), `${score} 🔁`);
  setTimeout(() => g === gen && say(RHYTHM_AGAIN, () => g === gen && rhythmDemo()), 900);
}
function rhythmInput(m: number, source: NoteSource) {
  const s = stepObj() as Step<'rhythm'>;
  const j = L.judge;
  if (!j || L.done) return; // listening or counting in
  const at = struckAt(source);
  const r = j.input(m, at);
  if (!r) {
    // a key during a rest
    const notes = rhythmNotes(s);
    const b = (at - j.items[0].t) / j.beatMs + timeline(notes)[j.items[0].i].at;
    const t = timeline(notes).find((x) => b >= x.at && b < x.at + x.len);
    if (t && notes[t.i].r) { L.slips = (L.slips || 0) + 1; lessonKb.flash(m, 'bad', 400); act(lessonChicken(), 'oops'); bubble($('#lessonBubble'), '🤫'); if (L.slips === 1) say(RHYTHM_SHH); }
    return;
  }
  if (r.grade === 'wrong') { lessonKb.flash(m, 'bad', 400); act(lessonChicken(), 'oops'); return; }
  const it = j.items[r.k];
  lessonKb.flash(m, 'good', 300);
  L.pressed![m] = { t: struckAt(source, true), len: holdBeats(j.notes, it.i) };
  rhythmMarks(j);
  bubble($('#lessonBubble'), r.grade === 'good' ? '🎯' : r.grade === 'early' ? '🐇 👍' : '🐢 👍');
  if (r.grade === 'good') act(lessonChicken(), 'happy', 400);
  if (j.done) setTimeout(() => L.judge === j && rhythmFinish(), 300);
}
// screen keys and USB keyboards say when a key is let go: a long note let go well before its time gets a nudge
function lessonRelease(m: number) {
  const p = L.pressed && L.pressed[m];
  if (!p || stepObj().type !== 'rhythm') return;
  delete L.pressed![m];
  if (L.done || !L.judge) return; // let go after the try ended: the result is already said
  const s = stepObj() as Step<'rhythm'>;
  const held = (performance.now() - p.t) / rhythmBeatMs(s);
  if (p.len >= 2 && held < p.len - 0.75) { L.short = (L.short || 0) + 1; bubble($('#lessonBubble'), '⏳ ✋'); }
}

/* ---------- FREE PLAY ---------- */
const freeKb = makeKeyboard($('#freeKb'), (m) => noteIn(m, 'tap'), keyUp);
freeKb.setRange(48, 76);
// Free play draws what is played the way a saved recording is drawn (src/recorder.ts): every note keeps
// its real start and length (taps, USB keys and heard notes are all timed from the strike, and the mic
// hears a note stop), the beat is counted from the playing (or is the metronome's when it's on), and a
// pause becomes a rest.
const F: { rec: ReturnType<typeof makeRecorder>; notes: Note[]; drawn: string; iv?: ReturnType<typeof setInterval> } = { rec: makeRecorder(), notes: [], drawn: '' };
const FREE_SHOW = 8; // notes (and rests) on the staff
function drawFree() {
  const all = F.rec.peek();
  const recent = all.slice(-24);
  const { tokens } = toTokens(recent, freeBeat ? FREE_BPM : guessTempo(all.slice(-40)));
  if (tokens === F.drawn) return;
  F.drawn = tokens;
  const notes = parse(tokens);
  // start the staff on a note, not a rest
  let from = Math.max(0, notes.length - FREE_SHOW);
  while (from < notes.length - 1 && notes[from].r) from++;
  F.notes = notes.slice(from);
  // low notes read better on the bass staff
  const ns = F.notes.filter((n) => !n.r);
  const low = ns.filter((n) => n.m < 60).length > ns.length / 2;
  drawStaff($('#freeStaff'), F.notes, { minWidth: FREE_W, clef: low ? 'bass' : 'treble', pack: true });
}
let micEnd: ((m: number, at: number) => void) | null = null;
const FREE_W = 560; // room for 8 notes, so the staff stays the same size as it fills
// Free play metronome: pecks at 90 beats a minute, and then the notes are counted in that beat.
const FREE_BPM = 90;
let freeBeat: ReturnType<typeof startBeat> | null = null;
function stopFreeBeat() { if (freeBeat) freeBeat.stop(); freeBeat = null; $('#btnFreeBeat').classList.remove('on'); }
$('#btnFreeBeat').addEventListener('click', () => {
  if (freeBeat) return stopFreeBeat();
  $('#btnFreeBeat').classList.add('on');
  freeBeat = startBeat({ bpm: FREE_BPM, onBeat: () => act($('#freeChicken'), 'peck', 250) });
});
// Tap-along check (grown-ups' page, parent.ts): the chicken pecks 12 beats and a grown-up plays any key on each
// one, with the input the kids use (screen, microphone or USB keyboard). The usual gap between peck and key is
// this device's delay for that input (speaker, mic, keyboard app), and every game played in time takes it off
// from then on. Too few keys, or keys all over the place, are refused rather than saved (src/calibrate.ts).
const CAL_BPM = 80;
function calibrate(done: (r: CalResult) => void) {
  stopFreeBeat();
  startAudio();
  const g = gen;
  const ov = document.createElement('div');
  ov.className = 'calib';
  ov.innerHTML = `<div class="chicken">🐔</div>
    <h3>Timing check</h3>
    <p>Play any key right on each peck of the chicken, 12 times.<br>Use what the kids use: the screen, the piano (with the ears on) or the USB keyboard.</p>
    <div class="dots">${'○'.repeat(CAL_N)}</div>
    <button class="btn red" id="calCancel">✖ Cancel</button>`;
  document.body.appendChild(ov);
  const hen = ov.querySelector('.chicken'), dots = ov.querySelector<HTMLElement>('.dots')!;
  const hits: { t: number; source: NoteSource }[] = [];
  const prev = { onNote, onRelease };
  onNote = (_m, source) => hits.push({ t: struckAt(source, true), source });
  onRelease = null;
  ov.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('#calCancel')) return;
    e.preventDefault();
    hits.push({ t: e.timeStamp, source: 'tap' });
  });
  const beat = startBeat({
    bpm: CAL_BPM,
    accent: (k) => k % 4 === 0,
    onBeat: (k) => {
      act(hen, 'peck', 250);
      dots.textContent = '●'.repeat(Math.min(k + 1, CAL_N)) + '○'.repeat(Math.max(0, CAL_N - k - 1));
      if (k === CAL_N) finish(false);
    },
  });
  let over = false;
  function finish(cancelled: boolean) {
    if (over) return;
    over = true;
    beat.stop();
    ov.remove();
    if (g === gen) { onNote = prev.onNote; onRelease = prev.onRelease; }
    if (cancelled) return done({ ok: false, why: 'cancelled' });
    const r = calibration(hits, beat.t0, beat.gap);
    if (r.ok) setLag(r.source, r.lag);
    done(r);
  }
  ov.querySelector('#calCancel')!.addEventListener('click', () => finish(true));
}
function openFree() {
  leaveHooks.push(stopFreeBeat, () => { micEnd = null; clearInterval(F.iv); F.rec.stop(); });
  F.rec.start();
  F.notes = [];
  F.drawn = '';
  drawStaff($('#freeStaff'), [], { minWidth: FREE_W, pack: true });
  bubble($('#freeBubble'), '🎹 🎤 ❓');
  onNote = (m, source) => {
    F.rec.down(m, source, 0.8, struckAt(source, true));
    drawFree();
    bubble($('#freeBubble'), bigLetter(m));
    freeKb.flash(m, 'hl', 600);
    act($('#freeChicken'), Math.random() < 0.3 ? 'happy' : 'peck', 500);
  };
  onRelease = (m) => { F.rec.up(m, performance.now()); drawFree(); };
  micEnd = (m, at) => { F.rec.up(m, at, true); drawFree(); };
  // a note still sounding grows on the staff
  clearInterval(F.iv);
  F.iv = setInterval(drawFree, 300);
}

/* ---------- computer keyboard (for grown-ups testing on a laptop) ---------- */
const KEYMAP: Record<string, number> = { a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71, k: 72, o: 73, l: 74, p: 75, ';': 76 };
const typing = (e: Event) => e.target && (e.target as Element).tagName === 'INPUT';
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || typing(e)) return;
  const m = KEYMAP[e.key.toLowerCase()];
  if (m) { markTap(e.timeStamp); startAudio(); [playKb, lessonKb, freeKb].forEach((kb) => kb.flash(m, 'down', 180)); noteIn(m, 'tap'); }
});
document.addEventListener('keyup', (e) => { if (typing(e)) return; const m = KEYMAP[e.key.toLowerCase()]; if (m) keyUp(m); });

window.__cp = { recs, players, usePlayer, say, show, openSong, openLesson, keepGoing, noteIn, jumpToBeat, P, L, progress, LEVELS, SONGS, startBeatMode, startEcho, spot: () => spot, lessonStep: (i: number) => { L.step = i; renderStep(); }, ears, games, jam, quizzes, fresh, write, parent };
window.__cpMs = ms;
window.__cpHeard = () => heardCount;
window.__cpFree = () => F.notes;
window.__cpFreeTokens = () => toTokens(F.rec.peek(), freeBeat ? FREE_BPM : guessTempo(F.rec.peek().slice(-40))).tokens;
window.__cpMidi = () => ({ names: midiNames, started: midiStarted, count: midiCount });
watchGlyphs();
lookLikePlayer();
renderHome();
startOffline();
