// Ear quizzes on screen (Learn → Ears): Mystery Melodies and Happy or Sad. The chicken plays, you tap a big
// picture. Each nest is five puzzles and gives up to three eggs, like a song. Data and puzzles: src/quiz.ts.
import { SONGS } from './music.js';
import { playSequence, playNote, say, stopTalking, cluck } from './audio.js';
import { nextNest } from './games.js';
import { MYSTERY_STAGES, MOOD_STAGES, QUIZ_ROUNDS, quizEggs, mysteryPuzzle, moodPuzzle, melodyOf, opening, knownSongs } from './quiz.js';
import type { Mood } from './quiz.ts';
import { MYSTERY_START, MOOD_START, MOOD_RIGHT, mysteryWas, thisIs, ECHO_AGAIN, songDone, GAMES_PICK } from './lines.js';
import { songName, spokenName } from './names.js';
import { esc } from './dom.js';
import type { Song } from './types';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector<T>(s)!;
const FIRST_NOTES = 6; // Mystery Melodies plays this many notes; each "hear it again" adds a few more
const MORE_NOTES = 4;
const MOOD_TEMPO = 100;

type Party = (eggs: number, o: { again: () => void; next: () => void; words: string | string[] }) => void;
export interface QuizApp {
  show: (screen: string) => void;
  bubble: (el: HTMLElement, html: string) => void;
  act: (chicken: Element | null, cls: string, ms?: number) => void;
  party: Party;
  progress: () => { games?: Record<string, number>; songs?: Record<string, number> };
  songOpen: (s: Song) => boolean; // locked songs never fill in the answers
  save: () => void;
}

