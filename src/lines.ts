// Everything the chicken says out loud that is built from data (song titles, note names, egg counts).
// tools/voice-lines.mjs calls these same functions to list every possible line, so each one gets a
// pre-recorded clip. A line can be a list of sentences: each is its own clip, played back to back.

import { AVATARS } from './profiles.ts';
import { EAR_MAX_EGGS } from './ear.js';
import { GAME_MAX_EGGS, TWINKLE_STAGES } from './barnyard.js';
import { QUIZ_MAX_EGGS, knownSongs } from './quiz.ts';
import { FRESH_MAX_EGGS } from './sightread.ts';
import type { Song, Level } from './types.ts';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const ACC_WORD: Record<string, string> = { '': '', '#': ' sharp', 'b': ' flat', '♯': ' sharp', '♭': ' flat' };

// "C", "F sharp", "B flat" from a note label like F♯
export const noteWords = (label: string): string => label[0] + ACC_WORD[label.slice(1)];
// The tune a chicken song comes from ("Twinkle Twinkle Little Star"), or null for songs written for the app
// ("New song (G position)" and "Old rhyme, new tune" are notes about songs written for the app, not tune names)
export const originalName = (song: Pick<Song, 'sub' | 'title'>): string | null => (song.sub && !/^(New song|Old rhyme)/.test(song.sub) && song.sub !== song.title ? song.sub : null);
export const spokenOriginal = (sub: string) => sub.replace(/\s*\(.*?\)/g, '');
// said on its own, "Pachelbel: Canon" reads better as "Canon by Pachelbel"
export const spokenTune = (sub: string) => spokenOriginal(sub).replace(/^([^:]+):\s*(.+)$/, '$2 by $1');
// real: the kid picked real song names, so skip the chicken name and just say the tune
export const letsPlay = (song: Pick<Song, 'sub' | 'title'>, label: string, real = false): string[] => {
  const orig = originalName(song);
  if (real && orig) return [`Let's play ${spokenTune(orig)}!`, startOn(label)];
  return [`Let's play ${song.title}!`, ...(orig ? [`That's ${spokenOriginal(orig)}!`] : []), startOn(label)];
};
// the 🐔/🎵 names button on the song screens
export const NAMES_REAL = 'Real song names!';
export const NAMES_CHICKEN = 'Chicken song names!';
export const startOn = (label: string) => `Start on ${noteWords(label)}.`;
export const oopsFind = (label: string) => `Oops! Find ${noteWords(label)}.`;
export const openSongsAsk = (level: number) => `Open all the songs in level ${level}?`;
export const throwAwayAsk = 'Throw this song away?';
// grown-up buttons (grownup.ts): a short tap says how to use them
export const GROWNUP_HOLD = 'Grown-ups: hold for 3 seconds.';
// after a song or recording was thrown away, the undo button brings it back
export const UNDO_BACK = 'It is back!';
// leaving a screen while recording (recordings.ts)
export const REC_KEPT = 'I kept your recording. Find it in Record a Song.';
export const REC_NONE = 'I did not hear any notes, so nothing was recorded.';
// Write a Song kept the unsaved song when the kid left
export const WRITE_DRAFT = 'Here is the song you were writing!';
export const songDone = (eggs: number) => ['', 'You did it! One egg!', 'You did it! Two eggs!', 'Perfect! Three eggs!'][eggs];
// short once there are eggs: the welcome and the how-to are for an empty coop
export const coop = (eggs: number, chicks: number): string[] => (eggs ? [
  eggs === 1 ? 'You have one egg.' : `You have ${eggs} eggs.`,
  ...(chicks ? [chicks === 1 ? 'And one baby chick.' : `And ${chicks} baby chicks.`] : []),
] : [
  'This is your chicken coop!',
  'Win eggs in lessons and songs. Finish a level to hatch a baby chick!',
]);
// Speed button: snail, turtle, bunny (src/beat.ts SPEEDS)
export const SPEED_WORDS = ['Snail speed. Nice and slow.', 'Turtle speed.', 'Bunny speed!'];
// Song screen tools (main.ts): each tap says what it did
export const HAND_WORDS = { rh: 'Right hand', lh: 'Left hand', both: 'Both hands!' } as const;
export const CLEF_WORDS = { treble: 'Treble clef.', bass: 'Bass clef.' } as const;
export const LETTER_WORDS = ['Letters off.', 'Letters on!'];
export const BACK_TO_NORMAL = 'Back to normal!';
export const FROM_THE_TOP = 'From the top!';
// how a song went, when it earned no egg
export const NO_NOTES = 'I did not hear you play. Try again with the beat!';
export const TOO_MANY_KEYS = 'Whoa, lots of keys! Play one key at a time.';
export const SONG_SCREEN_LINES = [...Object.values(HAND_WORDS), ...Object.values(CLEF_WORDS), ...LETTER_WORDS, BACK_TO_NORMAL, FROM_THE_TOP, NO_NOTES, TOO_MANY_KEYS];
// Play with the beat, and echo mode
export const BEAT_START = 'Wait for the pecks, then play with the beat!';
export const ECHO_START = 'Echo time! Listen to me, then play it back.';
export const ECHO_AGAIN = 'Listen again!';
// Play-in-time lesson steps (rhythm): the chicken plays first, then counts in for the child
export const RHYTHM_TURN = 'Your turn! Count with the pecks, then play!';
export const RHYTHM_AGAIN = 'Almost! Listen once more.';
export const RHYTHM_GOOD = 'Right on the beat!';
export const RHYTHM_OK = 'Good try! You will get it with practice.';
export const RHYTHM_HOLD = 'Hold long notes down until the next one!';
export const RHYTHM_SHH = 'Shh! That was a rest.';
// Ear game (src/eartraining.ts): the chicken plays, you find the notes. ECHO_AGAIN after a wrong key.
export const EAR_PICK = 'Ear game! Start where the finger points.';
export const EAR_START = (len: number) => (len === 1 ? 'Listen to my note. Then find it on the piano!' : 'Listen to my notes. Then find them on the piano!');
export const EAR_HINT = 'Try the glowing key!';
// Learn games (src/games.ts): Egg Rush, Echo Game, Twinkle Twist
export const GAMES_PICK = 'Pick a nest! Start where the finger points.';
export const RUSH_START = 'Egg rush! Play each note as fast as you can. Ready, go!';
export const RUSH_BEST = 'Your fastest time ever!';
export const CLUCK_START = 'Echo game! Listen to my rhythm. Then play it back on any key.';
export const JAM_START = 'Black key jam! Pick a groove, then play any black keys.';
export const JAM_STOP = 'I saved your jam in My Songs!';
export const MYSTERY_START = 'Mystery melody! Listen. Which song is it?';
export const MOOD_START = 'Happy or sad? Listen to my music, then pick a face.';
export const MOOD_RIGHT: Record<'happy' | 'sad', string> = { happy: 'Yes! That sounds happy. Musicians call it major.', sad: 'Yes! That sounds sad. Musicians call it minor.' };
export const mysteryWas = (title: string) => `Yes! It was ${title}!`;
// Mystery Melodies: the 🔊 under a song card, and a wrong pick
export const thisIs = (title: string) => `This is ${title}.`;
export const FRESH_START = 'Fresh tune! Nobody has played it before. Read the notes and play them!';
export const FRESH_HEAR = 'You played a brand new tune! Listen.';
export const SPOT_START = 'Tricky spot! Listen, then play it with the pecks. Slow first.';
export const SPOT_FASTER = 'Nice! Now a little faster.';
export const SPOT_AGAIN = 'Once more at this speed.';
export const SPOT_FIXED = 'You fixed the tricky spot!';
export const WRITE_START = 'Write a song! Pick how long each note is, then play the keys. Tap the green button to save it.';
export const WRITE_SAVED = 'I saved your song! Find it in Play Songs.';
export const WRITE_EMPTY = 'Play some keys first!';
export const WRITE_FULL = 'Your song is full! Save it, or take some notes away.';
export const LEARN_CATS = ['Lessons', 'Reading games', 'Ear games', 'Rhythm games', 'Make music'];
export const twinkleStart = (word: string) => `Twinkle twist! Play Twinkle with a new rhythm. ${word}!`;
// players (profiles.ts): a typed name has no recorded clip, so the device voice says those
export const whoPlays = 'Who is playing?';
export const pickChicken = 'Pick your chicken!';
export const hello = (name: string) => `Hi, ${name}! Let's play!`;
// microphone ("ears"), USB keyboard and first run
export const EARS_ON = "I'm listening to your piano!";
export const EARS_OFF = 'Ears off. Tap the keys on the screen.';
export const EARS_TAP = 'Tap my ears so I can hear your piano!';
export const EARS_BLOCKED = "I can't hear. Ask a grown-up to let me use the microphone.";
export const EARS_NONE = "I can't hear here. Tap the keys on the screen!";
export const EARS_QUIET = "I can't hear the piano well. Move me closer, or play louder!";
export const KB_PLUG = 'Plug the piano in with a USB cable!';
export const KB_NO = 'Ask a grown-up to allow the keyboard.';
export const KB_UNPLUGGED = 'Piano unplugged. I will listen with my ears again.';
export const WELCOME = 'Welcome to Chicken Piano! Tap the big green button to start.';
export const ADD_HOLD = 'Hold the plus to add a new chicken.';
export const removeAsk = (name: string) => `Take ${name} out of the coop? Their eggs go too.`;
// Practice days (streaks.ts): DAILY_GOAL is 2 songs or lessons a day, and "two" below says so
export const MAX_STREAK_CLIP = 100; // longer streaks use the device voice
export const inARow = (n: number) => `That's ${n} days in a row!`;
export const dayEgg = (n: number): string[] => ["You laid today's egg!", n > 1 ? inARow(n) : 'Play again tomorrow for two in a row!'];
export const ONE_MORE = "One more to lay today's egg!";
export const dayTalk = (n: number, laid: boolean, wins: number): string[] => [
  laid ? "Today's egg is laid!" : wins ? ONE_MORE : "Finish two songs or lessons to lay today's egg!",
  ...(n > 1 ? [inARow(n)] : []),
  ...(n && !laid ? ['Play today to keep it going!'] : []),
];
// a level's name, said when the map or the ◀️ ▶️ buttons open it
export const levelIntro = (n: number, title: string) => `Level ${n}. ${title}!`;
// a lesson opened more than one song
export const NEW_SONGS = 'New songs are open!';
export const LAST_LEVEL = 10;
export const lessonDone = (newSongs: string[], finishedLevel: number): string[] => [
  'You did it! You got an egg!',
  ...newSongs.map((t) => `New song: ${t}!`),
  ...(finishedLevel ? [`You finished level ${finishedLevel}! A baby chick hatched! ${finishedLevel < LAST_LEVEL ? `Next is level ${finishedLevel + 1}.` : 'You are a piano champion!'}`] : []),
];

