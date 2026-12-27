// zanyWord: home, solo, two players on one phone, scores and settings.
import { LIVES, BOSS_LIVES, Attempt, pickWord, poolFor, harderFor, isRude } from './core.js';
import { me, saveMe, settings, saveSettings, getId, addLocal, locals, wipe, load, save } from './store.js';
import { h, ic, btn, screen, topbar, sheet, confirmSheet, askId, Clock, GameView, feedback, applyTheme, root, gullToday, idle, nextLook, anyLook, answer } from './ui.js';
import { setScene } from './art.js';
import { play, buzz } from './sound.js';
import { knowWords } from './speak.js';
import { VERSION, SERVER } from './config.js';
import { demo } from './demo.js';
import { raceMenu, worldTab, deleteOnline, setPublic } from './race.js';
import { classGame, classIntro, teachers, openLink, spellMenu } from './class.js';

export let words;
let active = null;                                   // the running local game, so it can pause
export const setActive = a => { active = a; };

/* ================= home ================= */
export function home() {
  active = null;
  const scene = h('section.scene');
  setScene(scene, 7, 7, 'play', anyLook());
  const chip = h('button.idchip', { type: 'button', onclick: () => askId(home) }, getId() || 'Pick your ID', ic('edit'));
  screen(h('div', { style: 'display:contents' },
    h('div.homescene', {},
      h('div.homebar', {}, chip, h('button.round', { type: 'button', 'aria-label': 'Settings', onclick: settingsPage }, ic('gear'))),
      h('h1.logo', {}, 'zany', h('span', {}, 'Word')), scene),
    h('nav.home', {},
      classGame() ? h('div.two', {}, btn('Class game', () => classIntro(classGame()), 'go'), btn(`Level ${me.level}`, solo)) : btn(`Play level ${me.level}`, solo, 'go'),
      btn('Listen and spell', spellMenu),
      h('div.two', {}, btn('2 players', twoMenu), btn('Race friends', () => raceMenu())),
      h('div.two', {}, btn('Scores', () => scores()), btn('How to play', howTo)))));
  const rest = () => idle(HOME_IDLE, () => root.querySelector('.sheet') ? rest() : demo(home));
  rest();
}
const HOME_IDLE = 60000, END_IDLE = 20000;            // how long before the demo starts

const FALL_MS = 3900;                                // the whole fall, from last pop to burp
/** The gull got there: pop one balloon, unless it's the last. */
function peck(a, v, redraw) { if (a.solved || !a.peck()) return; play('pop'); buzz(40); v.toast('Cheeky gull! Pop!'); redraw(); }

/* ================= solo ================= */
const COST = { show: 30, cut: 20, time: 10 };

