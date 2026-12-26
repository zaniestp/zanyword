// The demo screen: Mossy tries to catch a seagull, and never does. Shown when nobody has touched the game for a while.
import { h, screen, root } from './ui.js';
import { GULL, waves, SWIMMER } from './art.js';
import { play } from './sound.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, html = '') => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.innerHTML = html; return e; };
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const QUIET_AFTER = 120;                                     // seconds of sound, then silent

/** start(): what a tap does. back(): the phone's Back button. */
export function demo(start, back = start) {
  const svg = el('svg', { 'aria-hidden': 'true' });
  const go = () => { cancelAnimationFrame(frame); start(); };
  const view = h('button.demo.scene', { type: 'button', 'aria-label': 'Tap to start', onclick: go }, svg,
    h('span.logo', {}, 'zany', h('span', {}, 'Word')), h('span.tapstart', {}, 'Tap to start'));
  let frame = 0;
  screen(view, () => { cancelAnimationFrame(frame); back(); });
  view.focus({ preventScroll: true });

  // Drawn in units where the screen is 360 to 520 wide, so everything keeps a sensible size on tablets.
  const box = view.getBoundingClientRect(), W = clamp(box.width || 390, 340, 520), H = W * (box.height || 700) / (box.width || 390), SEA = H * .77;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const far = el('g', {}, `<circle class="sun" cx="${W * .82}" cy="${H * .3}" r="20"/>
    <path class="cloud c1" d="M26 ${H * .28}c-9 0-12-14-1-16 1-12 18-14 23-4 9-5 19 2 16 10 9 2 7 11-1 11z"/><path class="cloud c2" d="M262 ${H * .38}c-7 0-10-11-1-13 2-10 15-11 19-3 8-4 16 2 13 8 8 2 6 9-1 9z"/>`);
  const croc = el('g', { class: 'croc-swim' }, SWIMMER), gull = el('g', {}, `<g class="gullbody" transform="translate(-34 -30)">${GULL.replace(/<\/?svg[^>]*>/g, '')}</g>`);
  const sea = el('g', { class: 'water', transform: `translate(0 ${SEA - 226})` }, waves(H)), bits = el('g'), words = el('g');
  svg.append(far, croc, gull, sea, bits, words);
  const up = croc.querySelector('.up'), low = croc.querySelector('.low');

  const M = { x: W * .7, y: SEA, dir: -1, rot: 0, jaw: 0, want: 0, vx: 0, vy: 0, mode: 'cruise', t: rnd(2, 3.5), plop: 1 };
  const G = { x: -40, y: H * .32, dir: 1, mode: 'patrol', t: 0, base: H * .32, tx: 0, ty: 0, vx: 0, vy: 0, rot: 0 };
  let miss = 'late', drops = [], clock = 0, last = 0;
  const S = .9;                                             // Mossy's size
  const say = n => { if (clock < QUIET_AFTER) play(n); };
  const shout = (x, y, t, small) => { const e = el('text', { class: 'shout pop' + (small ? ' small' : ''), x: clamp(x, 56, W - 56), y: Math.max(H * .26, y) }); e.textContent = t; words.append(e); setTimeout(() => e.remove(), 900); };
  const splash = (x, n, power) => { for (let i = 0; i < n && drops.length < 90; i++) {
    const e = el('circle', { r: rnd(1.6, 2 + power / 90), class: 'drop' }); bits.append(e);
    drops.push({ e, x: x + rnd(-14, 14), y: SEA, vx: rnd(-.5, .5) * power, vy: -rnd(.45, 1) * power }); } };
  const feather = () => { const e = el('path', { class: 'feather', d: 'M-9 2Q0-7 10-2 2 5-9 2zM-13 4l10-4' }); bits.append(e); drops.push({ e, x: G.x, y: G.y, vx: 0, vy: 0, light: rnd(0, 6), feather: true }); };

  function moveMossy(dt) {
    M.t -= dt; M.plop -= dt;
    if (M.mode === 'cruise') {
      M.want = 0; M.x += M.dir * 46 * dt; M.y += (SEA - 1 + Math.sin(clock * 2.2) * 2.5 - M.y) * Math.min(1, dt * 4); M.rot += (Math.sin(clock * 2.2) * 2 - M.rot) * Math.min(1, dt * 4);
      if (M.x < 46) M.dir = 1; if (M.x > W - 46) M.dir = -1;
      if (M.plop < 0) {                                      // a random tail slap or a playful dive
        M.plop = rnd(1.2, 3.4); const tail = clamp(M.x - M.dir * 95, 12, W - 12); splash(tail, 12, 150); say('plip');
        if (Math.random() < .3) { M.mode = 'dip'; M.t = 1.1; }
      }
    } else if (M.mode === 'dip') {
      M.y += ((M.t > .5 ? SEA + 62 : SEA - 1) - M.y) * Math.min(1, dt * 5); M.x = clamp(M.x + M.dir * 70 * dt, 46, W - 46);
      if (M.t < 0) { M.mode = 'cruise'; splash(M.x, 16, 190); say('plip'); }
    } else if (M.mode === 'stalk') {                         // sink, and slide underneath the gull
      M.y += (SEA + 78 - M.y) * Math.min(1, dt * 3.2); if (M.y > SEA + 55) M.dir = M.turn;   // turns round out of sight, so his whole leap stays on screen
      const gap = G.tx - M.dir * 58 - M.x; M.x += clamp(gap, -150 * dt, 150 * dt); M.rot *= .9;
      if (M.t < 0) {
        const rise = M.y - (G.ty + 66);                      // the top of the leap is just below the gull
        M.mode = 'leap'; M.vy = -Math.sqrt(2 * 620 * rise); M.vx = M.dir * 10; M.want = 1; M.out = false; M.snapped = false; say('leap');
      }
    } else if (M.mode === 'leap') {
      M.vy += 620 * dt; M.x = clamp(M.x + M.vx * dt, 40, W - 40); M.y += M.vy * dt;
      const lift = clamp(-M.vy / 330, -1, 1); M.rot += ((-lift * 62) - M.rot) * Math.min(1, dt * 9);        // nose up, then nose down
      if (!M.out && M.y < SEA) { M.out = true; splash(M.x, 26, 260); say('bigsplash'); }
      if (G.mode === 'tease' && M.vy > -230) dodge();
      if (!M.snapped && M.vy > -55) { M.snapped = true; M.want = 0; say('snap'); shout(M.x + M.dir * 30, M.y - 34, 'SNAP!'); if (miss === 'feather') feather(); }
      if (M.out && M.vy > 0 && M.y > SEA + 4) { M.mode = 'flop'; M.t = 1.3; splash(M.x, 40, 340); splash(M.x - 30, 10, 200); splash(M.x + 30, 10, 200); say('bigsplash'); }
    } else if (M.mode === 'flop') {
      M.y += ((M.t > .75 ? SEA + 60 : SEA - 1) - M.y) * Math.min(1, dt * 5); M.rot *= .88;
      if (M.t < 0) { M.mode = 'cruise'; M.plop = rnd(.8, 2); }
    }
    M.jaw += (M.want - M.jaw) * Math.min(1, dt * (M.want ? 7 : 26));
    // the drawing faces left, and its middle is about 120 units behind the nose
    croc.setAttribute('transform', `translate(${M.x} ${M.y}) scale(${-M.dir * S} ${S}) rotate(${-M.rot}) translate(-96 0)`);
    up.setAttribute('transform', `rotate(${34 * M.jaw} 64 6)`); low.setAttribute('transform', `rotate(${-24 * M.jaw} 64 6)`);
  }
  function dodge() {
    G.mode = 'dodge'; G.t = 1.5; G.vy = miss === 'late' ? -330 : miss === 'early' ? -170 : -290; G.vx = -M.dir * (miss === 'early' ? 190 : 120); say('shoo');
    setTimeout(() => { if (view.isConnected && G.mode !== 'tease') { say('laugh'); shout(G.x, G.y - 26, pick(['HA HA!', 'MISSED!', 'TOO SLOW!', 'NOPE!']), true); } }, 620);
  }
  function moveGull(dt) {
    G.t += G.mode === 'dodge' ? -dt : dt;
    if (G.mode === 'patrol') {
      G.x += G.dir * 92 * dt; G.y += (G.base + Math.sin(clock * 1.7) * 13 - G.y) * Math.min(1, dt * 3); G.rot *= .9;
      if (G.x > W + 46 || G.x < -46) { G.dir = -Math.sign(G.x - W / 2); G.base = rnd(H * .3, H * .42); }
      if (G.t > 3.2 && M.mode === 'cruise' && G.x > W * .2 && G.x < W * .8) {
        G.mode = 'swoop'; G.t = 0; G.tx = clamp(G.x + G.dir * rnd(40, 90), 70, W - 70); G.ty = SEA - rnd(135, 185); miss = pick(['late', 'late', 'early', 'feather']); say('gull');
      }
    } else if (G.mode === 'swoop') {
      G.x += (G.tx - G.x) * Math.min(1, dt * 3); G.y += (G.ty - G.y) * Math.min(1, dt * 3); G.rot = 16 * G.dir * clamp((G.ty - G.y) / 50, 0, 1);
      if (Math.abs(G.ty - G.y) < 5) { G.mode = 'tease'; G.t = 0; M.mode = 'stalk'; M.t = rnd(1.7, 2.6); M.turn = G.tx > W / 2 ? 1 : -1; }
    } else if (G.mode === 'tease') {                          // hover and wiggle just out of reach
      G.x = G.tx + Math.sin(clock * 5) * 13; G.y = G.ty + Math.sin(clock * 9) * 5; G.rot = Math.sin(clock * 9) * 9; if (Math.random() < dt * 1.2) G.dir *= -1;
    } else {
      G.vy += 150 * dt; G.x += G.vx * dt; G.y = Math.max(H * .27, G.y + G.vy * dt); G.dir = Math.sign(G.vx); G.rot += (miss === 'late' ? 420 : 0) * dt * G.dir;                       // a cheeky loop
      if (G.t < 0) { G.mode = 'patrol'; G.t = 0; G.rot = 0; G.base = rnd(H * .3, H * .4); }
    }
    gull.setAttribute('transform', `translate(${G.x} ${G.y}) rotate(${G.rot}) scale(${-G.dir * .82} .82)`);
  }
  function tick(now) {
    if (!root.contains(view)) return;
    const dt = Math.min(.04, (now - (last || now)) / 1000); last = now; clock += dt;
    moveGull(dt); moveMossy(dt);
    drops = drops.filter(d => {
      if (d.feather) { d.light += dt * 3; d.x += Math.sin(d.light) * 30 * dt; d.y += 26 * dt; } else { d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
      d.e.setAttribute('transform', `translate(${d.x.toFixed(1)} ${d.y.toFixed(1)}) rotate(${d.feather ? Math.sin(d.light) * 30 : 0})`);
      if (d.y > SEA + 8) { d.e.remove(); return false; } return true;
    });
    view.dataset.act = `${G.mode} ${M.mode}`;
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
