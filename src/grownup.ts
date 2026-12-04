// Grown-up buttons: they only work when held down, so a kid's tap (or a flat-hand slap) can't reach them.
// A short tap says and shows how to use them, so a parent isn't left guessing.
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
    t = setTimeout(() => { t = null; b.classList.remove('holding'); onHeld(); }, ms);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, cancel));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
