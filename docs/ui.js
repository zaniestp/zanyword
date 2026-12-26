// Small building blocks: elements, sheets, the 20-second fuse and the game screen.
import { setScene, icon } from './art.js';
import { TURN_MS, cleanId, isRude } from './core.js';
import { getId, setId, settings } from './store.js';
import { play, buzz } from './sound.js';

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
  backFn = onBack;
  if (onBack && !history.state?.zany) history.pushState({ zany: 1 }, '');
  root.replaceChildren(...[el].flat());
}
window.addEventListener('popstate', () => {
  const open = root.querySelector('.sheet');
  if (!backFn && !open) return;
  history.pushState({ zany: 1 }, '');
  if (open) open.dispatchEvent(new CustomEvent('back')); else backFn?.();
});
export const topbar = (title, onBack, right = null) => h('header.bar', {},
  h('button.round', { type: 'button', 'aria-label': 'Back', onclick: onBack }, ic('back')), h('h1', {}, title), right);

export function sheet(kids, onBack = null) {
  const box = h('div', { role: 'dialog', 'aria-modal': 'true' }, kids);
  const el = h('div.sheet', {}, box);
  const close = () => el.remove();
  el.addEventListener('back', () => { if (onBack) { close(); onBack(); } });
  root.append(el);
  (box.querySelector('input') || box.querySelector('button'))?.focus({ preventScroll: true });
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
    h('p', {}, 'Others can see it, so don’t use your full name.'), err, btn('Save', ok, 'go')], () => {});
}

/* ---------- the 20-second fuse ---------- */
export class Clock {
  constructor(paint, onEnd) { this.paint = paint; this.onEnd = onEnd; this.left = 0; this.running = false; this.total = TURN_MS; }
  start(ms = TURN_MS) { this.left = ms; this.total = Math.max(ms, TURN_MS); this.resume(); }
  add(ms) { this.left = this.time() + ms; this.total = Math.max(this.total, this.left); if (this.running) this.at = performance.now(); this.draw(); }
  time() { return this.running ? Math.max(0, this.left - (performance.now() - this.at)) : this.left; }
  pause() { this.left = this.time(); this.running = false; clearInterval(this.id); }
  resume() { this.at = performance.now(); this.running = true; this.sec = null; clearInterval(this.id); this.id = setInterval(() => this.step(), 100); this.draw(); }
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

/* ---------- the game screen used by every mode ---------- */
export class GameView {
  constructor({ title, onBack, onKey, right = null, hints = null, players = false }) {
    this.sceneEl = h('section.scene');
    this.num = h('b'); this.rope = h('i');
    this.fuseEl = h('div.fuse', { 'aria-hidden': 'true' }, h('div.rope', {}, this.rope), this.num);
    this.cat = h('em'); this.clue = h('span');
    this.word = h('div.word', { role: 'img', 'aria-live': 'polite' });
    this.keys = {};
    this.strip = players ? h('div.players') : null;
    const abc = settings.keys === 'abc';
    const pad = h('div.keys' + (abc ? '' : '.qwerty'), {}, [...(abc ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'QWERTYUIOPASDFGHJKLZXCVBNM')].map(l =>
      this.keys[l] = h('button.key', { type: 'button', onclick: () => onKey(l) }, l)));
    this.title = h('h1', {}, title);
    this.el = [h('header.bar', {}, h('button.round', { type: 'button', 'aria-label': 'Back', onclick: onBack }, ic('back')), this.title, right),
      ...(this.strip ? [this.strip] : []), this.sceneEl, this.fuseEl, h('div.clue', {}, this.cat, this.clue), this.word, pad, ...(hints ? [hints] : [])];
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
  scene(lives, max, mood) { setScene(this.sceneEl, lives, max, mood); this.sceneEl.setAttribute('aria-label', `${lives} balloons left`); }
  setClue(cat, clue) { this.cat.textContent = cat || ''; this.clue.textContent = clue || ''; }
  /** mask: letters found so far, null for blanks, ' ' for spaces. full: the answer, shown at the end. */
  setWord(mask, full = null) {
    const key = JSON.stringify([mask, full]);
    if (key === this.shownKey) return;
    this.shownKey = key;
    const n = mask.length, w = Math.min(34, Math.floor((Math.min(root.clientWidth, 520) - 28) / Math.min(n, 13)) - (n > 9 ? 4 : 7));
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
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input') || root.querySelector('.sheet')) return;
  const k = [...root.querySelectorAll('.key')].find(b => b.textContent === e.key.toUpperCase());
  if (k && !k.disabled) { e.preventDefault(); k.click(); }
});

export function applyTheme() {
  const dark = settings.theme === 'dark' || (settings.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#17233F' : '#D3ECF5';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
