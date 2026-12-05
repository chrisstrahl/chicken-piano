// The tune a chicken song comes from ("Twinkle Twinkle Little Star"), or null for songs written for the app
// ("New song (G position)" and "Old rhyme, new tune" are notes about songs written for the app, not tune names).
// Its own module so music.ts can use it while it builds the song list (lines.ts re-exports it).
import type { Song } from './types.ts';
export const originalName = (song: Pick<Song, 'sub' | 'title'>): string | null => (song.sub && !/^(New song|Old rhyme)/.test(song.sub) && song.sub !== song.title ? song.sub : null);
