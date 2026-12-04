// The grown-ups' timing check, worked out from the keys played along with the chicken's pecks (main.ts calibrate()).
// Plain data, so Node tests can use it.
import type { NoteSource } from './types.ts';

export type CalResult = { ok: true; source: NoteSource; lag: number; count: number; spread: number }
  | { ok: false; why: 'cancelled' | 'few' | 'uneven'; count?: number; spread?: number };

export const CAL_N = 12;
// at least this many pecks (of the 10 that count) need a key
export const CAL_MIN = 7;
// the middle half of the gaps must fit in this many ms, and the middle 80% in CAL_WIDE; wider means the keys
// weren't played on the pecks
export const CAL_SPREAD = 60, CAL_WIDE = 120;
// keys that don't belong to any peck (more than one per peck, or between pecks) allowed before it's refused
export const CAL_EXTRA = 1;

// The usual (median) gap between peck and key, for the input used most; the first two pecks are for listening.
// One key per peck counts (the closest). Random tapping is refused: too few pecks hit, extra keys between
// pecks, or gaps that wander.
export function calibration(hits: { t: number; source: NoteSource }[], t0: number, gap: number): CalResult {
  const by: Partial<Record<NoteSource, { near: Map<number, number>; all: number }>> = {};
  hits.forEach((h) => {
    const k = Math.round((h.t - t0) / gap);
    const d = h.t - (t0 + k * gap);
    if (k < 2 || k >= CAL_N) return;
    const b = (by[h.source] = by[h.source] || { near: new Map(), all: 0 });
    b.all++;
    if (Math.abs(d) >= gap * 0.4) return;
    if (!b.near.has(k) || Math.abs(d) < Math.abs(b.near.get(k)!)) b.near.set(k, d);
  });
  const best = (Object.entries(by) as [NoteSource, { near: Map<number, number>; all: number }][]).sort((a, b) => b[1].near.size - a[1].near.size)[0];
  const count = best ? best[1].near.size : 0;
  if (!best || count < CAL_MIN) return { ok: false, why: 'few', count };
  const xs = [...best[1].near.values()].sort((a, b) => a - b);
  const q = (f: number) => xs[Math.min(xs.length - 1, Math.max(0, Math.round(f * (xs.length - 1))))];
  const spread = Math.round(q(0.75) - q(0.25)), wide = Math.round(q(0.9) - q(0.1));
  if (spread > CAL_SPREAD || wide > CAL_WIDE || best[1].all - count > CAL_EXTRA) return { ok: false, why: 'uneven', count, spread: Math.max(spread, wide) };
  return { ok: true, source: best[0], lag: Math.round(xs[Math.floor(xs.length / 2)]), count, spread };
}