function solo() {
  const level = me.level, boss = level % 10 === 0;
  const hard = settings.harder ? harderFor(level) : null, ms = hard?.ms;
  const { word, cat, clue } = pickWord(words, { ...poolFor(level), boss, climb: hard?.climb }, me.recent);
  me.recent = [word.toLowerCase(), ...me.recent].slice(0, 100); saveMe();
  const a = new Attempt(word, boss ? BOSS_LIVES : hard ? hard.lives : LIVES);
  const cut = new Set(); let quick = 0, hinted = false, over = false, began = performance.now(), away = 0;

  const coins = h('span'); const right = h('div.coins', { 'aria-label': 'Coins' }, ic('coin'), coins);
  const hint = (key, i, name, fn) => h('button.hint', { type: 'button', onclick: () => {
    if (over || me.coins < COST[key]) return;
    if (fn() === false) return;
    me.coins -= COST[key]; if (key !== 'time') hinted = true; saveMe(); play('tap'); draw();
  } }, ic(i), h('span', {}, name, h('small', {}, `${COST[key]} coins`)));
  const bShow = hint('show', 'eye', 'Show one', () => {
    const left = [...a.letters].filter(l => !a.guessed.has(l));
    a.guess(left[Math.floor(Math.random() * left.length)]);
    play('hit'); if (a.solved) finish(true); else clock.start(ms, ms);
  });
  const bCut = hint('cut', 'cut', 'Remove 3', () => {
    const wrong = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l => !a.letters.has(l) && !a.guessed.has(l) && !cut.has(l));
    if (!wrong.length) return false;
    for (let i = 0; i < 3 && wrong.length; i++) cut.add(wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0]);
  });
  const bTime = hint('time', 'clock', '+10 sec', () => clock.add(10000));

  const v = new GameView({ title: boss ? `Boss level ${level}` : `Level ${level}`, right, hints: h('div.hints', {}, bShow, bCut, bTime), onKey: guess,
    onBack: () => quit() });
  const clock = new Clock((t, n) => v.fuse(t, n), () => { a.miss(); feedback(0); v.toast('Time’s up! Pop!'); next(); });
  let pausedAt = 0;
  const pause = () => { if (!pausedAt) { pausedAt = performance.now(); clock.pause(); } };
  const resume = () => { if (pausedAt) { away += performance.now() - pausedAt; pausedAt = 0; } if (!over) clock.resume(); };
  const quit = () => {
    if (over) return home();
    pause();
    confirmSheet('Leave this word?', me.streak ? `Your streak of ${me.streak} will end.` : 'You’ll get a new word next time.', 'Leave',
      () => { over = true; clock.stop(); me.streak = 0; saveMe(); home(); }, resume);
  };
  active = { pause, resume, quit, over: () => over };

  function draw() {
    coins.textContent = me.coins;
    v.setWord(a.mask(), over ? word : null);
    v.setKeys(a.guessed, a.letters, over, cut);
    bShow.disabled = over || me.coins < COST.show; bCut.disabled = over || me.coins < COST.cut; bTime.disabled = over || me.coins < COST.time;
    if (!over) v.scene(a.lives, a.max);
  }
  function guess(l) {
    if (over) return;
    const fast = clock.time() > clock.total - 5000;
    const n = a.guess(l); if (n < 0) return;
    if (n && fast) quick++;
    feedback(n); next();
  }
  function next() {
    if (a.solved) return finish(true);
    if (a.out) return finish(false);
    draw(); clock.start(ms, ms);
  }
  function finish(won) {
    over = true; clock.stop(); active = null;
    const secs = (performance.now() - began - away) / 1000;
    me.played++;
    let earned = 0; const lines = [];
    if (won) {
      const perfect = !a.misses && !hinted;
      const add = (n, t) => { if (n) { earned += n; lines.push(`${t} +${n}`); } };
      add(10, 'Solved'); add(a.lives * 2, 'Balloons left'); add(quick, 'Quick guesses'); if (perfect) add(10, 'Perfect');
      if (boss) { lines.push('Boss level: doubled'); earned *= 2; }
      me.coins += earned; me.won++; me.level++; me.streak++; me.best = Math.max(me.best, me.streak);
      if (perfect) me.perfect++;
      if (!hinted && (me.fastest === null || secs < me.fastest)) me.fastest = Math.round(secs * 10) / 10;
      addLocal(getId() || 'Me', { level: me.level });
    } else me.streak = 0;
    saveMe(); draw();
    v.scene(a.lives, a.max, won ? 'win' : 'fall');
    if (won) { play('win'); buzz([30, 40, 30]); v.confetti(); }
    v.finale(won ? 1300 : FALL_MS, () => {
      const close = sheet([
        h('h2', {}, won ? 'You got it!' : `${v.look.who.name} took a dip!`), answer(word), h('p', {}, clue),
        won ? h('p', {}, h('b', {}, `+${earned} coins. `), lines.join(', ')) : h('p', {}, 'You’ll stay on this level and get a new word.'),
        won && me.streak > 1 ? h('p', {}, `${me.streak} wins in a row${me.streak === me.best ? ', your best yet' : ''}.`) : null,
        btn(won ? `Play level ${me.level}` : 'Try a new word', () => { close(); solo(); }, 'go'),
        h('button.plain', { type: 'button', onclick: () => { close(); home(); } }, 'Home')], home);
      idle(END_IDLE, () => demo(solo, home));
    });
  }
  v.clock = clock; v.setClue(cat, clue); draw(); clock.start(ms, ms);
  if (boss) v.toast('Boss word! Only 5 balloons', 2200);
  if (gullToday()) v.sendGull(3000 + Math.random() * 5000, () => peck(a, v, () => draw()));
}

