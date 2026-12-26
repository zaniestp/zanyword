// Everything saved on this phone. Every key starts with "zanyword-" because the bus map
// lives on the same web address and shares the same storage space.
const P = 'zanyword-';
const mem = {};
export function load(key, fallback) {
  try { const v = localStorage.getItem(P + key); return v === null ? (mem[key] ?? fallback) : JSON.parse(v); }
  catch { return mem[key] ?? fallback; }
}
export function save(key, value) {
  mem[key] = value;
  try { localStorage.setItem(P + key, JSON.stringify(value)); } catch { /* storage blocked: keep in memory */ }
}
export function wipe() {
  for (const k of Object.keys(mem)) delete mem[k];
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(P)) localStorage.removeItem(k); } catch { /* nothing to do */ }
}

const FRESH = { level: 1, coins: 100, streak: 0, best: 0, played: 0, won: 0, perfect: 0, fastest: null, races: 0, raceWins: 0, recent: [] };
export const me = Object.assign({}, FRESH, load('me', {}));
export const saveMe = () => save('me', me);
export const settings = Object.assign({ sound: true, buzz: true, music: true, theme: 'auto', keys: 'qwerty', races: true, world: false, harder: false }, load('settings', {}));
export const saveSettings = () => save('settings', settings);

export const getId = () => load('id', '');
export const setId = id => save('id', id);

/** The key that proves an online ID belongs to this phone. Made here, never shown. */
export function secret() {
  let s = load('secret', '');
  if (!s) {
    s = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');
    save('secret', s);
  }
  return s;
}

/** Everyone who has played on this phone. */
export function addLocal(name, { win = 0, played = 0, score = 0, level = 0 }) {
  const all = load('locals', {});
  const p = all[name] || { wins: 0, played: 0, best: 0, level: 0 };
  p.wins += win; p.played += played; p.best = Math.max(p.best, score); p.level = Math.max(p.level, level);
  all[name] = p; save('locals', all);
}
export const locals = () => Object.entries(load('locals', {})).map(([name, p]) => ({ name, ...p }))
  .sort((a, b) => b.wins - a.wins || b.best - a.best || b.level - a.level);
