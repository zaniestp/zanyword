// The rules of a class game: checking a teacher's words, and packing a game into a link.
import { isRude } from './core.js';

export const MAX_WORDS = 100, MAX_CLUE = 100;
export const AGES = [['easy', '6–8'], ['medium', '9–12'], ['hard', '13–18']];

const tidy = s => String(s ?? '').replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Returns [WORD, clue], or a sentence saying what's wrong. */
export function checkWord(w, c = '') {
  const word = tidy(w).toUpperCase(), clue = tidy(c), show = tidy(w).slice(0, 24);
  if (!/^[A-Z]+( [A-Z]+)*$/.test(word)) return `“${show}”: use only the letters A to Z.`;
  if (word.length < 2) return `“${show}”: use at least 2 letters.`;
  if (word.length > 16) return `“${show}”: use 16 letters or fewer.`;
  if (clue.length > MAX_CLUE) return `“${show}”: the clue is over ${MAX_CLUE} characters.`;
  if (isRude(word) || isRude(clue) || clue.split(/[^\p{L}\p{N}]+/u).some(x => x && isRude(x))) return `“${show}”: a word here isn’t allowed.`;
  if (` ${clue.toUpperCase().replace(/[^A-Z]+/g, ' ')} `.includes(` ${word} `)) return `“${show}”: the clue gives the answer away.`;
  return [word, clue];
}
/** One word on each line, with its clue after a dash, colon, equals sign or tab (as pasted from Excel). */
export function parseWords(text) {
  const list = [], problems = [], seen = new Set();
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const m = line.match(/^\s*(?:\d+[.)]\s+|[•*-]\s+)?(.*?)(?:\s*[\t:=]\s*|\s+[-–—]+\s+|\s*[–—]\s*)(.*)$/) || [0, line.replace(/^\s*(?:\d+[.)]\s+|[•*-]\s+)/, ''), ''];
    const r = checkWord(m[1], m[2]);
    if (typeof r === 'string') { problems.push(r); continue; }
    if (seen.has(r[0])) continue;
    if (list.length >= MAX_WORDS) { problems.push(`Only the first ${MAX_WORDS} words are used.`); break; }
    seen.add(r[0]); list.push(r);
  }
  return { list, problems };
}

const whole = (x, max) => Math.min(max, Math.max(0, Math.floor(Number(x)) || 0));
/** Makes any game safe to play, wherever it came from. Returns null if nothing in it can be used. */
export function cleanGame(g) {
  if (!g || typeof g !== 'object') return null;
  let own = null;
  if (Array.isArray(g.own) && g.own.length) {
    const seen = new Set();
    own = g.own.slice(0, MAX_WORDS).map(x => Array.isArray(x) ? checkWord(x[0], x[1]) : '').filter(x => Array.isArray(x) && !seen.has(x[0]) && seen.add(x[0]));
    if (!own.length) return null;
  }
  const name = tidy(g.name).slice(0, 30);
  const out = { name: isRude(name) ? '' : name, d: AGES.some(a => a[0] === g.d) ? g.d : 'easy', own, n: whole(g.n, MAX_WORDS), m: whole(g.m, 120), s: [0, 20, 30, 40].includes(g.s) ? g.s : 20, spell: !!g.spell };
  if (!own && !out.n && !out.m) out.n = 10;          // a game has to end somewhere
  return out;
}
/** How many words finish the game. 0 means only the clock does. */
export const goal = g => g.own ? Math.min(g.n || g.own.length, g.own.length) : g.n;

/* ---------- games as links ---------- */
async function pipe(bytes, stream, limit = 200000) {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > limit) { r.cancel(); throw new Error('too big'); } parts.push(value); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}
const to64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

export async function packGame(g) {
  const own = g.own ? g.own.map(([w, c]) => w.toLowerCase() + (c ? '|' + c : '')).join('\n') : '';
  const plain = new TextEncoder().encode(JSON.stringify([g.name, g.d, g.n, g.m, g.s, g.spell ? 1 : 0, own]));
  try { const z = await pipe(plain, new CompressionStream('deflate-raw')); if (z.length < plain.length) return 'z' + to64(z); } catch { /* older browser */ }
  return 'a' + to64(plain);
}
/** The game in a link, or null if it's damaged. Throws 'old' if this browser can't open squeezed links. */
export async function unpackGame(s) {
  if (!/^[az][\w-]{1,30000}$/.test(s)) return null;
  if (s[0] === 'z' && typeof DecompressionStream === 'undefined') throw new Error('old');
  try {
    let b = from64(s.slice(1)); if (s[0] === 'z') b = await pipe(b, new DecompressionStream('deflate-raw'));
    const [name, d, n, m, sec, spell, own] = JSON.parse(new TextDecoder().decode(b));
    return cleanGame({ name, d, n, m, s: sec, spell, own: own ? String(own).split('\n').map(x => { const i = x.indexOf('|'); return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + 1)]; }) : null });
  } catch { return null; }
}