/* ================= two players, one phone ================= */
function twoMenu() {
  const last = load('pair', [getId(), '']);
  const names = [last[0] || getId(), last[1]];
  let level = load('duelLevel', 'easy');
  const slot = i => btn(names[i] || `Player ${i + 1}: pick an ID`, () => askId(id => { names[i] = id; paint(); },
    { title: `Player ${i + 1}`, value: names[i] || '', keep: false, taken: names[1 - i] }));
  const box = h('div.page');
  const ready = fn => () => {
    if (!names[0] || !names[1]) return void (err.textContent = 'Both players need an ID first.');
    if (names[0] === names[1]) return void (err.textContent = 'Pick two different IDs.');
    save('pair', names); save('duelLevel', level); fn([...names], level);
  };
  const err = h('p.err', { role: 'alert' });
  function paint() {
    err.textContent = '';
    box.replaceChildren(h('h2', {}, 'Who’s playing?'), slot(0), slot(1), err,
      h('h2', {}, 'Duel'), h('p', {}, 'Take turns on the same word. 10 points for each letter you fill, 20 for finishing the word. Best score after 5 words wins.'),
      segment([['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], level, v => { level = v; }),
      btn('Start duel', ready(duel), 'go'),
      h('h2', {}, 'Stump me'), h('p', {}, 'Type a word for the other player to guess, then pass the phone. Two turns each.'),
      btn('Start Stump me', ready(stump), 'go'));
  }
  paint();
  screen([topbar('2 players', home), box], home);
}
export function segment(opts, value, onPick) {
  const el = h('div.seg', { role: 'group' }, opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: e => {
    el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); play('tap'); onPick(v);
  } }, t)));
  return el;
}
const dots = n => n > 0 ? '●'.repeat(n) : 'Dropped out';
function strip(v, list) {
  v.strip.replaceChildren(...list.map(p => h('div.pl' + (p.on ? '.on' : '') + (p.off ? '.off' : ''), {},
    h('b', {}, h('span', {}, p.name), h('span', {}, p.score)), h('small', {}, p.note))));
}

