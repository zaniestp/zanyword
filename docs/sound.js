// All sounds and music are made here with code. There are no recordings.
import { settings } from './store.js';
let ctx;
const ac = () => { try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } };
function tone(f, t = 0, len = .12, type = 'triangle', vol = .16, to = f, out = null) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + len);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len);
  o.connect(g).connect(out || c.destination); o.start(at); o.stop(at + len);
}
let hiss;
function noise(t, len, vol, from, to, out, type = 'lowpass') {
  const c = ac(); if (!c) return;
  if (!hiss) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime + t;
  s.buffer = hiss; s.loop = true; f.type = type; f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + len);
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len);
  s.connect(f).connect(g).connect(out || c.destination); s.start(at); s.stop(at + len);
}
const S = {
  tap: () => tone(420, 0, .05, 'sine', .08),
  hit: () => { tone(587, 0, .1); tone(880, .08, .14); },
  pop: () => { tone(240, 0, .09, 'square', .12, 60); tone(1300, 0, .03, 'square', .05, 300); },
  tick: () => tone(980, 0, .03, 'square', .05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .2)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * .14, .22)),
  go: () => tone(784, 0, .25),
  gull: () => [0, .22, .44].forEach(t => { tone(1500, t, .16, 'sawtooth', .035, 820); tone(1540, t, .16, 'triangle', .06, 860); }),
  plip: () => { noise(0, .22, .1, 2600, 500); tone(300, .02, .1, 'sine', .05, 620); },
  leap: () => tone(160, 0, .4, 'sawtooth', .04, 420),
  bigsplash: () => { noise(0, .7, .22, 4200, 260); tone(140, 0, .25, 'sine', .16, 45); },
  snap: () => { noise(0, .07, .28, 3400, 800, null, 'bandpass'); tone(220, 0, .09, 'square', .09, 70); },
  laugh: () => [0, .15, .3, .45].forEach((t, i) => tone(1350 - i * 90, t, .1, 'sawtooth', .035, 950 - i * 60)),
  shoo: () => { tone(900, 0, .1, 'sawtooth', .05, 1500); tone(700, .1, .12, 'sawtooth', .05, 1300); }
};
export const play = n => { if (settings.sound) S[n]?.(); };
export const buzz = p => { if (settings.buzz) try { navigator.vibrate?.(p); } catch { /* not supported */ } };

/* ---------- the fall: "Aaahhh!", splash, chomp, burp. Times match the animation in style.css ---------- */
let fall = null;
export function stopFall() { if (fall) { try { fall.gain.setValueAtTime(0, ctx.currentTime); } catch { /* already gone */ } fall = null; } }
/** pitch: 1 is Zed's voice, higher is squeakier */
export function playFall(pitch = 1) {
  stopFall(); if (!settings.sound) return;
  const c = ac(); if (!c) return;
  const out = fall = c.createGain(); out.connect(c.destination);
  // the scream: a buzzy voice through the three resonances of an "aah" vowel
  const now = c.currentTime, v = c.createOscillator(), wob = c.createOscillator(), depth = c.createGain(), g = c.createGain();
  v.type = 'sawtooth'; v.frequency.setValueAtTime(380 * pitch, now); v.frequency.exponentialRampToValueAtTime(620 * pitch, now + .35); v.frequency.exponentialRampToValueAtTime(230 * pitch, now + 1.45);
  wob.frequency.value = 9; depth.gain.value = 22; wob.connect(depth).connect(v.frequency);
  g.gain.setValueAtTime(.001, now); g.gain.exponentialRampToValueAtTime(.95, now + .12); g.gain.setValueAtTime(.95, now + 1.2); g.gain.exponentialRampToValueAtTime(.001, now + 1.48);
  for (const [f, q, a] of [[850, 7, 1], [1250, 8, .7], [2800, 9, .3]]) {
    const b = c.createBiquadFilter(), m = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (1 + (pitch - 1) * .35); b.Q.value = q; m.gain.value = a; v.connect(b).connect(m).connect(g);
  }
  g.connect(out); v.start(now); wob.start(now); v.stop(now + 1.5); wob.stop(now + 1.5);
  // splash
  noise(1.47, .9, .5, 5000, 260, out); noise(1.47, .25, .3, 900, 300, out, 'bandpass'); tone(150, 1.47, .3, 'sine', .35, 45, out);
  // bubbles
  for (let i = 0; i < 7; i++) { const f = 320 + i * 53 % 260; tone(f, 1.75 + i * .13, .09, 'sine', .1, f * 2.1, out); }
  // chomp, chomp, chomp
  for (const [t, a] of [[2.36, 1], [2.63, .6], [2.88, .45]]) { noise(t, .09, .55 * a, 3200, 700, out, 'bandpass'); tone(190, t, .12, 'square', .2 * a, 60, out); noise(t + .05, .07, .3 * a, 5200, 1500, out, 'bandpass'); }
  // burp
  for (let i = 0; i < 9; i++) tone(118 - i * 3, 3.25 + i * .042, .05, 'sawtooth', .16, 78, out);
}

