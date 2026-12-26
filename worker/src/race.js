// The race referee. No network code in here, so it can be tested on its own (see worker/test).
import { Attempt, TURN_MS, LIVES, pickWord } from '../../docs/core.js';

export const COUNTDOWN = 3500, BREAK = 7000, REJOIN = 30000, GRACE = 700, MAX_ROUNDS = 9, TO_WIN = 3, MAX_PLAYERS = 4;
const LOBBY_IDLE = 10 * 60000;

export class Race {
  /** send(pid, message) and onMatch({winner, players:[{pid, rounds}]}) are supplied by the room. */
  constructor({ code, words, send, onMatch = () => {}, now = Date.now, rand = Math.random }) {
    Object.assign(this, { code, words, send, onMatch, now, rand });
    this.players = new Map(); this.phase = 'lobby'; this.round = 0; this.used = []; this.level = 'easy';
    this.result = null; this.until = now() + LOBBY_IDLE;
  }
  get active() { return [...this.players.values()].filter(p => !p.left); }
  get running() { return ['countdown', 'playing', 'break'].includes(this.phase); }

  join({ pid, name, tag }) {
    const old = this.players.get(pid);
    if (old && !old.left) { Object.assign(old, { name, tag, on: true, goneAt: null }); this.push(); return null; }
    if (this.running) return 'This race has already started. Ask the host for the next one.';
    if (this.active.length >= MAX_PLAYERS) return 'This room is full. It holds 4 players.';
    this.players.delete(pid);
    this.players.set(pid, { pid, name, tag, on: true, goneAt: null, left: false, rounds: 0, a: null, due: 0 });
    if (!this.host || this.players.get(this.host)?.left !== false) this.host = pid;
    this.idle(); this.push(); return null;
  }
  drop(pid) { const p = this.players.get(pid); if (!p || p.left) return; p.on = false; p.goneAt = this.now(); this.push(); }
  leave(pid) {
    const p = this.players.get(pid); if (!p || p.left) return;
    p.left = true; p.on = false;
    if (!this.running) this.players.delete(pid);
    if (this.host === pid) this.host = (this.active.find(x => x.on) || this.active[0])?.pid;
    if (this.running) {
      if (this.active.length < 2) return this.finish(this.active[0]?.pid ?? null, 'left');
      this.checkRound();
    }
    this.push();
  }
  start(pid, level) {
    if (pid !== this.host || this.running) return;
    for (const p of [...this.players.values()]) if (p.left) this.players.delete(p.pid);
    if (this.active.filter(p => p.on).length < 2) return;
    if (['easy', 'medium', 'hard'].includes(level)) this.level = level;
    this.round = 0; for (const p of this.active) p.rounds = 0;
    this.countdown();
  }
  countdown() {
    this.round++; this.phase = 'countdown'; this.until = this.now() + COUNTDOWN; this.result = null;
    this.pick = pickWord(this.words, { d: this.level }, this.used, this.rand);
    this.used = [this.pick.word.toLowerCase(), ...this.used].slice(0, 60);
    for (const p of this.active) p.a = new Attempt(this.pick.word, LIVES);
    this.push();
  }
  guess(pid, l) {
    const p = this.players.get(pid);
    if (this.phase !== 'playing' || !p || p.left || p.a.out) return;
    this.expire(p);                                  // a late guess can't beat the clock
    const n = p.a.guess(String(l));
    if (n < 0) return;
    p.due = this.now() + TURN_MS; p.last = n;
    if (p.a.solved) return this.endRound(pid);
    this.checkRound(); this.push();
  }
  expire(p) {
    while (!p.a.out && this.now() > p.due + GRACE) { p.a.miss(); p.due += TURN_MS; p.last = -1; }
  }
  checkRound() { if (this.phase === 'playing' && this.active.every(p => p.a.out)) this.endRound(null); }
  endRound(pid) {
    if (pid) this.players.get(pid).rounds++;
    this.result = { winner: pid };
    const top = Math.max(...this.active.map(p => p.rounds)), leaders = this.active.filter(p => p.rounds === top);
    if (top >= TO_WIN) return this.finish(leaders[0].pid, 'won');
    if (this.round >= MAX_ROUNDS) return this.finish(leaders.length === 1 ? leaders[0].pid : null, 'rounds');
    this.phase = 'break'; this.until = this.now() + BREAK; this.push();
  }
  finish(pid, why) {
    this.phase = 'over'; this.result = { winner: this.result?.winner ?? null, match: pid, why };
    this.onMatch({ winner: pid, players: [...this.players.values()].map(p => ({ pid: p.pid, rounds: p.rounds })) });
    this.idle(); this.push();
  }
  idle() { if (!this.running) this.until = this.now() + LOBBY_IDLE; }

  /** Move time along. Returns when to call again (ms timestamp), or null when the room can close. */
  tick() {
    const t = this.now(); let changed = false;
    for (const p of this.active) if (p.goneAt && t >= p.goneAt + REJOIN) this.leave(p.pid);
    if (!this.active.length) return null;
    if (this.phase === 'countdown' && t >= this.until) {
      this.phase = 'playing'; changed = true;
      for (const p of this.active) { p.due = t + TURN_MS; p.last = null; }
    } else if (this.phase === 'playing') {
      for (const p of this.active) { const before = p.a.lives; this.expire(p); if (p.a.lives !== before) changed = true; }
      this.checkRound();
    } else if (this.phase === 'break' && t >= this.until) this.countdown();
    else if (!this.running && t >= this.until) { for (const p of this.active) this.send(p.pid, { t: 'closed', why: 'The room closed because nobody was playing.' }); return null; }
    if (changed && this.phase === 'playing') this.push();
    return this.next();
  }
  next() {
    const at = this.active.filter(p => p.goneAt).map(p => p.goneAt + REJOIN);
    if (this.phase === 'playing') for (const p of this.active) { if (!p.a.out) at.push(p.due + GRACE + 1); }
    else at.push(this.until);
    return Math.min(...at);
  }
  /** Each player gets their own view. Rivals' letters are never sent, and the word only at the end. */
  view(me) {
    const t = this.now(), show = ['break', 'over'].includes(this.phase) && this.pick;
    const v = { t: 'state', code: this.code, phase: this.phase, round: this.round, level: this.level, you: me.pid, host: this.host,
      ms: Math.max(0, (this.phase === 'playing' ? me.due : this.until) - t), result: this.result,
      players: this.active.map(p => ({ pid: p.pid, name: p.name, tag: p.tag, on: p.on, rounds: p.rounds, lives: p.a?.lives ?? LIVES, found: p.a?.found ?? 0 })) };
    if (this.pick && me.a && this.phase !== 'lobby' && this.phase !== 'countdown') {
      Object.assign(v, { cat: this.pick.cat, clue: this.pick.clue, mask: me.a.mask(), guessed: [...me.a.guessed].join(''),
        hits: [...me.a.guessed].filter(l => me.a.letters.has(l)).join(''), last: me.last });
      if (show) v.word = this.pick.word;
    }
    return v;
  }
  push() { for (const p of this.active) if (p.on) this.send(p.pid, this.view(p)); }
}