function duel(names, d) {
  const score = [0, 0], used = []; let round = 0, over = false;
  const quit = () => {
    if (over) return home();
    active?.pause(); confirmSheet('End this duel?', 'The scores so far won’t be saved.', 'End duel', () => { over = true; active = null; home(); }, () => active?.resume());
  };
  const leave = () => { quit(); return false; };          // from the card between words, which stays open underneath
  function play1() {
    round++;
    const { word, cat, clue } = pickWord(words, { d }, used); used.push(word.toLowerCase());
    const a = [new Attempt(word), new Attempt(word)];
    a[1].guessed = a[0].guessed;                       // one board, two sets of balloons
    const gullTurn = gullToday() ? 1 + Math.floor(Math.random() * 2) : 0; let turns = 0;
    const looks = [nextLook(), nextLook()];              // each player gets their own character
    let turn = (round + 1) % 2, done = false, waiting = null, paused = false;
    const v = new GameView({ title: `Word ${round} of 5`, onBack: quit, onKey: guess, players: true });
    const clock = new Clock((t, n) => v.fuse(t, n), () => { v.scareGull(); a[turn].miss(); feedback(0); if (!a[turn].out) v.scene(a[turn].lives, LIVES); after('Time’s up!'); });
    active = {
      pause: () => { paused = true; clearTimeout(waiting); clock.pause(); },
      resume: () => { paused = false; if (!done) waiting ? begin() : clock.resume(); }, quit, over: () => done };
    const draw = locked => {
      v.setWord(a[0].mask(), done ? word : null); v.setKeys(a[0].guessed, a[0].letters, locked);
      strip(v, [0, 1].map(i => ({ name: names[i], score: score[i], on: !done && i === turn, off: a[i].out, note: dots(a[i].lives) })));
    };
    function begin() { v.look = looks[turn]; waiting = setTimeout(() => { waiting = null; draw(false); clock.start();
      if (++turns === gullTurn) { const who = a[turn]; v.sendGull(1500 + Math.random() * 3000, () => peck(who, v, () => { v.scene(who.lives, LIVES); draw(false); })); } }, 1100); v.scene(a[turn].lives, LIVES); v.fuse(20000); draw(true); v.toast(`${names[turn]}, your turn`, 1300); play('go'); }
    function guess(l) {
      if (done || waiting || paused) return;
      const who = a[turn], n = who.guess(l); if (n < 0) return;
      clock.stop(); v.scareGull(); feedback(n);
      if (n) score[turn] += n * 10;
      if (!who.out) v.scene(who.lives, LIVES);
      after(n ? `+${n * 10}` : 'Pop!');
    }
    function after(msg) {
      if (a[turn].solved) { score[turn] += 20; return end(turn); }
      if (a[0].out && a[1].out) return end(-1);
      const fell = a[turn].out;                        // one player drops out, the other plays on
      draw(true); if (fell) v.scene(0, LIVES, 'fall'); else v.toast(msg, 900);
      const other = 1 - turn; if (!a[other].out) turn = other;
      waiting = setTimeout(begin, fell ? FALL_MS : 900);
    }
    function end(w) {
      done = true; if (w >= 0) v.look = looks[w]; draw(true); v.scene(w < 0 ? 0 : a[w].lives, LIVES, w < 0 ? 'fall' : 'win'); if (w >= 0) { play('win'); v.confetti(); }
      v.finale(w < 0 ? FALL_MS : 1400, () => {
        const last = round === 5;
        if (last) { over = true; active = null; record(names, score); }
        const top = score[0] === score[1] ? 'It’s a draw!' : `${names[score[0] > score[1] ? 0 : 1]} wins the duel!`;
        const close = sheet([h('h2', {}, last ? top : w < 0 ? 'Both in the swamp!' : `${names[w]} finished it! +20`),
          answer(word), h('p', {}, clue),
          h('p', {}, h('b', {}, `${names[0]} ${score[0]}, ${names[1]} ${score[1]}`)),
          btn(last ? 'Play again' : 'Next word', () => { close(); last ? duel(names, d) : play1(); }, 'go'),
          last ? h('button.plain', { type: 'button', onclick: () => { close(); home(); } }, 'Home') : btn('Leave game', leave)], last ? home : leave);
        if (last) idle(END_IDLE, () => demo(home));
      });
    }
    v.clock = clock; v.setClue(cat, clue); begin();
  }
  play1();
}
function record(names, score) {
  names.forEach((n, i) => addLocal(n, { played: 1, win: score[i] > score[1 - i] ? 1 : 0, score: score[i] }));
}

