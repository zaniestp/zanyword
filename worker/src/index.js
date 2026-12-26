// zanyWord server: live race rooms and the World board. Runs on Cloudflare Workers with two Durable Objects:
//   Room  - one per race, holds the word and everyone's clock
//   Board - one for everybody, keeps IDs and race wins in its own small database
import { DurableObject } from 'cloudflare:workers';
import words from '../../docs/words.json';
import { cleanId, isRude } from '../../docs/core.js';
import { Race } from './race.js';

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';                 // no vowels, so codes never spell anything
const SECRET = /^[0-9a-f]{48}$/;
const DAY = 86400000;

const newCode = () => [...crypto.getRandomValues(new Uint8Array(5))].map(b => LETTERS[b % 20]).join('');
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
/** Monday of the current week in Singapore time, e.g. 2026-12-21 */
export const weekOf = (t = Date.now()) => { const d = new Date(t + 8 * 3600000); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
const dayOf = (t = Date.now()) => new Date(t + 8 * 3600000).toISOString().slice(0, 10);

function allowed(origin, env) {
  return (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).includes(origin);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    if (url.pathname === '/') return new Response('zanyWord server is running.');
    if (!allowed(origin, env)) return new Response('Not allowed', { status: 403 });
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', 'Vary': 'Origin' };
    const reply = (o, status = 200) => Response.json(o, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    const m = url.pathname.match(/^\/room\/([A-Z]{5})$/);
    if (m && req.headers.get('Upgrade') === 'websocket') return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    if (req.method !== 'POST') return reply({ error: 'Not found' }, 404);

    let body;
    try { const text = await req.text(); if (text.length > 2000) throw 0; body = JSON.parse(text) || {}; } catch { return reply({ error: 'Bad request' }, 400); }
    const board = env.BOARD.get(env.BOARD.idFromName('world'));

    if (url.pathname === '/room') {
      for (let i = 0; i < 5; i++) { const code = newCode(); if (await env.ROOM.get(env.ROOM.idFromName(code)).open(code)) return reply({ code }); }
      return reply({ error: 'Could not open a room. Try again.' }, 503);
    }
    if (url.pathname === '/admin/remove') {
      if (!env.ADMIN_KEY || await sha(String(body.key)) !== await sha(env.ADMIN_KEY)) return reply({ error: 'Wrong admin key' }, 403);
      return reply({ removed: await board.hide(String(body.name), Number(body.tag)) });
    }
    if (!SECRET.test(body.secret)) return reply({ error: 'Bad request' }, 400);
    const hash = await sha(body.secret);
    if (url.pathname === '/board') return reply(await board.top(body.range === 'all' ? 'all' : 'week', hash));
    if (url.pathname === '/public') return reply({ saved: await board.setPublic(hash, body.on === true) });
    if (url.pathname === '/delete') return reply({ deleted: await board.remove(hash) });
    return reply({ error: 'Not found' }, 404);
  }
};

export class Room extends DurableObject {
  /** Reserve this code. False if a race is already using it. */
  open(code) {
    if (this.race) return false;
    this.sockets = new Map();
    this.race = new Race({ code, words,
      send: (pid, m) => { try { this.sockets.get(pid)?.send(JSON.stringify(m)); } catch { /* closing */ } },
      onMatch: r => this.ctx.waitUntil(this.board().record(r).catch(e => console.error('record failed', e))) });
    this.arm(); return true;
  }
  board() { return this.env.BOARD.get(this.env.BOARD.idFromName('world')); }
  arm() {
    clearTimeout(this.timer);
    if (!this.race) return;
    this.timer = setTimeout(() => this.run(() => {}), Math.max(20, this.race.next() - Date.now()));
  }
  run(fn) {
    if (!this.race) return;
    fn();
    // nobody has joined yet: wait for the lobby timeout instead of closing at once
    const alive = this.race.active.length ? this.race.tick() !== null : !this.joined && Date.now() < this.race.until;
    if (alive) return this.arm();
    clearTimeout(this.timer);
    for (const ws of this.sockets.values()) try { ws.close(1000, 'closed'); } catch { /* already closed */ }
    this.race = null; this.joined = false;
  }
  async fetch() {
    const { 0: client, 1: ws } = new WebSocketPair();
    ws.accept();
    const say = o => { try { ws.send(JSON.stringify(o)); } catch { /* closed */ } };
    const refuse = why => { say({ t: 'refused', why }); ws.close(1000, 'refused'); };
    if (!this.race) { refuse('That room isn’t open. Check the code, or start a new room.'); return new Response(null, { status: 101, webSocket: client }); }
    let pid = null, busy = false, count = 0, since = Date.now();
    const mute = setTimeout(() => { if (!pid) ws.close(1000, 'no hello'); }, 10000);
    ws.addEventListener('message', async e => {
      if (Date.now() - since > 10000) { since = Date.now(); count = 0; }
      if (++count > 60) return ws.close(1008, 'too fast');
      let m; try { if (typeof e.data !== 'string' || e.data.length > 500) return; m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (!pid) {
        if (m.t !== 'join' || busy || !SECRET.test(m.secret)) return;
        busy = true;
        const name = cleanId(m.name);
        if (!name || isRude(name)) return refuse('That ID isn’t allowed. Pick another one.');
        const who = await this.board().enter(await sha(m.secret), name, m.world === true);
        if (!this.race) return refuse('That room has closed.');
        const old = this.sockets.get(who.pid);
        const why = this.race.active.some(p => p.pid === who.pid) ? null : this.race.active.length >= 4 && !this.race.running ? 'This room is full. It holds 4 players.' : null;
        if (why) return refuse(why);
        this.sockets.set(who.pid, ws);
        const no = this.race.join(who);
        if (no) { this.sockets.delete(who.pid); return refuse(no); }
        pid = who.pid; this.joined = true; clearTimeout(mute);
        if (old && old !== ws) try { old.close(4000, 'opened elsewhere'); } catch { /* gone */ }
        return this.run(() => {});
      }
      if (this.sockets.get(pid) !== ws || !this.race) return;
      if (m.t === 'guess') this.run(() => this.race.guess(pid, m.l));
      if (m.t === 'start') this.run(() => this.race.start(pid, m.level));
      if (m.t === 'leave') { this.sockets.delete(pid); this.run(() => this.race.leave(pid)); ws.close(1000, 'left'); }
      if (m.t === 'ping') say({ t: 'pong' });
    });
    const gone = () => { clearTimeout(mute); if (pid && this.sockets.get(pid) === ws) { this.sockets.delete(pid); if (this.race) this.run(() => this.race.drop(pid)); } };
    ws.addEventListener('close', gone); ws.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export class Board extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players(pid TEXT PRIMARY KEY, hash TEXT UNIQUE NOT NULL, name TEXT NOT NULL, tag INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS name_tag ON players(name, tag);
      CREATE TABLE IF NOT EXISTS stats(pid TEXT, week TEXT, wins INTEGER DEFAULT 0, rounds INTEGER DEFAULT 0, played INTEGER DEFAULT 0, PRIMARY KEY(pid, week));
      CREATE TABLE IF NOT EXISTS pairs(a TEXT, b TEXT, day TEXT, n INTEGER, PRIMARY KEY(a, b, day));`);
    // pub: 1 only when an adult has switched on the World board on that phone
    if (!this.sql.exec('PRAGMA table_info(players)').toArray().some(c => c.name === 'pub')) this.sql.exec('ALTER TABLE players ADD COLUMN pub INTEGER NOT NULL DEFAULT 0');
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  freeTag(name) {
    for (let i = 0; i < 40; i++) {
      const max = i < 15 ? 99 : i < 30 ? 9999 : 999999, tag = 1 + Math.floor(Math.random() * max);
      if (!this.one('SELECT 1 x FROM players WHERE name=? AND tag=?', name, tag)) return tag;
    }
    throw new Error('no free tag');
  }
  /** Find or create the player that owns this phone's key. */
  enter(hash, name, pub) {
    const now = Date.now(), p = this.one('SELECT pid, name, tag FROM players WHERE hash=?', hash);
    if (!p) {
      const n = { pid: crypto.randomUUID(), name, tag: this.freeTag(name) };
      this.sql.exec('INSERT INTO players(pid, hash, name, tag, seen, pub) VALUES(?,?,?,?,?,?)', n.pid, hash, name, n.tag, now, pub ? 1 : 0);
      this.tidy(now); return n;
    }
    if (p.name !== name) { p.name = name; p.tag = this.freeTag(name); }
    this.sql.exec('UPDATE players SET name=?, tag=?, seen=?, pub=? WHERE pid=?', p.name, p.tag, now, pub ? 1 : 0, p.pid);
    return p;
  }
  /** Forget players who haven't raced for a year. */
  tidy(now) {
    this.sql.exec('DELETE FROM stats WHERE pid IN (SELECT pid FROM players WHERE seen < ?)', now - 365 * DAY);
    this.sql.exec('DELETE FROM players WHERE seen < ?', now - 365 * DAY);
    this.sql.exec('DELETE FROM pairs WHERE day < ?', dayOf(now - 2 * DAY));
  }
  /** Save a finished match. Only the first 5 matches a day between the same two players count. */
  record({ winner, players }) {
    const open = new Set(players.filter(p => this.one('SELECT 1 x FROM players WHERE pid=? AND pub=1', p.pid)).map(p => p.pid));
    if (!open.size) return;                              // nobody here is on the World board: save nothing
    const day = dayOf(), week = weekOf(), fresh = new Set();
    for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
      const [a, b] = [players[i].pid, players[j].pid].sort();
      const n = (this.one('SELECT n FROM pairs WHERE a=? AND b=? AND day=?', a, b, day)?.n || 0) + 1;
      this.sql.exec('INSERT INTO pairs VALUES(?,?,?,?) ON CONFLICT(a,b,day) DO UPDATE SET n=excluded.n', a, b, day, n);
      if (n <= 5) { fresh.add(a); fresh.add(b); }
    }
    for (const p of players) {
      if (!fresh.has(p.pid) || !open.has(p.pid)) continue;
      this.sql.exec(`INSERT INTO stats VALUES(?,?,?,?,1) ON CONFLICT(pid,week) DO UPDATE SET wins=wins+excluded.wins, rounds=rounds+excluded.rounds, played=played+1`,
        p.pid, week, p.pid === winner ? 1 : 0, p.rounds);
    }
  }
  top(range, hash) {
    const where = range === 'week' ? 'WHERE p.pub = 1 AND s.week = ?' : 'WHERE p.pub = 1 AND ? IS NOT NULL';
    const rows = this.sql.exec(`SELECT * FROM (SELECT p.pid, p.hash, p.name, p.tag, SUM(s.wins) wins, SUM(s.rounds) rounds, SUM(s.played) played,
        RANK() OVER (ORDER BY SUM(s.wins) DESC, SUM(s.rounds) DESC) rank FROM stats s JOIN players p USING(pid) ${where} GROUP BY p.pid HAVING SUM(s.rounds) > 0)
      WHERE rank <= 50 OR hash = ? ORDER BY rank, played LIMIT 60`, weekOf(), hash).toArray();
    const line = r => ({ rank: r.rank, name: r.name, tag: r.tag, wins: r.wins, rounds: r.rounds, played: r.played, me: r.hash === hash });
    const mine = rows.find(r => r.hash === hash);
    return { rows: rows.filter(r => r.rank <= 50).slice(0, 50).map(line), me: mine ? line(mine) : null };
  }
  setPublic(hash, on) { this.sql.exec('UPDATE players SET pub=? WHERE hash=?', on ? 1 : 0, hash); return true; }
  remove(hash) {
    const p = this.one('SELECT pid FROM players WHERE hash=?', hash);
    if (!p) return false;
    this.sql.exec('DELETE FROM stats WHERE pid=?', p.pid); this.sql.exec('DELETE FROM pairs WHERE a=? OR b=?', p.pid, p.pid);
    this.sql.exec('DELETE FROM players WHERE pid=?', p.pid);
    return true;
  }
  /** Admin: replace a bad name with a neutral one. */
  hide(name, tag) {
    const p = this.one('SELECT pid FROM players WHERE name=? AND tag=?', name.normalize('NFC'), tag);
    if (!p) return false;
    this.sql.exec('UPDATE players SET name=?, tag=? WHERE pid=?', 'ZED', this.freeTag('ZED'), p.pid);
    return true;
  }
}
