// Grown-up buttons: they only work when held down, so a kid's tap (or a flat-hand slap) can't reach them, and
// then a quick sum a young kid can't do by chance (6 answers to pick from). A short tap says and shows how to
// use them, so a parent isn't left guessing.
// Used by 📊 in the coop, the grown-ups' button on the home screen, and 🔑 on the lesson map.
import { say } from './audio.js';
import { GROWNUP_HOLD } from './lines.js';

export const HOLD_MS = 3000;

// onHeld runs once the button has been held for HOLD_MS. toast shows the "hold me" tip on a short tap.
export function holdGate(b: HTMLElement, onHeld: () => void, toast: (text: string, ms?: number) => void, ms = HOLD_MS) {
  let t: ReturnType<typeof setTimeout> | null = null, down = 0;
  b.style.setProperty('--hold', `${ms}ms`);
  const cancel = (e?: Event) => {
    if (!t) return;
    clearTimeout(t); t = null;
    b.classList.remove('holding');
    // let go early (not slid off): that was a tap, so explain the hold
    if (e && e.type === 'pointerup' && performance.now() - down < ms) { toast(`✋ ${GROWNUP_HOLD}`, 3500); say(GROWNUP_HOLD); }
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    down = performance.now();
    b.classList.add('holding');
    clearTimeout(t!);
    t = setTimeout(() => { t = null; b.classList.remove('holding'); grownupSum(onHeld); }, ms);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, cancel));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

// The second step: "For grown-ups: 27 + 15 = ?" with six answers. A wrong answer (or ✖) just closes it.
export function grownupSum(onPass: () => void, rnd = Math.random) {
  document.querySelector('.gsum')?.remove();
  const a = 13 + Math.floor(rnd() * 27), b = 12 + Math.floor(rnd() * 18), sum = a + b;
  const answers = new Set([sum]);
  while (answers.size < 6) answers.add(sum + Math.floor(rnd() * 21) - 10);
  const list = [...answers].sort(() => rnd() - 0.5);
  const ov = document.createElement('div');
  ov.className = 'gsum';
  ov.innerHTML = `<div class="box"><p>For grown-ups: what is <b>${a} + ${b}</b>?</p>
    <div class="nums">${list.map((n) => `<button class="btn" data-sum="${n}">${n}</button>`).join('')}</div>
    <button class="btn red" data-sum="x" aria-label="Close">✖</button></div>`;
  document.body.appendChild(ov);
  ov.addEventListener('click', (e) => {
    const t = (e.target as Element).closest<HTMLElement>('[data-sum]');
    if (!t && e.target !== ov) return;
    ov.remove();
    if (t && Number(t.dataset.sum) === sum) onPass();
  });
}
