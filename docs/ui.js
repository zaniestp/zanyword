// Small building blocks: elements, sheets, the 20-second fuse and the game screen.
import { setScene, icon, GULL } from './art.js';
import { CAST, byId } from './cast.js';
import { TURN_MS, cleanId, isRude } from './core.js';
import { getId, setId, settings, load, save } from './store.js';
import { play, buzz, music, playFall, stopFall } from './sound.js';
import { speaking, speak, hush } from './speak.js';

export const root = document.getElementById('app');

export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;            // only ever used with this app's own drawings
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) el.append(kid);
  return el;
}
export const ic = n => h('span', { html: icon(n), style: 'display:contents' });
export const btn = (label, onclick, cls = '', props = {}) =>
  h('button.btn' + (cls ? '.' + cls.split(' ').join('.') : ''), { type: 'button', onclick: e => { play('tap'); onclick(e); }, ...props }, label);

/* ---------- screens and the phone's Back button ---------- */
let backFn = null;
export function screen(el, onBack = null) {
  backFn = onBack; stopFall(); hush(); idle(0);
  if (onBack && !history.state?.zany) history.pushState({ zany: 1 }, '');
  root.replaceChildren(...[el].flat());
}
window.addEventListener('popstate', () => {
  const open = [...root.querySelectorAll('.sheet')].at(-1);           // the top card
  if (!backFn && !open) return;
  if (backFn) history.pushState({ zany: 1 }, '');
  if (open) open.dispatchEvent(new CustomEvent('back')); else backFn?.();
});
/* ---------- nobody there? ---------- */
let idleId = 0, idleAgain = null;
/** Run fn after ms without a touch or key press. A new screen cancels it. 0 cancels. */
export function idle(ms, fn) {
  clearTimeout(idleId); idleAgain = null;
  if (!ms || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  idleAgain = () => { clearTimeout(idleId); idleId = setTimeout(() => { if (document.hidden) return idleAgain?.(); fn(); }, ms); };
  idleAgain();
}
for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, () => idleAgain?.(), true);

/* ---------- who's hanging from the balloons ---------- */
/** A random character on a random side. Nobody comes back until all 15 have had a turn. */
export function nextLook() {
  let deck = load('deck', []); if (!Array.isArray(deck)) deck = [];
  const last = load('lastSeen', '');
  if (!deck.length) {
    deck = CAST.map(c => c.id);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    if (deck.at(-1) === last) deck.unshift(deck.pop());
  }
  const id = deck.pop(); save('deck', deck); save('lastSeen', id);
  return { who: byId(id), flip: Math.random() < .5 };
}
export const anyLook = () => ({ who: CAST[Math.floor(Math.random() * CAST.length)], flip: Math.random() < .5 });

/** A speaker icon (or another one). quiet: no card when it can't be read, for text that's on screen anyway. It reads text() when tapped, and stops when tapped again. If this browser can't read it, a card says why. */
export function sayBtn(text, label = 'Read it aloud', { before = () => {}, after = () => {}, wait = () => {}, icon = 'say', quiet = false } = {}) {
  const b = h('button.say', { type: 'button', 'aria-label': label }, ic(icon));
  b.addEventListener('click', () => {
    if (b.classList.contains('on')) return hush();
    before(); b.classList.add('on');
    speak(text(), (ok, why) => { b.classList.remove('on'); if (!why || quiet || !root.contains(b)) return after(ok); wait(); cantRead(why, () => after(false)); });
  });
  return b;
}
function cantRead(why, then) {
  const ok = () => { close(); then(); };
  const close = sheet(why === 'offline' ? [h('h2', {}, 'No internet'), h('p', {}, 'This one hasn’t been downloaded yet. Connect to the internet and tap the speaker again.'), btn('OK', ok, 'go')]
    : [h('h2', {}, 'This browser can’t read that'), h('p', {}, 'These words were typed by someone, so they need the device’s own voice. Try opening zanyWord in Chrome, or in Safari on an iPhone or iPad.'), btn('OK', ok, 'go')],
    () => { setTimeout(then); });
}
/** The answer on a card, with a speaker to hear how it's said. */
export const answer = word => h('div.answer', {}, h('div.big', {}, word), sayBtn(() => word.toLowerCase(), 'Hear the word'));

export const topbar = (title, onBack, right = null) => h('header.bar', {},
  h('button.round', { type: 'button', 'aria-label': 'Back', onclick: onBack }, ic('back')), h('h1', {}, title), right);

