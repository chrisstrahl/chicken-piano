// The app-wide choice between chicken song names and words ("Scrambled Eggs") and the traditional ones
// ("Hot Cross Buns"). A grown-up sets it on the grown-ups' page (saved under KEYS.names); main.ts keeps this
// flag in step. Kept in a tiny module of its own so the staff drawing can ask it without pulling in lines.ts.
import type { Note } from './types.ts';

let real = false;
export const setRealNames = (on: boolean) => { real = on; };
export const realNames = () => real;
// the word printed under a note: the traditional word when there is one (music.ts fills n.trad), else the chicken one
export const wordOf = (n: Note): string => (real && n.trad !== undefined ? n.trad : n.lyric);
