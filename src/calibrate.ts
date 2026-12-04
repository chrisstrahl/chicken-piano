// The grown-ups' timing check, worked out from the keys played along with the chicken's pecks (main.ts calibrate()).
// Plain data, so Node tests can use it.
import type { NoteSource } from './types.ts';

export type CalResult = { ok: true; source: NoteSource; lag: number; count: number; spread: number }
  | { ok: false; why: 'cancelled' | 'few' | 'uneven'; count?: number; spread?: number };

export const CAL_N = 12;
// at least this many pecks (of the 10 that count) need a key
export const CAL_MIN = 6;
// the middle half of the gaps must fit in this many ms; wider means the keys weren't played on the pecks
export const CAL_SPREAD = 90;

// The usual (median) gap between peck and key, for the input used most; the first two pecks are for listening.
// One key per peck counts (the closest); keys far from any peck are ignored.
export function calibration(hits: { t: number; source: NoteSource }[], t0: number, gap: number): CalResult {
  const by: Partial<Record<NoteSource, Map<number, number>>> = {};
  hits.forEach((h) => {
    const k = Math.round((h.t - t0) / gap);
    const d = h.t - (t0 + k * gap);
    if (k < 2 || k >= CAL_N || Math.abs(d) >= gap * 0.4) return;
    const m = (by[h.source] = by[h.source] || new Map());
    if (!m.has(k) || Math.abs(d) < Math.abs(m.get(k)!)) m.set(k, d);
  });
  const best = (Object.entries(by) as [NoteSource, Map<number, number>][]).sort((a, b) => b[1].size - a[1].size)[0];
  const count = best ? best[1].size : 0;
  if (!best || count < CAL_MIN) return { ok: false, why: 'few', count };
  const xs = [...best[1].values()].sort((a, b) => a - b);
  const q = (f: number) => xs[Math.min(xs.length - 1, Math.max(0, Math.round(f * (xs.length - 1))))];
  const spread = Math.round(q(0.75) - q(0.25));
  if (spread > CAL_SPREAD) return { ok: false, why: 'uneven', count, spread };
  return { ok: true, source: best[0], lag: Math.round(xs[Math.floor(xs.length / 2)]), count, spread };
}