function stump(names) {
  const score = [0, 0]; let turn = 0;
  const quit = again => confirmSheet('End this game?', 'The scores so far won’t be saved.', 'End game', () => { active = null; home(); }, again);
  function write() {
    const setter = turn % 2, guesser = 1 - setter;
    const err = h('p.err', { role: 'alert' });
    const w = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, maxLength: 16 });
    const c = h('input', { type: 'text', autocomplete: 'off', maxLength: 70 });
    const go = () => {
      const word = w.value.toUpperCase().trim().replace(/\s+/g, ' ');
      if (!/^[A-Z ]+$/.test(word)) return void (err.textContent = 'Use the letters A to Z only.');
      if (word.replace(/ /g, '').length < 3) return void (err.textContent = 'Use at least 3 letters.');
      if (Math.max(...word.split(' ').map(x => x.length)) > 12) return void (err.textContent = 'Use words of 12 letters or fewer.');
      if (isRude(word) || isRude(c.value)) return void (err.textContent = 'That one isn’t allowed. Try another.');
      const clue = c.value.trim();
      const close = sheet([h('h2', {}, `Pass the phone to ${names[guesser]}`), h('p', {}, 'The 20-second timer starts when you tap Ready.'),
        btn(`${names[guesser]} is ready`, () => { close(); guessIt(word, clue, guesser, setter); }, 'go'), btn('Cancel', () => { close(); undo(); })], () => undo());
      const typed = [w.value, c.value], undo = () => { [w.value, c.value] = typed; w.focus(); };
      w.blur(); c.blur(); w.value = ''; c.value = '';      // the word would show behind the card
    };
    const box = h('div.page', {}, h('h2', {}, `${names[setter]}, stump ${names[guesser]}!`), h('p', {}, `Don’t let ${names[guesser]} see the screen.`),
      h('label', {}, 'Your word (up to 16 letters and spaces)', w), h('label', {}, 'A clue, if you’re feeling kind', c), err, btn('Done', go, 'go'));
    const back = () => quit(() => {});
    screen([topbar(`Turn ${turn + 1} of 4`, back), box], back); w.focus();
  }
  function guessIt(word, clue, g, s) {
    const a = new Attempt(word); let done = false;
    const v = new GameView({ title: `${names[g]} is guessing`, onKey: guess, players: true, onBack: () => { if (done) return; clock.pause(); quit(() => clock.resume()); } });
    const clock = new Clock((t, n) => v.fuse(t, n), () => { a.miss(); feedback(0); v.toast('Time’s up! Pop!'); next(); });
    active = { pause: () => clock.pause(), resume: () => { if (!done) clock.resume(); }, quit: () => quit(() => clock.resume()), over: () => done };
    const draw = () => { v.setWord(a.mask(), done ? word : null); v.setKeys(a.guessed, a.letters, done);
      strip(v, [0, 1].map(i => ({ name: names[i], score: score[i], on: i === g, note: i === g ? dots(a.lives) : 'Set the word' })));
      if (!done) v.scene(a.lives, LIVES); };
    function guess(l) { if (done) return; const n = a.guess(l); if (n < 0) return; feedback(n); next(); }
    function next() {
      if (!a.solved && !a.out) { draw(); return clock.start(); }
      done = true; clock.stop(); active = null; turn++;
      const pts = a.solved ? a.lives * 10 : 40, who = a.solved ? g : s; score[who] += pts;
      draw(); v.scene(a.lives, LIVES, a.solved ? 'win' : 'fall'); if (a.solved) { play('win'); v.confetti(); }
      v.finale(a.solved ? 1400 : FALL_MS, () => {
        const last = turn === 4; if (last) record(names, score);
        const go = () => { close(); last ? stump(names) : write(); }, leave = () => { quit(() => {}); return false; };
        const close = sheet([h('h2', {}, last ? (score[0] === score[1] ? 'It’s a draw!' : `${names[score[0] > score[1] ? 0 : 1]} wins!`) : a.solved ? `${names[g]} got it!` : `${names[s]} stumped you!`),
          answer(word), h('p', {}, `${names[who]} gets ${pts} points.`), h('p', {}, h('b', {}, `${names[0]} ${score[0]}, ${names[1]} ${score[1]}`)),
          btn(last ? 'Play again' : `${names[turn % 2]} sets the next word`, go, 'go'),
          last ? h('button.plain', { type: 'button', onclick: () => { close(); home(); } }, 'Home') : btn('Leave game', leave)], last ? home : leave);
        if (last) idle(END_IDLE, () => demo(home));
      });
    }
    v.clock = clock; v.setClue('', clue || `No clue from ${names[s]}. Good luck!`); draw(); clock.start();
    if (gullToday()) v.sendGull(3000 + Math.random() * 5000, () => peck(a, v, draw));
  }
  write();
}

/* ================= scores ================= */
export function scores(tab = 'me') {
  const body = h('div', { style: 'display:grid;gap:12px' });
  const stat = (t, v) => h('div', {}, h('span', {}, t), h('b', {}, v));
  const show = t => {
    if (t === 'me') body.replaceChildren(h('div.stats', {},
      stat('Level', me.level), stat('Coins', me.coins), stat('Win streak', me.streak), stat('Best streak', me.best),
      stat('Words won', me.won), stat('Win rate', me.played ? `${Math.round(me.won / me.played * 100)}%` : '–'),
      stat('Perfect', me.perfect), stat('Fastest', me.fastest === null ? '–' : `${me.fastest}s`),
      stat('Races', me.races), stat('Races won', me.raceWins)));
    if (t === 'phone') {
      const l = locals();
      body.replaceChildren(l.length ? h('table.rows', {}, h('thead', {}, h('tr', {}, ['', 'Player', 'Wins', 'Best', 'Level'].map(x => h('th', {}, x)))),
        h('tbody', {}, l.slice(0, 50).map((p, i) => h('tr' + (p.name === getId() ? '.me' : ''), {}, h('td', {}, i + 1), h('td', {}, p.name),
          h('td', {}, p.played ? `${p.wins}/${p.played}` : '–'), h('td', {}, p.best || '–'), h('td', {}, p.level || '–')))))
        : h('p', {}, 'Nobody yet. Win a solo level or finish a two-player game to appear here.'),
        h('p', {}, 'Wins and best score come from two-player games. Level comes from solo.'));
    }
    if (t === 'world') worldTab(body);
  };
  const name = getId() ? `${getId()}’s scores` : 'Scores';
  screen([topbar(name, home), h('div.page', {}, segment([['me', 'Me'], ['phone', 'This phone'], ['world', 'World']], tab, show), body)], home);
  show(tab);
}

