// Rules shared by the game (browser) and the race server (Cloudflare Worker).
import { BLOCKED } from './filter.js';

export const TURN_MS = 20000;
export const LIVES = 7;
export const BOSS_LIVES = 5;

/* ---------- player IDs: up to 4 visible characters, any language ---------- */
export const ID_MAX = 4;
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;
export const graphemes = s => seg ? [...seg.segment(s)].map(x => x.segment) : Array.from(s);

const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}\p{Extended_Pictographic}]/u;
// letters that look blank: Hangul fillers and the empty braille pattern
const BLANKS = /[\u115F\u1160\u3164\uFFA0\u2800]/g;

export function cleanId(raw) {
  let s = String(raw ?? '').slice(0, 200).normalize('NFC').replace(BLANKS, '');
  // drop control and invisible characters, but keep the joiners that emoji and Indic scripts need
  s = s.replace(/[\p{Z}\p{Cc}\p{Cs}\p{Co}\p{Cn}]/gu, '').replace(/(?![\u200C\u200D\u{E0020}-\u{E007F}])\p{Cf}/gu, '');
  const out = [];
  for (const g of graphemes(s)) {
    if (!VISIBLE.test(g)) continue;                                  // nothing you could see
    if ([...g].length > 12) continue;
    if ((g.match(/(?![\uFE0F\u20E3])\p{M}/gu) || []).length > 3) continue;   // stacked accents
    out.push(g);
    if (out.length === ID_MAX) break;
  }
  return out.join('');
}

let blocked;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', '$': 's', '!': 'i' };
function blockedSet() {
  if (!blocked) {
    const bytes = Uint8Array.from(atob(BLOCKED), c => c.charCodeAt(0));
    blocked = new Set(new TextDecoder().decode(bytes).split('\n'));
  }
  return blocked;
}
export function isRude(text) {
  const set = blockedSet();
  const low = String(text).normalize('NFKC').toLowerCase();
  const bare = low.normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const leet = [...bare].map(c => LEET[c] ?? c).join('');
  const squash = s => s.replace(/[^\p{L}\p{N}]/gu, '');
  return [low, bare, leet, squash(bare), squash(leet)].some(s => s && set.has(s)) ||
    low.split(/\s+/).some(w => set.has(w)) || low.includes('🖕');
}

/* ---------- words ---------- */
// The hand-written easy words come first in the list; words.starters says how many there are.
export function poolFor(level) {
  if (level <= 12) return { d: 'easy', starters: true };
  if (level <= 30) return { d: 'easy' };
  if (level <= 70) return { d: level % 3 === 0 ? 'easy' : 'medium' };
  return { d: level % 3 === 0 ? 'medium' : 'hard' };
}
/** The Harder levels switch (solo only): less time, fewer balloons, and shorter words first within each group. */
export function harderFor(level) {
  const [ms, lives] = level <= 30 ? [20000, 7] : level <= 70 ? [18000, 6] : [15000, 6];
  const [from, to] = level <= 12 ? [1, 12] : level <= 30 ? [13, 30] : level <= 70 ? [31, 70] : [71, 120];
  return { ms, lives, climb: Math.min(1, (level - from) / (to - from)) };
}
const HARDER = { easy: 'medium', medium: 'hard', hard: 'hard' };

export function pickWord(words, opts, recent = [], rand = Math.random) {
  const d = opts.boss ? HARDER[opts.d] : opts.d;
  let list = words[d];
  if (opts.starters && !opts.boss) list = list.slice(0, words.starters);
  if (opts.climb !== undefined) {                      // 0 = the shortest words of the group, 1 = the longest
    const n = Math.ceil(list.length * .4), i = Math.round((list.length - n) * opts.climb);
    list = [...list].sort((a, b) => a[0].length - b[0].length).slice(i, i + n);
  }
  const skip = new Set(recent);
  let fresh = list.filter(w => !skip.has(w[0]));
  if (!fresh.length) fresh = list;
  const [w, c, clue] = fresh[Math.floor(rand() * fresh.length)];
  return { word: w.toUpperCase(), cat: words.cats[c], clue };
}

/* ---------- one player working on one word ---------- */
export class Attempt {
  constructor(word, lives = LIVES) {
    this.word = word; this.lives = lives; this.max = lives;
    this.guessed = new Set(); this.misses = 0;
  }
  get letters() { return new Set(this.word.replace(/[^A-Z]/g, '')); }
  mask() { return [...this.word].map(c => c === ' ' ? ' ' : this.guessed.has(c) ? c : null); }
  get found() { return [...this.word].filter(c => this.guessed.has(c)).length; }
  get solved() { return [...this.letters].every(c => this.guessed.has(c)); }
  get out() { return this.lives <= 0; }
  guess(l) {                             // returns how many places it filled, 0 = miss, -1 = ignored
    if (!/^[A-Z]$/.test(l) || this.guessed.has(l) || this.out || this.solved) return -1;
    this.guessed.add(l);
    const n = [...this.word].filter(c => c === l).length;
    if (!n) this.miss();
    return n;
  }
  /** A seagull takes a balloon: not a wrong guess, and never the last one. */
  peck() { if (this.lives < 2) return false; this.lives--; return true; }
  miss() { this.lives = Math.max(0, this.lives - 1); this.misses++; }
}
