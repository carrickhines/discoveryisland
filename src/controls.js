// Touch first: left thumb walks, right thumb looks, one big jump button.
// Keyboard and mouse work too, for testing on a computer.
import { hypot, min, clamp } from './util.js';

export function makeControls(view, stickEl, knobEl, jumpEl) {
  const input = { x: 0, y: 0, lookX: 0, lookY: 0, jump: false, looking: false }, keys = new Set(), REACH = 56;
  let stick = null, look = null;
  const setStick = (dx, dy) => { const d = hypot(dx, dy), k = min(1, d / REACH), s = d ? k / d : 0; input.x = Math.abs(dx * s) < 0.08 ? 0 : dx * s; input.y = Math.abs(dy * s) < 0.08 ? 0 : -dy * s; knobEl.style.transform = `translate(${dx * s * REACH}px,${dy * s * REACH}px)`; };
  const drop = () => { stick = null; input.x = input.y = 0; stickEl.classList.remove('on'); stickEl.style.left = stickEl.style.top = ''; knobEl.style.transform = ''; };
  view.addEventListener('pointerdown', (e) => {
    e.preventDefault(); try { view.setPointerCapture(e.pointerId); } catch { /* the finger already lifted */ }
    if (e.pointerType !== 'mouse' && !stick && e.clientX < innerWidth * 0.48) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; stickEl.style.left = `${e.clientX}px`; stickEl.style.top = `${e.clientY}px`; stickEl.classList.add('on'); setStick(0, 0); }
    else if (!look) { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; input.looking = true; }
  });
  view.addEventListener('pointermove', (e) => {
    if (stick?.id === e.pointerId) setStick(e.clientX - stick.x, e.clientY - stick.y);
    else if (look?.id === e.pointerId) { input.lookX += e.clientX - look.x; input.lookY += e.clientY - look.y; look.x = e.clientX; look.y = e.clientY; }
  });
  const up = (e) => { if (stick?.id === e.pointerId) drop(); if (look?.id === e.pointerId) { look = null; input.looking = false; } };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, up);
  jumpEl.addEventListener('pointerdown', (e) => { e.preventDefault(); input.jump = true; });
  addEventListener('keydown', (e) => { if (e.target.closest?.('button, input')) return; keys.add(e.code); if (e.code === 'Space') { input.jump = true; e.preventDefault(); } if (e.code.startsWith('Arrow')) e.preventDefault(); });
  addEventListener('keyup', (e) => keys.delete(e.code));
  const reset = () => { keys.clear(); drop(); look = null; input.looking = false; };
  addEventListener('blur', reset); document.addEventListener('visibilitychange', reset);
  // Stop iPad gestures that would zoom, scroll or select in the middle of a game.
  for (const n of ['gesturestart', 'contextmenu', 'selectstart', 'dblclick']) document.addEventListener(n, (e) => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('#panel') || e.touches.length > 1) e.preventDefault(); }, { passive: false });   // long panels may scroll
  const held = (...c) => c.some((k) => keys.has(k));
  return { input, read() {
    let x = input.x, y = input.y; if (held('KeyA', 'ArrowLeft')) x -= 1; if (held('KeyD', 'ArrowRight')) x += 1; if (held('KeyW', 'ArrowUp')) y += 1; if (held('KeyS', 'ArrowDown')) y -= 1;
    const d = hypot(x, y); if (d > 1) { x /= d; y /= d; }
    const out = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), lookX: input.lookX, lookY: input.lookY, jump: input.jump, looking: input.looking };
    input.lookX = input.lookY = 0; input.jump = false; return out;
  } };
}