/* ---------- music: an original bouncy tune, and an original "something's coming" pulse ---------- */
const HZ = n => 440 * 2 ** ((n - 69) / 12);
const _ = 0;
const TUNE = [76, _, 79, _, 81, 79, 76, _, 74, _, 76, _, 72, _, _, _, 77, _, 81, _, 84, 81, 77, _, 79, _, 74, 77, 79, _, _, _];
const BASS = [48, _, 55, _, 57, _, 55, _, 53, _, 55, _, 48, _, 55, _, 53, _, 60, _, 57, _, 53, _, 55, _, 50, _, 47, _, 43, _];
const PROWL = [50, _, _, 50, _, _, 56, _, 55, _, _, _, 50, _, 50, _, 58, _, 57, _, _, _, _, _];
let song = null, timer = 0, step = 0, nextAt = 0, began = 0, isOn = () => false;

function schedule() {
  const c = ctx, state = song && settings.music ? isOn() : 'stop';
  if (!c || state === 'stop') return stopMusic();
  if (state === 'hold') { nextAt = c.currentTime + .1; return; }          // paused, or a message is open
  if (nextAt < c.currentTime) nextAt = c.currentTime + .05;
  while (nextAt < c.currentTime + .3) {
    const t = nextAt - c.currentTime;
    if (song === 'bounce') {
      const i = step % TUNE.length, len = 60 / 132 / 2;
      if (TUNE[i]) { tone(HZ(TUNE[i]), t, .2, 'triangle', .075); tone(HZ(TUNE[i] + 12), t, .07, 'sine', .025); }
      if (BASS[i]) tone(HZ(BASS[i]), t, .17, 'square', .035);
      noise(t, i % 2 ? .05 : .025, i % 4 === 2 ? .05 : .022, 7000, 5000, null, 'highpass');
      nextAt += len;
    } else {
      const i = step % PROWL.length, fast = song === 'danger2';
      const speed = Math.min(fast ? 210 : 140, (fast ? 135 : 84) + (c.currentTime - began) * 3.2);
      if (PROWL[i]) {
        const f = HZ(PROWL[i]); tone(f, t, .24, 'sawtooth', .06); tone(f / 2, t, .28, 'square', .05); tone(f * 2, t, .1, 'triangle', .03);
      }
      if (i % 12 === 0) tone(95, t, .16, 'sine', .22, 45);
      nextAt += 60 / speed / 2;
    }
    step++;
  }
}
/** which: 'bounce' | 'danger1' | 'danger2' | null. state() answers 'on', 'hold' or 'stop'. */
export function music(which, state = () => 'stop') {
  isOn = state;
  if (which === song) return;
  stopMusic();
  if (!which || !settings.music) return;
  const c = ac(); if (!c) return;
  song = which; step = 0; began = c.currentTime; nextAt = c.currentTime + .35;
  timer = setInterval(schedule, 90);
}
export function stopMusic() { clearInterval(timer); song = null; }
export const nowPlaying = () => song;
