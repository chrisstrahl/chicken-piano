// The grown-ups' timing check (src/calibrate.ts): the usual gap between peck and key is saved, but too few keys
// or keys all over the place are refused instead of saved (a kid tapping at random must not change the timing).
import { calibration, CAL_N, CAL_MIN } from '../src/calibrate.ts';

let fails = 0;
const check = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };
const gap = 750, t0 = 1000;
const at = (k, d, source = 'tap') => ({ t: t0 + k * gap + d, source });
const pecks = (f) => Array.from({ length: CAL_N - 2 }, (_, i) => f(i + 2));

{
  const r = calibration(pecks((k) => at(k, 80 + (k % 3) * 5)), t0, gap);
  check(r.ok && r.source === 'tap' && r.lag >= 80 && r.lag <= 90, `steady keys 80-90 ms late are saved (${JSON.stringify(r)})`);
}
{
  const r = calibration([...pecks((k) => at(k, 40, 'mic')), at(3, 200), at(5, -100)], t0, gap);
  check(r.ok && r.source === 'mic' && r.lag === 40, 'the input used most wins');
}
{
  const r = calibration([at(2, 10), at(3, 10), at(4, 10)], t0, gap);
  check(!r.ok && r.why === 'few' && r.count === 3, 'three keys are too few');
}
{
  // random taps: -250..+250 ms around each peck, several per peck, like a kid slapping the screen
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const hits = [];
  for (let k = 2; k < CAL_N; k++) for (let j = 0; j < 3; j++) hits.push(at(k, Math.round(rnd() * 560 - 280)));
  const r = calibration(hits, t0, gap);
  check(!r.ok, `random tapping is refused (${JSON.stringify(r)})`);
}
{
  const hits = pecks((k) => at(k, k % 2 ? -200 : 200));
  const r = calibration(hits, t0, gap);
  check(!r.ok && r.why === 'uneven', `keys far before and after the pecks are refused as uneven (${r.spread} ms)`);
}
{
  const hits = pecks((k) => at(k, 30));
  hits.push(at(4, 280)); // a double tap on one peck: the closer one counts
  const r = calibration(hits, t0, gap);
  check(r.ok && r.lag === 30 && r.count === CAL_N - 2, 'one key per peck counts (the closest)');
}
check(CAL_MIN >= 6, 'at least 6 pecks need a key');
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