/* ================= settings and help ================= */
function settingsPage() {
  const flip = (label, key) => h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(settings[key]), onclick: e => {
    settings[key] = !settings[key]; saveSettings(); play('tap'); e.currentTarget.setAttribute('aria-checked', String(settings[key]));
    e.currentTarget.lastChild.textContent = settings[key] ? 'On' : 'Off';
  } }, label, h('span', {}, settings[key] ? 'On' : 'Off'));
  const sure = (title, text, yes, fn) => {
    const close = sheet([h('h2', {}, title), h('p', {}, text), btn('Cancel', () => close(), 'go'), btn(yes, () => { close(); fn(); }, 'warn')], () => {});
  };
  const say = h('p.err', { role: 'status' });
  screen([topbar('Settings', home), h('div.page', {},
    h('div', {}, flip('Sound', 'sound'), flip('Music', 'music'), flip('Vibration', 'buzz')),
    h('h2', {}, 'Look'), segment([['auto', 'Auto'], ['light', 'Day'], ['dark', 'Night']], settings.theme, v => { settings.theme = v; saveSettings(); applyTheme(); }),
    h('h2', {}, 'Keyboard'), segment([['qwerty', 'QWERTY'], ['abc', 'ABC, bigger keys']], settings.keys, v => { settings.keys = v; saveSettings(); }),
    h('h2', {}, 'Solo'), h('div', {}, flip('Harder levels', 'harder')), h('p', {}, 'Less time and fewer balloons as you climb, and longer words at the end of each stage. It starts with your next word.'),
    h('h2', {}, 'For teachers'), h('p', {}, 'Set up a class game with an age group or your own words.'), btn('Class games', () => adults(teachers)),
    h('h2', {}, 'For adults'), h('p', {}, 'Choose whether this phone can race online or use the World board.'), btn('Online features', () => adults()),
    h('h2', {}, 'Your data'), h('p', {}, 'Solo and two-player scores are saved only on this phone. Races use the internet and save your ID and race wins online.'),
    btn('Delete my online scores', () => sure('Delete online scores?', 'Your ID, tag and race wins will be removed from the World board. This can’t be undone.', 'Delete',
      async () => { say.textContent = await deleteOnline(); }), 'warn', { hidden: !SERVER }),
    btn('Erase this phone’s scores', () => sure('Erase everything here?', 'Your level, coins, streaks and everyone’s scores on this phone will be erased. This can’t be undone. Delete your online scores first if you want those gone too.', 'Erase',
      () => { wipe(); location.replace(location.pathname); }), 'warn'), say,
    btn('What’s new', whatsNew),
    h('p', {}, h('a', { href: 'privacy.html' }, 'Privacy policy')),
    h('p', {}, `zanyWord ${VERSION}. Many clues come from WordNet 3.0, © 2006 Princeton University.`))], home);
}

