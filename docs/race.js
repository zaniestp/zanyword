// Remote races (2 to 4 phones) and the World board.
import { SERVER } from './config.js';
import { me, saveMe, secret, getId, load, save, settings } from './store.js';
import { h, ic, btn, screen, topbar, sheet, askId, Clock, GameView, feedback, confirmSheet, root, gullToday, sayBtn } from './ui.js';
import { home, segment, adults } from './app.js';
import { play, buzz } from './sound.js';

// for testing on your own computer: localStorage 'zanyword-server' = "http://localhost:8787"
const server = () => ['localhost', '127.0.0.1'].includes(location.hostname) ? load('server', SERVER) : SERVER;
async function api(path, body = {}) {
  const r = await fetch(server() + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
}
const NO_NET = 'Can’t reach the race server. Check your internet connection and try again.';

/* ---------- menu ---------- */
export function raceMenu(code = '') {
  if (!server()) return void screen([topbar('Race friends', home), h('div.page', {}, h('p', {}, 'Remote races are coming soon.'))], home);
  if (!settings.races) return void screen([topbar('Race friends', home), h('div.page', {}, h('h2', {}, 'Races are switched off'), h('p', {}, 'An adult has switched off Race friends on this phone.'), btn('For adults', () => adults()))], home);
  if (!getId()) return void askId(() => raceMenu(code), { title: 'Pick your ID to race' });
  const err = h('p.err', { role: 'alert' });
  const input = h('input.code', { type: 'text', value: code, maxLength: 5, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': 'Room code' });
  const enter = () => { const c = input.value.toUpperCase().trim(); if (!/^[A-Z]{5}$/.test(c)) return void (err.textContent = 'Room codes have 5 letters.'); new Client(c); };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') enter(); });
  const make = btn('Create a room', async () => {
    make.disabled = true; err.textContent = '';
    try { const { code: c } = await api('/room'); if (root.contains(make)) new Client(c); } catch { err.textContent = NO_NET; make.disabled = false; }
  }, 'go');
  screen([topbar('Race friends', home), h('div.page', {},
    h('p', {}, '2 to 4 players. Same word, same moment. First to solve it takes the round, and first to 3 rounds wins.'),
    h('p.safe', {}, h('b', {}, 'Stay safe: '), 'only race people you know. Never share your full name, school, address or phone number.'),
    h('button.idchip', { type: 'button', style: 'justify-self:start;align-self:start', onclick: () => askId(() => raceMenu(input.value)) }, getId(), ic('edit')),
    code ? null : make, h('h2', {}, code ? 'You’re invited!' : 'Got a code?'), input, btn('Join room', enter, code ? 'go' : ''), err,
    code ? make : null)], home);
  if (code) make.classList.remove('go');
}

/* ---------- one race ---------- */
class Client {
  constructor(code) {
    this.code = code; this.tries = 0; this.phase = ''; this.round = 0; this.level = load('raceLevel', 'easy');
    screen([topbar('Race friends', () => this.quit()), h('div.page', {}, h('p', {}, 'Joining the room…'))], () => this.quit());
    this.connect();
    this.beat = setInterval(() => this.tell({ t: 'ping' }), 20000);
    this.wake = () => { if (!document.hidden && !this.done && this.ws.readyState > 1) { clearTimeout(this.again); this.connect(); } };
    document.addEventListener('visibilitychange', this.wake);
  }
  connect() {
    const ws = this.ws = new WebSocket(server().replace(/^http/, 'ws') + '/room/' + this.code);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', secret: secret(), name: getId(), world: !!settings.world }));
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (this.done || ws !== this.ws) return;
      if (m.t === 'state') { this.tries = 0; this.seen = true; this.state(m); }
      if (m.t === 'refused' || m.t === 'closed') this.stop(m.why);
    };
    ws.onclose = e => {
      if (this.done || ws !== this.ws) return;
      if (e.code === 4000) return this.stop('This race was opened in another window.');
      if (!this.seen || this.tries >= 14) return this.stop(this.seen ? 'The connection was lost and the race went on without you.' : NO_NET);
      this.tries++; this.view?.toast('Reconnecting…', 2500); this.clock?.pause();
      this.again = setTimeout(() => this.connect(), 2000);
    };
  }
  tell(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  end() { this.done = true; clearInterval(this.beat); clearTimeout(this.again); this.clock?.stop(); document.removeEventListener('visibilitychange', this.wake); }
  stop(why) { this.end(); this.ws.close(); screen([topbar('Race friends', home), h('div.page', {}, h('h2', {}, 'Race stopped'), h('p', {}, why), btn('Back to races', () => raceMenu(), 'go'))], home); }
  leave() { this.tell({ t: 'leave' }); this.end(); setTimeout(() => this.ws.close(), 300); home(); }
  quit() {
    if (['countdown', 'playing', 'break'].includes(this.phase)) confirmSheet('Leave the race?', 'You’ll drop out and the others carry on.', 'Leave', () => this.leave());
    else this.leave();
  }

  state(s) {
    const was = this.phase; this.phase = s.phase; this.s = s;
    if (s.phase === 'lobby') return this.lobby();
    if (s.phase === 'over' && was !== 'over' && was) { me.races++; if (s.result.match === s.you) me.raceWins++; saveMe(); }
    const newRound = s.round !== this.round || !this.view || !root.contains(this.view.sceneEl);
    if (newRound || (s.phase === 'countdown' && was === 'over')) {
      this.round = s.round; this.sent = null; this.lives = 7; this.closeEnd = null;
      this.view = new GameView({ title: `Round ${s.round}`, players: true, onBack: () => this.quit(), onKey: l => {
        if (this.phase !== 'playing' || this.sent) return;
        this.sent = l; this.view.keys[l].disabled = true; this.tell({ t: 'guess', l });
      } });
      this.clock?.stop();
      this.clock = new Clock((t, n) => this.view.fuse(t, n), () => {});
      this.last = null;
    }
    this.draw(s, was);
  }
  draw(s, was) {
    const v = this.view, mine = s.players.find(p => p.pid === s.you), lives = mine.lives, total = s.mask?.filter(c => c !== ' ').length;
    v.strip.replaceChildren(...s.players.map(p => h('div.pl' + (p.pid === s.you ? '.on' : '') + (!p.on || !p.lives ? '.off' : ''), { 'aria-label': `${p.name}, ${p.lives} balloons, ${p.found} letters found, ${p.rounds} rounds won` },
      h('b', {}, h('span', {}, p.name), h('span', {}, '★'.repeat(p.rounds))),
      h('small', {}, !p.on ? 'Offline' : !p.lives ? 'Splash!' : h('span.mini', {}, h('span', {}, h('span.dots', {}, '●'), ` ${p.lives}`), h('span', {}, total ? `${p.found}/${total}` : ''))))));
    if (s.phase === 'countdown') {
      if (was === 'countdown') return;
      v.setClue('Get ready', 'Same word for everyone. Be quick!', null); v.setWord([null, null, null, null, null]); v.setKeys(new Set(), new Set(), true);
      v.scene(7, 7); v.fuse(20000); v.toast(`Round ${s.round}`, s.ms); play('go'); return;
    }
    const g = new Set(s.guessed), hits = new Set(s.hits), ended = s.phase !== 'playing';
    if (was === 'countdown') { v.newWord(); if (!ended && gullToday()) v.sendGull(2500 + Math.random() * 4000); }
    v.setClue(s.cat, s.clue); v.setWord(s.mask, ended ? [...s.word] : null);
    const count = g.size;
    if (!ended || this.phase !== was) {
      if (this.count !== undefined && was === 'playing') {
        if (count > this.count) feedback(lives < this.lives ? 0 : 1);
        else if (lives < this.lives) { feedback(0); v.toast('Time’s up! Pop!'); }
      }
    }
    if (count !== this.count || lives !== this.lives) this.sent = null;
    this.count = count; this.lives = lives;
    if (!ended) {
      v.setKeys(g, hits, lives === 0); v.scene(lives, 7, lives ? 'play' : 'fall');
      if (lives) { if (this.clock.total && Math.abs(this.clock.time() - s.ms) < 400 && this.clock.running) return; this.clock.start(s.ms); }
      else { this.clock.stop(); v.fuse(0); if (this.fell !== s.round) { this.fell = s.round; setTimeout(() => { if (this.view === v && this.phase === 'playing') v.toast('Out! Watch the others finish.', 2500); }, 3900); } }
      return;
    }
    this.clock.stop(); v.setKeys(g, hits, true);
    const winner = s.players.find(p => p.pid === s.result.winner), won = s.result.winner === s.you;
    if (was === s.phase && this.closeEnd && root.querySelector('.sheet')) { if (s.phase === 'over') this.over(s); return; }
    v.scene(lives, 7, won ? 'win' : lives ? 'play' : 'fall');
    if (s.phase === 'break') { v.toast(winner ? `${won ? 'You win' : `${winner.name} wins`} round ${s.round}!` : 'Nobody got it!', 6500); play(won ? 'win' : 'lose'); if (won) v.confetti(); }
    else this.over(s);
  }
  over(s) {
    root.querySelector('.sheet')?.remove();
    const champ = s.players.find(p => p.pid === s.result.match), won = champ?.pid === s.you;
    if (!this.closeEnd) { play(won ? 'win' : 'lose'); if (won) { this.view.confetti(); buzz([30, 40, 30]); } }
    const host = s.host === s.you, enough = s.players.filter(p => p.on).length > 1;
    this.closeEnd = sheet([h('h2', {}, won ? 'You win the race!' : champ ? `${champ.name} wins the race!` : 'It’s a draw!'),
      s.result.why === 'left' ? h('p', {}, 'Everyone else left.') : h('div.answer', {}, h('p', {}, 'The last word was ', h('b', {}, s.word || ''), '.'), s.word ? sayBtn(() => s.word.toLowerCase(), 'Hear the word') : null),
      h('ul.lobby', {}, [...s.players].sort((a, b) => b.rounds - a.rounds).map(p => h('li', {}, h('span', {}, p.name, ' ', h('small', {}, `#${p.tag}`)), h('span', {}, `${p.rounds} ${p.rounds === 1 ? 'round' : 'rounds'}`)))),
      host && enough ? btn('Race again', () => this.tell({ t: 'start', level: this.level }), 'go')
        : h('p', {}, enough ? 'Waiting for the host to start another race.' : 'You need at least 2 players to race again.'),
      btn('Leave', () => this.leave())], () => this.leave());
  }
  lobby() {
    const s = this.s, host = s.host === s.you, on = s.players.filter(p => p.on).length;
    const link = `${location.origin}${location.pathname}?room=${s.code}`, text = `Race me on zanyWord! Room code: ${s.code}`;
    const share = btn(h('span', { style: 'display:flex;gap:9px;align-items:center' }, ic('share'), h('span', {}, 'Invite friends')), async () => {
      try { if (navigator.share) await navigator.share({ title: 'zanyWord', text, url: link }); else { await navigator.clipboard.writeText(`${text}\n${link}`); note.textContent = 'Invite copied. Paste it into a chat.'; } }
      catch (e) { if (e.name !== 'AbortError') note.textContent = `Share this link: ${link}`; }
    });
    const note = h('p', { role: 'status' });
    screen([topbar('Race room', () => this.leave()), h('div.page', {}, h('p', { style: 'text-align:center' }, 'Room code'), h('div.roomcode', {}, s.code), share, note,
      h('h2', {}, `Players (${s.players.length} of 4)`),
      h('ul.lobby', {}, s.players.map(p => h('li', {}, h('span', {}, p.name, ' ', h('small', {}, `#${p.tag}`)), h('small', {}, !p.on ? 'Offline' : p.pid === s.host ? 'Host' : p.pid === s.you ? 'You' : 'Ready')))),
      host ? segment([['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], this.level, v => { this.level = v; save('raceLevel', v); }) : null,
      host ? btn(on > 1 ? 'Start race' : 'Waiting for players', () => this.tell({ t: 'start', level: this.level }), 'go', { disabled: on < 2 }) : h('p', {}, 'Waiting for the host to start.'))], () => this.leave());
  }
}

/* ---------- World board ---------- */
export function worldTab(body) {
  if (!settings.world) return void body.replaceChildren(h('h2', {}, 'The World board is off'), h('p', {}, 'It shows the IDs of players from everywhere. An adult can switch it on.'), btn('For adults', () => adults()));
  const out = h('div', { 'aria-live': 'polite' });
  let want = 0;
  const show = async range => {
    const n = ++want; out.replaceChildren(h('p', {}, 'Loading…'));
    let b; try { if (!server()) throw 0; b = await api('/board', { range, secret: secret() }); } catch { if (n === want) out.replaceChildren(h('p', {}, server() ? NO_NET : 'The World board is coming soon.')); return; }
    if (n !== want) return;
    const row = r => h('tr' + (r.me ? '.me' : ''), {}, h('td', {}, r.rank), h('td', {}, r.name, ' ', h('small', {}, `#${r.tag}`)), h('td', {}, r.wins), h('td', {}, r.rounds));
    out.replaceChildren(b.rows.length ? h('table.rows', {}, h('thead', {}, h('tr', {}, ['', 'Player', 'Races won', 'Rounds'].map(x => h('th', {}, x)))), h('tbody', {}, b.rows.map(row),
      b.me && !b.rows.some(r => r.me) ? row(b.me) : null)) : h('p', {}, range === 'week' ? 'No races yet this week. Yours could be first!' : 'No races yet. Yours could be first!'));
  };
  body.replaceChildren(segment([['week', 'This week'], ['all', 'All time']], 'week', show), out,
    h('p', {}, 'Only live races count here. The first 5 races a day against the same player count. Weeks start on Monday, Singapore time.'));
  show('week');
}
/** Tell the server whether this phone's player may appear on the World board. */
export async function setPublic(on) { if (server()) await api('/public', { secret: secret(), on }); }
export async function deleteOnline() {
  try { return (await api('/delete', { secret: secret() })).deleted ? 'Your online scores are deleted.' : 'There were no online scores to delete.'; }
  catch { return NO_NET; }
}
