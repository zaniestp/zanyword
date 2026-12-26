import { settings } from './store.js';
let ctx;
const ac = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } };
function tone(f, t = 0, len = .12, type = 'triangle', vol = .16, to = f) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + len);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len);
  o.connect(g).connect(c.destination); o.start(at); o.stop(at + len);
}
const S = {
  tap: () => tone(420, 0, .05, 'sine', .08),
  hit: () => { tone(587, 0, .1); tone(880, .08, .14); },
  pop: () => { tone(240, 0, .09, 'square', .12, 60); tone(1300, 0, .03, 'square', .05, 300); },
  tick: () => tone(980, 0, .03, 'square', .05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .2)),
  lose: () => { tone(500, 0, .5, 'sine', .16, 90); tone(120, .5, .25, 'sine', .22, 50); },
  go: () => tone(784, 0, .25)
};
export const play = n => { if (settings.sound) S[n]?.(); };
export const buzz = p => { if (settings.buzz) try { navigator.vibrate?.(p); } catch { /* not supported */ } };