// the first key a song asks for
const firstLabel = (s: Song) => { const n = s.notes.find((x) => !x.r); return n && !n.r ? n.label : 'C'; };

// Every templated sentence the app can say, for the clip recorder.
export function templatedLines(songs: Song[], levels: Level[]): string[] {
  const labels = LETTERS.flatMap((l) => [l, l + '♯', l + '♭']);
  const maxEggs = songs.length * 3 + levels.reduce((a, lv) => a + lv.lessons.length, 0) + EAR_MAX_EGGS + GAME_MAX_EGGS + QUIZ_MAX_EGGS + FRESH_MAX_EGGS;
  const out = [
    ...songs.flatMap((s) => letsPlay(s, firstLabel(s))),
    ...songs.flatMap((s) => letsPlay(s, firstLabel(s), true)),
    NAMES_REAL, NAMES_CHICKEN,
    ...labels.map(startOn),
    ...songs.map((s) => `New song: ${s.title}!`),
    ...songs.filter(originalName).map((s) => `New song: ${spokenTune(originalName(s)!)}!`),
    ...labels.map(oopsFind),
    ...labels.map(noteWords),
    ...levels.map((lv) => openSongsAsk(lv.n)),
    throwAwayAsk, GROWNUP_HOLD, UNDO_BACK, REC_KEPT, REC_NONE, WRITE_DRAFT,
    ...levels.flatMap((lv) => lessonDone([], lv.n).slice(1)),
    lessonDone([], 0)[0], NEW_SONGS, ...levels.map((lv) => levelIntro(lv.n, lv.title)),
    ...[1, 2, 3].map(songDone),
    ...SPEED_WORDS, ...SONG_SCREEN_LINES, BEAT_START, ECHO_START, ECHO_AGAIN,
    RHYTHM_TURN, RHYTHM_AGAIN, RHYTHM_GOOD, RHYTHM_OK, RHYTHM_HOLD, RHYTHM_SHH,
    EAR_PICK, EAR_START(1), EAR_START(2), EAR_HINT,
    GAMES_PICK, RUSH_START, RUSH_BEST, CLUCK_START, JAM_START, JAM_STOP, ...LEARN_CATS, MYSTERY_START, MOOD_START, FRESH_START, FRESH_HEAR, SPOT_START, SPOT_FASTER, SPOT_AGAIN, SPOT_FIXED, WRITE_START, WRITE_SAVED, WRITE_EMPTY, WRITE_FULL, ...Object.values(MOOD_RIGHT), ...knownSongs(songs).flatMap((s) => [thisIs(s.title), ...(originalName(s) ? [thisIs(spokenTune(originalName(s)!))] : []), mysteryWas(s.title), ...(originalName(s) ? [mysteryWas(spokenTune(originalName(s)!))] : [])]), ...TWINKLE_STAGES.map((s) => twinkleStart(s.word)),
    whoPlays,
    pickChicken,
    EARS_ON, EARS_OFF, EARS_TAP, EARS_BLOCKED, EARS_NONE, EARS_QUIET, KB_PLUG, KB_NO, KB_UNPLUGGED, WELCOME, ADD_HOLD,
    ...AVATARS.map((a) => hello(a.name)),
    ...AVATARS.map((a) => removeAsk(a.name)),
    ...dayEgg(1), ...dayTalk(1, false, 0), ...dayTalk(0, true, 0), ONE_MORE,
  ];
  for (let n = 2; n <= MAX_STREAK_CLIP; n++) out.push(inARow(n));
  for (let e = 0; e <= maxEggs; e++) out.push(...coop(e, 0));
  for (let c = 1; c <= levels.length; c++) out.push(...coop(1, c));
  return out;
}

// Short stable id for a sentence: FNV-1a hash of the normalized text. Clips are named by it.
export function lineId(text: string): string {
  const s = String(text).trim().replace(/\s+/g, ' ');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