/* ================= for adults: online features ================= */
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zanyword' + t)))].map(b => b.toString(16)).join('');
let unlocked = false, refused = 0;
export const lock = () => { unlocked = false; };
/** Ask for the adult PIN (or make one), then open page. */
export function adults(page = adultPage) {
  if (unlocked) return page();
  const pin = load('pin', ''), err = h('p.err', { role: 'alert' });
  const box = n => h('input', { type: 'text', inputMode: 'numeric', maxLength: n, autocomplete: 'off' });
  if (refused && Date.now() - refused < 10 * 60000) return void sheet([h('h2', {}, 'Please ask an adult'), h('p', {}, 'An adult can open this page later.'), h('button.btn', { type: 'button', onclick: e => e.target.closest('.sheet').remove() }, 'OK')], () => {});
  if (pin) {
    const i = box(4); i.style.webkitTextSecurity = 'disc'; let tries = 0;
    const go = async () => {
      if (await sha(i.value) === pin) { close(); unlocked = true; return page(); }
      i.value = ''; err.textContent = 'That PIN isn’t right.'; if (++tries >= 5) { refused = Date.now(); close(); adults(page); }
    };
    const close = sheet([h('h2', {}, 'For adults'), h('label', {}, 'Enter your 4-digit PIN', i), err, h('div.acts', {}, btn('Cancel', () => close()), btn('Open', go, 'go'))], () => {});
    return;
  }
  const year = box(4);
  const next = () => {
    const y = Number(year.value), now = new Date().getFullYear();
    if (!/^\d{4}$/.test(year.value) || y < 1900 || y > now) return void (err.textContent = 'Type a year with 4 digits.');
    close();
    if (now - y < 19) { refused = Date.now(); return adults(page); }              // turning 18 this year isn't enough to be sure
    const a = box(4), b = box(4), e2 = h('p.err', { role: 'alert' }); a.style.webkitTextSecurity = b.style.webkitTextSecurity = 'disc';
    const done = async () => {
      if (!/^\d{4}$/.test(a.value)) return void (e2.textContent = 'Use 4 digits.');
      if (a.value !== b.value) return void (e2.textContent = 'The two PINs don’t match.');
      save('pin', await sha(a.value)); unlocked = true; shut(); page();
    };
    const shut = sheet([h('h2', {}, 'Make a PIN'), h('p', {}, 'You’ll need it to open the adult and teacher pages. Keep it from young players.'), h('label', {}, '4-digit PIN', a), h('label', {}, 'Same PIN again', b), e2, h('div.acts', {}, btn('Cancel', () => shut()), btn('Save PIN', done, 'go'))], () => {});
  };
  const close = sheet([h('h2', {}, 'What year were you born?'), h('label', {}, 'Year', year), h('p', {}, 'We don’t save this.'), err, h('div.acts', {}, btn('Cancel', () => close()), btn('Next', next, 'go'))], () => {});
}
function adultPage() {
  const leave = () => { lock(); home(); }, say = h('p.err', { role: 'status' });
  const flip = (label, key, after = () => {}) => h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(settings[key]), onclick: async e => {
    const t = e.currentTarget; settings[key] = !settings[key]; saveSettings(); play('tap');
    t.setAttribute('aria-checked', String(settings[key])); t.lastChild.textContent = settings[key] ? 'On' : 'Off'; say.textContent = '';
    try { await after(settings[key]); } catch { say.textContent = 'Saved here, but the server couldn’t be reached. It will update at the next race.'; }
  } }, label, h('span', {}, settings[key] ? 'On' : 'Off'));
  screen([topbar('For adults', leave), h('div.page', {},
    h('div', {}, flip('Race friends', 'races')), h('p', {}, 'Live races for 2 to 4 people who share a room code. Players see each other’s IDs. There is no chat.'),
    h('div', {}, flip('World board', 'world', setPublic)), h('p', {}, 'Shows this player’s ID and race wins to everyone, and lets them see other players’ IDs. While it’s off, race wins aren’t saved online.'), say,
    h('h2', {}, 'Good to talk about'), h('p', {}, 'Only race people you know. Pick an ID that isn’t your real name. Tell an adult if an ID upsets you.'),
    btn('Done', leave, 'go'))], leave);
}
const NEWS = [
  ['1.6.0', '27 December 2026', ['The meanings have been rewritten in simple words, so they’re easier to understand and picture.', 'Emma has recorded all the new ones.']],
  ['1.5.0', '27 December 2026', ['Play Listen and spell on your own, straight from the home screen. Take as long as you like.', 'Not sure what a word means? Tap the light bulb to hear its meaning.']],
  ['1.4.0', '27 December 2026', ['Meet Emma! She reads every clue and word in the game, in one clear voice on every device.', 'Clips you’ve heard also work offline.']],
  ['1.3.0', '27 December 2026', ['Tap the speaker to hear a clue read aloud. When a word is over, tap it to hear how the word is said.', 'Class games: teachers can pick an age group or use their own words, choose when the game ends, and share it with a QR code or a link.', 'Listen and spell: hear a word, then spell it.', 'Want more of a challenge? Switch on Harder levels in Settings.']],
  ['1.2.1', '26 December 2026', ['Changed your mind? Every card now has a way out: Cancel, or Leave game while you’re playing.']],
  ['1.2.0', '26 December 2026', ['15 characters take turns on the balloons, from a chef to a cat lady. See what Mossy burps back up!', 'They can hang on the left or the right, with Mossy waiting on the other side.', 'Leave the game alone for a bit and watch Mossy chase the seagull. Tap to start.', 'This page!']],
  ['1.1.0', '26 December 2026', ['A cheeky seagull goes for your balloons. Tap it to shoo it away.', 'A brand new fall, with a scream, a splash and a chomp.', 'Music when you’re running low on balloons.', 'Adults can switch online features on or off.']],
  ['1.0.1', '26 December 2026', ['QWERTY keyboard, or ABC with bigger keys.']],
  ['1.0.0', '26 December 2026', ['The first zanyWord: solo, 2 players and live races.']]
];
function whatsNew() {
  screen([topbar('What’s new', settingsPage), h('div.page', {}, NEWS.map(([v, d, list]) => [h('h2', {}, `Version ${v}`), h('p', {}, h('small', {}, d)), h('ul.news', {}, list.map(t => h('li', {}, t)))]).flat(),
    btn('Back to Settings', settingsPage, 'go'))], settingsPage);
}
function howTo() {
  screen([topbar('How to play', home), h('div.page', {},
    h('p', {}, 'Zed and his 14 friends take turns floating over a swamp on a bunch of balloons. Guess the word before Mossy the crocodile gets a visitor.'),
    h('h2', {}, 'The rules'), h('p', {}, 'You get 7 balloons and 20 seconds for each guess. A wrong letter or a burnt-out fuse pops one balloon. Lose them all and it’s splash time.'),
    h('p', {}, 'Watch the sky! Now and then a seagull goes for a balloon. Tap it to shoo it away. Listen too: the music changes when you’re running low.'),
    h('h2', {}, 'Solo'), h('p', {}, 'Each level is one word. Earn coins for balloons left, quick guesses and perfect words, then spend them on hints. Every 10th level is a boss: a harder word with 5 balloons.'),
    h('p', {}, 'Too easy? Switch on Harder levels in Settings.'),
    h('h2', {}, 'Read aloud'), h('p', {}, 'Tap the speaker next to a clue to hear it. The fuse waits for the first reading, except in races.'),
    h('h2', {}, 'Listen and spell'), h('p', {}, 'Tap the speaker to hear a word, then spell it. Tap the light bulb if you’re not sure what it means. There’s no time limit.'),
    h('h2', {}, '2 players'), h('p', {}, 'Share one phone. Duel over the same word, or type a word yourself in Stump me.'),
    h('h2', {}, 'Race friends'), h('p', {}, '2 to 4 players, each on their own phone. Everyone gets the same word at once and the first to solve it takes the round. First to 3 rounds wins.'),
    btn('Got it', home, 'go'))], home);
}

/* ================= start ================= */
document.addEventListener('visibilitychange', () => {
  if (!document.hidden || !active || active.over() || root.querySelector('.sheet')) return;
  const game = active; game.pause();
  const go = () => { close(); game.resume(); };
  const close = sheet([h('h2', {}, 'Paused'), h('p', {}, 'The fuse is waiting for you.'), btn('Keep playing', go, 'go'), btn('Leave game', () => { close(); game.quit(); })], () => game.resume());
});

applyTheme();
try {
  words = await (await fetch('words.json')).json();
  knowWords(words);
  const link = location.hash;
  const room = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  home();
  if (link.startsWith('#class=')) { history.replaceState(null, '', location.pathname); openLink(link.slice(7)); }
  else if (/^[A-Z]{5}$/.test(room)) { history.replaceState(null, '', location.pathname); raceMenu(room); }
} catch (e) {
  console.error(e);
  screen(h('div.page', {}, h('h2', {}, 'The words didn’t load'), h('p', {}, 'Check your internet connection. After the first visit, zanyWord works offline.'), btn('Try again', () => location.reload(), 'go')));
}
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#class=')) location.reload(); });   // a class link opened while the game is running
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