/** A card. onBack is what the phone's Back button does; if it returns false the card stays open. */
export function sheet(kids, onBack = null) {
  const box = h('div', { role: 'dialog', 'aria-modal': 'true' }, kids);
  const el = h('div.sheet', {}, box);
  const close = () => { hush(); el.remove(); };
  hush();
  el.addEventListener('back', () => { if (onBack && onBack() !== false) close(); });
  if (onBack && !history.state?.zany) history.pushState({ zany: 1 }, '');      // so Back closes the card, not the app
  root.append(el);
  (box.querySelector('input') || box.querySelector('.go') || box.querySelector('button'))?.focus({ preventScroll: true });
  return close;
}
export function confirmSheet(title, text, yes, onYes, onNo = () => {}) {
  const close = sheet([h('h2', {}, title), h('p', {}, text),
    btn('Keep playing', () => { close(); onNo(); }, 'go'), btn(yes, () => { close(); onYes(); }, 'warn')], onNo);
}

/** Ask for an ID of up to 4 characters. */
export function askId(done, { title = 'Pick your ID', value = getId(), keep = true, taken = '' } = {}) {
  const err = h('p.err', { role: 'alert' });
  const input = h('input', { type: 'text', value, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 60, enterKeyHint: 'done' });
  const ok = () => {
    const id = cleanId(input.value);
    if (!id) return void (err.textContent = 'Type at least one letter, number or emoji.');
    if (isRude(id)) return void (err.textContent = 'That one isn’t allowed. Try another.');
    if (id === taken) return void (err.textContent = 'The other player has that ID. Try another.');
    if (keep) setId(id);
    close(); done(id);
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  const show = h('p.big', {}, cleanId(value) || ' ');
  input.addEventListener('input', () => { err.textContent = ''; show.textContent = cleanId(input.value) || ' '; });
  const close = sheet([h('h2', {}, title), h('label', {}, 'Up to 4 letters, in any language, or emoji', input), show,
    h('p', {}, 'Others can see it, so don’t use your full name.'), err, h('div.acts', {}, btn('Cancel', () => close()), btn('Save', ok, 'go'))], () => {});
}

/* ---------- the 20-second fuse ---------- */
export class Clock {
  constructor(paint, onEnd) { this.paint = paint; this.onEnd = onEnd; this.left = 0; this.running = false; this.total = TURN_MS; }
  start(ms = TURN_MS, total = Math.max(ms, TURN_MS)) { this.left = ms; this.total = total; this.resume(); }
  /** Wait while the clue is read out. Anything else that happens to the clock ends the wait. */
  hold() { if (!this.running) return false; this.pause(); this.held = true; return true; }
  letGo() { if (this.held && !root.querySelector('.sheet')) this.resume(); }
  add(ms) { this.left = this.time() + ms; this.total = Math.max(this.total, this.left); if (this.running) this.at = performance.now(); this.draw(); }
  time() { return this.running ? Math.max(0, this.left - (performance.now() - this.at)) : this.left; }
  pause() { this.held = false; this.left = this.time(); this.running = false; clearInterval(this.id); }
  resume() { this.held = false; this.at = performance.now(); this.running = true; this.sec = null; clearInterval(this.id); this.id = setInterval(() => this.step(), 100); this.draw(); }
  stop() { this.pause(); }
  draw() { this.paint(this.time(), this.total); }
  step() {
    if (!root.contains(this.host || root)) return this.stop();
    const t = this.time(), s = Math.ceil(t / 1000);
    if (s !== this.sec) { this.sec = s; if (s <= 5 && s > 0) play('tick'); }
    this.draw();
    if (t <= 0) { this.stop(); this.onEnd(); }
  }
}

/** True while a message is open or the app is in the background. */
const busy = () => document.hidden || !!root.querySelector('.sheet');
/** A gull visits on 20% of words. */
export const gullToday = () => Math.random() < .2;

/* ---------- the game screen used by every mode ---------- */
export class GameView {
  constructor({ title, onBack, onKey, right = null, hints = null, players = false }) {
    this.sceneEl = h('section.scene');
    this.num = h('b'); this.rope = h('i');
    this.fuseEl = h('div.fuse', { 'aria-hidden': 'true' }, h('div.rope', {}, this.rope), this.num);
    this.cat = h('em'); this.clue = h('span'); this.said = '';
    // the first reading of each clue doesn't use up the fuse (this.clock is only set where that's fair)
    this.sayEl = sayBtn(() => this.said, 'Read the clue aloud', { before: () => { if (!this.heard && this.clock?.hold()) this.heard = true; }, after: ok => { this.clock?.letGo(); this.onSaid?.(ok); }, wait: () => this.clock?.hold() });
    this.word = h('div.word', { role: 'img', 'aria-live': 'polite' });
    this.keys = {};
    this.strip = players ? h('div.players') : null;
    const abc = settings.keys === 'abc';
    const pad = h('div.keys' + (abc ? '' : '.qwerty'), {}, [...(abc ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'QWERTYUIOPASDFGHJKLZXCVBNM')].map(l =>
      this.keys[l] = h('button.key', { type: 'button', onclick: () => onKey(l) }, l)));
    this.title = h('h1', {}, title);
    this.el = [h('header.bar', {}, h('button.round', { type: 'button', 'aria-label': 'Back', onclick: onBack }, ic('back')), this.title, right),
      ...(this.strip ? [this.strip] : []), this.sceneEl, this.fuseEl, h('div.clue', {}, h('div', {}, this.cat, this.clue), this.sayEl), this.word, pad, ...(hints ? [hints] : [])];
    this.look = nextLook();
    this.shown = '';
    this.onKey = onKey;
    screen(this.el, onBack);
  }
  fuse(ms, total = TURN_MS) {
    const f = Math.min(1, ms / total);
    this.rope.style.width = `${f * 100}%`;
    this.num.textContent = Math.ceil(ms / 1000);
    this.fuseEl.classList.toggle('hot', ms <= 5000);
  }
  scene(lives, max, mood = 'play') {
    const was = this.mood; this.mood = mood;
    setScene(this.sceneEl, lives, max, mood, this.look); this.sceneEl.setAttribute('aria-label', `${this.look.who.name}, ${lives} balloons left`);
    if (mood === 'fall' && was !== 'fall') { playFall(this.look.who.pitch); buzz([60, 1400, 180, 700, 70, 200, 60]); }
    if (mood !== 'fall' && was === 'fall') stopFall();
    if (mood !== 'play') this.scareGull();
    music(mood !== 'play' ? null : { 3: 'bounce', 2: 'danger1', 1: 'danger2' }[lives] || null,
      () => !root.contains(this.sceneEl) ? 'stop' : busy() || speaking() ? 'hold' : 'on');
  }
  /** Show the ending, then carry on. A tap skips it. */
  finale(ms, next) {
    const start = performance.now();
    const go = () => {
      clearTimeout(id); root.removeEventListener('pointerdown', skip, true); root.removeEventListener('click', eat, true);
      stopFall(); if (root.contains(this.sceneEl) && !root.querySelector('.sheet')) next();
    };
    let eating = false;
    const skip = e => { if (!root.contains(this.sceneEl)) return go(); if (performance.now() - start < 500 || e.target.closest('.bar')) return; eating = true; clearTimeout(id); setTimeout(go, 60); };
    const eat = e => { if (eating) { e.stopPropagation(); e.preventDefault(); } };     // the skipping tap must not press anything else
    const id = setTimeout(go, ms);
    root.addEventListener('pointerdown', skip, true); root.addEventListener('click', eat, true);
  }
  /** Send a seagull after a delay. With hit(), it goes for a balloon unless it's tapped. Without, it only flies past. */
  sendGull(delay, hit = null) {
    this.scareGull();
    let wait = delay, bird = null, fly = null, gone = false;
    const box = this.sceneEl, right = Math.random() < .5;
    const done = () => { clearInterval(id); bird?.remove(); if (this.gull === ctl) this.gull = null; };
    const leave = () => {
      if (gone) return; gone = true; bird.classList.add('calm');
      const m = new DOMMatrix(getComputedStyle(bird).transform);
      fly?.cancel();
      fly = bird.animate([{ transform: `translate(${m.e}px,${m.f}px)` }, { transform: `translate(${right ? -90 : box.clientWidth + 90}px,${-70}px)` }], { duration: 1100, easing: 'ease-in', fill: 'forwards' });
      fly.onfinish = done;
    };
    const launch = () => {
      const w = box.clientWidth, a = box.getBoundingClientRect(), b = box.querySelector('.bunch').getBoundingClientRect();
      const x = hit ? b.left - a.left + b.width / 2 + (right ? 26 : -26) : (right ? -90 : w + 90), y = hit ? Math.max(26, b.top - a.top + b.height * .4) : box.clientHeight * .3;
      bird = h('button.gull' + (right ? '' : '.flip') + (hit ? '' : '.calm'), { type: 'button', 'aria-label': 'Shoo the seagull away', html: GULL, tabIndex: hit ? 0 : -1, onclick: () => {
        if (gone) return; play('shoo'); this.toast('Shoo! Balloon saved!'); leave(); } });
      box.append(bird); play('gull');
      if (hit) this.toast('Seagull! Tap it to shoo it away!', 2200);
      fly = bird.animate([{ transform: `translate(${right ? w + 45 : -45}px,${hit ? box.clientHeight * .55 : y}px)` }, { transform: `translate(${w / 2 + (right ? 60 : -60)}px,${y + 14}px)`, offset: hit ? .55 : .5 }, { transform: `translate(${x}px,${y}px)` }],
        { duration: hit ? 3400 : 4600, fill: 'forwards' });
      fly.onfinish = () => { if (!hit) return done(); if (!gone) { hit(); leave(); } };
    };
    const ctl = { leave: () => bird ? leave() : done() };
    this.gull = ctl;
    const id = setInterval(() => {
      if (!root.contains(box)) return done();
      const stop = busy();
      if (!bird) { if (!stop && (wait -= 100) <= 0) launch(); return; }
      if (stop && fly.playState === 'running') fly.pause(); else if (!stop && fly.playState === 'paused') fly.play();
    }, 100);
  }
  scareGull() { this.gull?.leave(); }
  /** say: what the speaker reads. Never the answer, except in Listen and spell. null hides the speaker. */
  setClue(cat, clue, say = [cat, clue].filter(Boolean).join('. ')) {
    this.cat.textContent = cat || ''; this.clue.textContent = clue || '';
    if (say !== this.said) { this.said = say; this.heard = false; }
    this.sayEl.hidden = !say;
  }
  /** mask: letters found so far, null for blanks, ' ' for spaces. full: the answer, shown at the end. */
  setWord(mask, full = null) {
    const key = JSON.stringify([mask, full]);
    if (key === this.shownKey) return;
    this.shownKey = key;
    const n = mask.length, long = Math.max(...mask.map(c => c === ' ' ? ' ' : 'x').join('').split(' ').map(x => x.length));
    const w = Math.min(34, Math.floor((Math.min(root.clientWidth, 520) - 28) / Math.max(long, Math.min(n, 13))) - (n > 9 ? 4 : 7));
    this.word.style.setProperty('--w', `${w}px`); this.word.style.setProperty('--g', n > 9 ? '4px' : '7px');
    this.word.style.setProperty('--fs', `${Math.min(34, w * 1.12)}px`);
    const old = this.shown;
    this.word.replaceChildren(...mask.map((c, i) => c === ' ' ? h('i.gap')
      : h('i' + (c && !old[i] ? '.new' : '') + (!c && full ? '.lost' : ''), {}, c || (full ? full[i] : ''))));
    this.word.setAttribute('aria-label', mask.map(c => c === ' ' ? 'space' : c || 'blank').join(', '));
    this.shown = mask;
  }
  newWord() { this.shown = ''; this.shownKey = ''; }
  setKeys(guessed, letters, locked = false, cut = new Set()) {
    for (const [l, k] of Object.entries(this.keys)) {
      const g = guessed.has(l), hit = g && letters.has(l);
      k.className = 'key' + (g ? (hit ? ' hit' : ' miss') : cut.has(l) ? ' cut' : '');
      k.disabled = locked || g || cut.has(l);
      k.setAttribute('aria-label', g ? `${l}, ${hit ? 'in the word' : 'not in the word'}` : l);
    }
  }
  toast(text, ms = 1400) {
    this.sceneEl.querySelector('.toast')?.remove();
    const t = h('div.toast', { role: 'status' }, text);
    this.sceneEl.append(t); setTimeout(() => t.remove(), ms);
  }
  confetti() {
    const c = ['#E8503A', '#F2A71B', '#2F9E8F', '#7A5BC7', '#EC6FA0'];
    for (let i = 0; i < 36; i++) this.sceneEl.append(h('span.confetti', {
      style: `left:${Math.random() * 100}%;background:${c[i % 5]};--dx:${Math.random() * 80 - 40}px;--r:${Math.random() * 900 - 450}deg;animation-delay:${Math.random() * .5}s` }));
  }
}
/** Sound and buzz after a guess. */
export function feedback(n) { if (n > 0) { play('hit'); buzz(15); } else { play('pop'); buzz([40, 30, 40]); } }

// real keyboards work too
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea') || root.querySelector('.sheet')) return;
  const k = [...root.querySelectorAll('.key')].find(b => b.textContent === e.key.toUpperCase());
  if (k && !k.disabled) { e.preventDefault(); k.click(); }
});

export function applyTheme() {
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#17233F' : '#D3ECF5';
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