export function setupQuizzes(app: QuizApp) {
  const chicken = () => document.querySelector('#quizChicken');
  const eggsOf = (id: string) => (app.progress().games || {})[id] || 0;
  const eggRow = (n: number) => [0, 1, 2].map((i) => `<span class="${i < n ? '' : 'no'}">🥚</span>`).join('');
  let kind: 'mystery' | 'mood' = 'mystery';
  const stages = () => (kind === 'mystery' ? MYSTERY_STAGES : MOOD_STAGES);
  const Q = {
    si: 0, round: 0, misses: 0, missHere: 0, ready: false, done: false, tok: 0, heard: 0,
    song: null as Song | null, cards: [] as Song[], mood: null as Mood | null, steps: [] as [number[], number][],
    stop: null as null | (() => void),
  };

  /* ---------- the nests ---------- */
  document.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-quiz]');
    if (b) { kind = b.dataset.quiz as typeof kind; app.show('quizzes'); }
  });
  function renderPicker() {
    $('#quizzesTitle').textContent = kind === 'mystery' ? '🎁 Mystery Melodies' : '😊 😢 Happy or Sad';
    const nx = nextNest(stages().map((s) => s.id), eggsOf);
    $('#quizCards').innerHTML = stages().map((s, i) => `<button class="card reccard gamecard${eggsOf(s.id) ? '' : ' fresh'}${i === nx ? ' next' : ''}" data-qi="${i}">
      <span class="num">${i + 1}</span><span class="num">${i + 1}</span><div class="badge">${i === nx ? '👉' : ''}</div><div class="em">${s.emoji}</div><div class="t">${kind === 'mystery' ? '🎵'.repeat((s as typeof MYSTERY_STAGES[number]).choices) : ({ both: '🎹 🎶', chord: '🎶', tune: '🎵 🎶' })[(s as typeof MOOD_STAGES[number]).form]}</div>
      <div class="eggs">${eggRow(eggsOf(s.id))}</div></button>`).join('');
    say(GAMES_PICK);
  }
  $('#quizCards').addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-qi]');
    if (b) open(+b.dataset.qi!);
  });
  function open(i: number) { Q.si = i; app.show('quiz'); }

  /* ---------- one nest ---------- */
  function renderGame() {
    const s = stages()[Q.si];
    Object.assign(Q, { round: 0, misses: 0, done: false, song: null, mood: null });
    $('#quizTitle').textContent = `${kind === 'mystery' ? '🎁' : '😊 😢'} ${s.emoji}`;
    paintDots();
    newPuzzle(true);
  }
  function paintDots() {
    $('#quizDots').innerHTML = Array.from({ length: QUIZ_ROUNDS }, (_, i) => `<i class="${i < Q.round ? 'done' : i === Q.round ? 'on' : ''}"></i>`).join('');
  }
  function paintChoices() {
    const box = $('#quizChoices');
    box.className = `choices quizchoices ${kind}`;
    box.innerHTML = kind === 'mystery'
      ? Q.cards.map((c) => `<div class="pickwrap"><button class="choice wide songpick" data-ans="${c.id}"><span class="em">${esc(c.emoji)}</span><small>${esc(songName(c))}</small></button><button class="btn round blue sayname" data-say="${c.id}" aria-label="Say its name">🔊</button></div>`).join('')
      : `<button class="choice wide" data-ans="happy">😊<small>Happy</small></button><button class="choice wide" data-ans="sad">😢<small>Sad</small></button>`;
  }
  function newPuzzle(first = false) {
    Q.missHere = 0;
    Q.heard = 0;
    if (kind === 'mystery') {
      const played = new Set(Object.keys(app.progress().songs || {}).filter((id) => (app.progress().songs || {})[id] > 0));
      // open songs only (a new kid has two to pick from, so two cards); every song if fewer than two are open
      const open = SONGS.filter(app.songOpen);
      const list = new Set(knownSongs(open).map((s) => s.emoji)).size >= 2 ? open : SONGS;
      const p = mysteryPuzzle(MYSTERY_STAGES[Q.si], list, Q.song && Q.song.id, Math.random, played);
      Q.song = p.answer; Q.cards = p.cards;
    } else {
      const p = moodPuzzle(MOOD_STAGES[Q.si], Q.mood);
      Q.mood = p.mood; Q.steps = p.steps;
    }
    paintChoices();
    app.bubble($('#quizBubble'), '👂');
    if (first) { const t = ++Q.tok; say(kind === 'mystery' ? MYSTERY_START : MOOD_START, () => t === Q.tok && listen()); }
    else listen();
  }
  // the chicken plays; answers count once it starts (no need to wait for the end of a tune you know)
  function listen() {
    stopListen();
    stopTalking();
    const t = ++Q.tok;
    Q.ready = true;
    chicken()?.classList.add('dance');
    app.bubble($('#quizBubble'), '👂 🎶');
    const end = () => { if (t !== Q.tok) return; Q.stop = null; chicken()?.classList.remove('dance'); app.bubble($('#quizBubble'), '❓'); };
    if (kind === 'mystery') {
      const s = Q.song!;
      const notes = opening(melodyOf(s), FIRST_NOTES + MORE_NOTES * Q.heard);
      Q.heard++;
      Q.stop = playSequence(notes, s.tempo, (i) => { const n = notes[i]; app.act(chicken(), 'peck', 250); }, end);
    } else {
      const notes = Q.steps.map(([ms, beats]) => ({ d: beats === 3 ? 'hd' : 'q', keys: ms.map((m) => ({ m })) }));
      Q.stop = playSequence(notes, MOOD_TEMPO, () => { app.act(chicken(), 'peck', 250); }, end);
    }
  }
  function stopListen() {
    if (Q.stop) { Q.stop(); Q.stop = null; }
    chicken()?.classList.remove('dance');
  }
  $('#quizChoices').addEventListener('click', (e) => {
    // 🔊 under a song card: the chicken says its name (no guess used up)
    const sn = (e.target as Element).closest<HTMLElement>('[data-say]');
    if (sn) { const c = Q.cards.find((x) => x.id === sn.dataset.say); if (c) say(thisIs(spokenName(c))); return; }
    const b = (e.target as Element).closest<HTMLElement>('[data-ans]');
    if (!b || !Q.ready || Q.done) return;
    const right = kind === 'mystery' ? Q.song!.id : Q.mood!;
    if (b.dataset.ans === right) return solved(b);
    Q.misses++; Q.missHere++;
    b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong');
    app.act(chicken(), 'oops');
    const t = ++Q.tok;
    Q.ready = false;
    stopListen();
    // a second wrong pick: the right one lights up
    if (Q.missHere >= 2) $('#quizChoices').querySelector(`[data-ans="${right}"]`)?.classList.add('hint');
    // a wrong song card says which song it was, then the tune plays again
    const wrong = kind === 'mystery' ? Q.cards.find((c) => c.id === b.dataset.ans) : null;
    say(wrong ? [thisIs(spokenName(wrong)), ECHO_AGAIN] : ECHO_AGAIN, () => t === Q.tok && listen());
  });
  function solved(b: HTMLElement) {
    Q.ready = false;
    stopListen();
    b.classList.add('right');
    Q.round++;
    paintDots();
    cluck(2);
    app.act(chicken(), 'happy', 900);
    app.bubble($('#quizBubble'), '🎉');
    const t = ++Q.tok;
    const next = () => { if (t !== Q.tok) return; if (Q.round >= QUIZ_ROUNDS) finish(); else newPuzzle(); };
    say(kind === 'mystery' ? mysteryWas(spokenName(Q.song!)) : MOOD_RIGHT[Q.mood!], () => setTimeout(next, 500));
  }
  function finish() {
    Q.done = true;
    const s = stages()[Q.si];
    const eggs = quizEggs(Q.misses);
    const p = app.progress();
    p.games = { ...(p.games || {}), [s.id]: Math.max(eggsOf(s.id), eggs) };
    app.save();
    const i = Q.si, n = stages().length;
    app.party(eggs, {
      again: () => open(i),
      next: () => (i + 1 < n ? open(i + 1) : app.show('quizzes')),
      words: songDone(eggs),
    });
  }
  $('#quizHear').addEventListener('click', () => { if (!Q.done && Q.ready) listen(); });

  return {
    screens: { quizzes: renderPicker, quiz: renderGame },
    leave() { Q.tok++; Q.ready = false; stopListen(); },
    Q, // for tests
    get kind() { return kind; },
  };
}
