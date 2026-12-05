// "Unchicken" the songs: a grown-up picks, for the whole app, chicken names and words (Scrambled Eggs) or the
// traditional tune names and words (Hot Cross Buns). The flag lives in wordmode.ts; main.ts keeps it in step.
// Songs written for the app have no real name, so they keep their chicken name either way.
import { originalName, spokenTune } from './lines.ts';
import { realNames } from './wordmode.ts';
import type { Song } from './types.ts';
export { setRealNames, realNames } from './wordmode.ts';

type Named = Pick<Song, 'sub' | 'title'>;
// the big name on a card or title bar
export const songName = (s: Named): string => (realNames() && originalName(s)) || s.title;
// the small name under it: the other one, if the song has both
export const otherName = (s: Named): string | null => (realNames() ? (originalName(s) ? s.title : null) : originalName(s));
// the name the chicken says out loud ("Morning Mood", not "Morning Mood (Grieg)"; "Canon by Pachelbel")
export const spokenName = (s: Named): string => { const o = realNames() && originalName(s); return o ? spokenTune(o) : s.title; };
