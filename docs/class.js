// Class games: a teacher sets the words and how the game ends. Nothing about the players is saved or sent.
import { LIVES, Attempt, pickWord } from './core.js';
import { AGES, MAX_WORDS, parseWords, cleanGame, packGame, unpackGame, goal } from './classdata.js';
import { load, save } from './store.js';
import { h, ic, btn, screen, topbar, sheet, confirmSheet, Clock, GameView, feedback, root, gullToday, sayBtn, answer } from './ui.js';
import { words, home, segment, setActive, lock } from './app.js';
import { play, buzz } from './sound.js';
import { canRead, hasClip, onVoices } from './speak.js';
import { qr, qrPath } from './qr.js';

/* ---------- which class game is on this device ---------- */
let linked = null;                                   // opened from a link: kept until the app is closed
export const classGame = () => linked || cleanGame(load('class', null));

export async function openLink(code) {
  let g = null, why = 'Ask your teacher for a new link or QR code.';
  try { g = await unpackGame(code); } catch { why = 'This device needs an update before it can open class links. Ask your teacher for help.'; }
  if (g) { linked = g; return classIntro(g); }
  screen([topbar('Class game', home), h('div.page', {}, h('h2', {}, 'This link doesn’t work'), h('p', {}, why), btn('Home', home, 'go'))], home);
}

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const ages = g => AGES.find(a => a[0] === g.d)[1];
function rules(g) {
  const n = goal(g);
  return [g.own ? `${many(g.own.length, 'word')} from your teacher` : `Words for ages ${ages(g)}`,
    n && g.m ? `Solve ${many(n, 'word')}, or play until ${many(g.m, 'minute')} are up` : n ? `Solve ${many(n, 'word')} to finish` : `Solve as many as you can in ${many(g.m, 'minute')}`,
    g.s ? `${g.s} seconds for each guess` : 'No time limit for each guess',
    g.spell ? 'Tap the speaker to hear a word, then spell it. Tap the light bulb to hear what it means' : 'Tap the speaker if you want the clue read to you',
    'Missed words come back later for another try'];
}
export function classIntro(g) {
  screen([topbar('Class game', home), h('div.page', {}, h('h2', {}, g.name || (g.spell ? 'Listen and spell' : 'Ready to play?')),
    h('ul.news', {}, rules(g).map(t => h('li', {}, t))), btn('Start', () => playClass(g, home), 'go'), btn('Home', home))], home);
}

/** Listen and spell for anyone, straight from the home screen: no PIN and no time limit. */
export function spellMenu() {
  const kept = load('spell', 'easy'); let d = AGES.some(a => a[0] === kept) ? kept : 'easy';
  screen([topbar('Listen and spell', home), h('div.page', {}, h('h2', {}, 'Hear it, then spell it'),
    segment([['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], d, v => { d = v; save('spell', v); }),
    h('ul.news', {}, ['Tap the speaker to hear the word', 'Tap the light bulb to hear what it means', 'Spell 10 words to finish. Take as long as you like', 'Missed words come back later for another try'].map(t => h('li', {}, t))),
    btn('Start', () => playClass({ ...cleanGame({ d, n: 10, s: 0, spell: true }), name: 'Listen and spell' }, home), 'go'), btn('Home', home))], home);
}

/* ---------- playing ---------- */
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function known(word) { for (const d of ['easy', 'medium', 'hard']) { const w = words[d].find(x => x[0] === word.toLowerCase()); if (w) return { cat: words.cats[w[1]], clue: w[2] }; } return null; }
const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function playClass(g, back) {
  const fresh = g.own ? shuffle(g.own.map(([word, clue]) => clue ? { word, cat: '', clue } : { word, cat: '', clue: '', ...known(word) })) : null;
  const target = goal(g), began = Date.now(), ends = g.m ? began + g.m * 60000 : 0;
  const used = [], again = [], missed = new Map(); let count = 0, solved = 0, over = false, current = null, view = null, halt = () => {};
  const left = h('div.coins', { role: 'timer', 'aria-label': 'Time left' });
  const tick = () => {
    if (over || (view && !root.contains(view.sceneEl))) return clearInterval(id);
    if (!ends) return;
    const t = ends - Date.now(); left.replaceChildren(ic('clock'), mmss(t)); left.classList.toggle('low', t < 30000);
    if (t <= 0) finish(true);
  };
  const id = setInterval(tick, 250);
  const quit = (stop = () => {}, go = () => {}) => {
    if (over) return back(); stop();
    confirmSheet('Leave this game?', 'The words solved so far won’t be kept.', 'Leave', () => { over = true; clearInterval(id); setActive(null); back(); }, go);
  };
  /** A missed word that's had a rest, or else a new word, or else whichever missed word has waited longest. */
  function nextItem() {
    if (again.length && again[0].due <= count) return again.shift();
    if (fresh) return fresh.shift() || again.shift();
    const w = pickWord(words, { d: g.d }, used); used.push(w.word.toLowerCase()); return w;
  }
  function play1() {
    count++; const item = current = nextItem(), word = item.word, a = new Attempt(word); let done = false, begun = false;
    const v = view = new GameView({ title: target ? `${solved} of ${target} solved` : `${solved} solved`, right: ends ? left : null, onKey: guess, onBack: () => done ? null : quit(stop, go) });
    const clock = new Clock((t, n) => v.fuse(t, n), () => { a.miss(); feedback(0); v.toast('Time’s up! Pop!'); next(); });
    v.fuseEl.hidden = !g.s; halt = () => clock.stop();
    const start = () => { begun = true; if (g.s) clock.start(g.s * 1000, g.s * 1000); };
    const stop = () => clock.pause(), go = () => { if (!done && begun && g.s) clock.resume(); };
    setActive({ pause: stop, resume: go, quit: () => quit(stop, go), over: () => done || over });
    const draw = () => { v.setWord(a.mask(), done ? word : null); v.setKeys(a.guessed, a.letters, done); if (!done) v.scene(a.lives, LIVES); };
    function guess(l) { if (done || over) return; const n = a.guess(l); if (n < 0) return; feedback(n); next(); }
    function next() {
      if (!a.solved && !a.out) { draw(); return start(); }
      done = true; clock.stop(); setActive(null); current = null;
      if (a.solved) solved++; else { missed.set(word, item.clue); again.push({ ...item, due: count + 4 }); }
      const all = target && solved >= target;
      draw(); v.title.textContent = target ? `${solved} of ${target} solved` : `${solved} solved`;
      v.scene(a.lives, LIVES, a.solved ? 'win' : 'fall'); if (a.solved) { play('win'); buzz([30, 40, 30]); v.confetti(); }
      v.finale(a.solved ? 1300 : 3900, () => {
        if (over) return;
        const on = () => { close(); all ? finish(false) : play1(); }, leave = () => { quit(); return false; };
        const close = sheet([h('h2', {}, a.solved ? 'You got it!' : `${v.look.who.name} took a dip!`), answer(word), item.clue ? h('p', {}, item.clue) : null,
          a.solved ? null : h('p', {}, 'This word will come back later for another try.'),
          btn(all ? 'See how you did' : 'Next word', on, 'go'), all ? null : btn('Leave game', leave)], all ? on : leave);
      });
    }
    if (g.spell) {
      const meaning = [item.cat, item.clue].filter(Boolean).join('. '); let shown = false, heard = false;
      const bulb = sayBtn(() => meaning, 'Hear what it means', { icon: 'bulb', quiet: true, before: () => { shown = true; set(); if (!heard && clock.hold()) heard = true; }, after: () => clock.letGo() });
      const set = () => { const can = canRead(word.toLowerCase()); bulb.hidden = !can || !item.clue;
        if (can && shown) v.setClue(item.cat || 'What it means', item.clue, word.toLowerCase());
        else if (can) v.setClue('Listen and spell', item.clue ? 'Tap the speaker for the word, or the bulb for its meaning.' : 'Tap the speaker to hear the word.', word.toLowerCase());
        else v.setClue(item.cat || 'This browser can’t say this word', item.clue || 'Guess the letters!', null); };
      v.sayEl.after(bulb); set(); onVoices(() => { if (!root.contains(v.sceneEl) || done) return false; set(); });
      v.sayEl.classList.add('call'); v.sayEl.setAttribute('aria-label', 'Hear the word'); v.sayEl.addEventListener('click', () => v.sayEl.classList.remove('call'));
      v.onSaid = ok => { if (ok && !begun && !done && !over && !root.querySelector('.sheet')) start(); };
    } else { v.clock = g.s ? clock : null; v.setClue(item.cat, item.clue || 'No clue for this one. Guess the letters!'); }
    draw(); if (g.s) v.fuse(g.s * 1000, g.s * 1000);
    if (!g.spell || !canRead(word.toLowerCase())) start();
    if (gullToday()) v.sendGull(3000 + Math.random() * 5000);        // only flies past: no balloons lost to luck in class
    tick();
  }
  function finish(late) {
    if (over) return; over = true; halt(); clearInterval(id); setActive(null);
    if (current) missed.set(current.word, current.clue);               // the word they were on when the time ran out
    const took = Math.min(Date.now() - began, ends ? ends - began : Infinity), list = [...missed];
    play(solved ? 'win' : 'lose');
    screen([topbar(g.name || 'Class game', back), h('div.page', {}, h('h2', {}, late ? 'Time’s up!' : 'All done!'),
      h('div.stats', {}, h('div', {}, h('span', {}, 'Solved'), h('b', {}, target ? `${solved} of ${target}` : solved)), h('div', {}, h('span', {}, 'Time'), h('b', {}, mmss(took)))),
      list.length ? h('h2', {}, 'Words to practise') : h('p', {}, solved ? 'Not a single word missed. Brilliant!' : ''),
      list.length ? h('ul.lobby', {}, list.map(([w, c]) => h('li', {}, h('div', {}, w, c ? h('small', {}, c) : null), sayBtn(() => w.toLowerCase(), `Hear ${w.toLowerCase()}`)))) : null,
      btn('Play again', () => playClass(g, back), 'go'), btn(back === home ? 'Home' : 'Back to setup', back))], back);
  }
  play1();
}

/* ---------- for teachers ---------- */
const ask = (title, text, yes, fn) => { const close = sheet([h('h2', {}, title), h('p', {}, text), btn('Cancel', () => close(), 'go'), btn(yes, () => { close(); fn(); }, 'warn')], () => {}); };
const DRAFT = { mine: false, name: '', text: '', d: 'easy', n: 10, m: 10, s: 20, spell: false };

export function teachers(note = '') {
  const t = { ...DRAFT, ...load('teach', {}) }, keep = () => save('teach', t);
  const leave = () => { lock(); home(); };
  const lists = () => { const l = load('lists', {}); return l && typeof l === 'object' ? l : {}; };
  const err = h('p.err', { role: 'alert' }), say = h('p.ok', { role: 'status' }, note), count = h('p', { role: 'status' }), bad = h('ul.news.err');
  const name = h('input', { type: 'text', value: t.name, maxLength: 30, autocomplete: 'off' });
  const text = h('textarea', { rows: 7, value: t.text, spellcheck: true, autocapitalize: 'none', placeholder: 'habitat - the place where an animal lives\norbit - the path of a planet around the sun' });
  const saved = h('div', { style: 'display:grid;gap:8px' });
  const ageBox = h('div.stack', {}, segment(AGES, t.d, v => { t.d = v; keep(); }), h('p', {}, 'Ages 6–8 get everyday words, 9–12 less common ones and 13–18 the hardest. They aren’t matched to a syllabus, so use your own words for that.'));
  function check() {
    const { list, problems } = parseWords(text.value), typed = list.filter(([w, c]) => !hasClip(w.toLowerCase()) || (c && !t.spell)).length, bare = t.spell ? [] : list.filter(([w, c]) => !c && !known(w)).map(x => x[0]);
    count.textContent = list.length ? `${many(list.length, 'word')} ready. ${!typed ? `Emma can read them all.${t.spell && list.some(x => x[1]) ? ' The device’s own voice reads your clues.' : ''}` : `${typed === list.length ? 'The device’s own voice reads these' : `Emma reads ${list.length - typed}, and the device’s own voice reads the rest`}, so children need a browser such as Chrome or Safari to hear them.`}` : `Up to ${MAX_WORDS} words, one on each line.`;
    bad.replaceChildren(...[...problems, ...(bare.length ? [`No clue yet: ${bare.slice(0, 8).join(', ')}${bare.length > 8 ? '…' : ''}. Children can still guess ${bare.length === 1 ? 'it' : 'them'}.`] : [])].slice(0, 12).map(x => h('li', {}, x)));
    return list;
  }
  text.addEventListener('input', () => { t.text = text.value; keep(); err.textContent = say.textContent = ''; check(); });
  name.addEventListener('input', () => { t.name = name.value; keep(); err.textContent = say.textContent = ''; });
  function showSaved() {
    const l = lists(), names = Object.keys(l);
    saved.replaceChildren(...(names.length ? [h('h2', {}, 'Saved lists'), h('ul.lobby', {}, names.map(k => h('li', {}, h('button.plain', { type: 'button', onclick: () => {
      const open = () => { t.name = name.value = k; t.text = text.value = l[k]; keep(); check(); err.textContent = ''; say.textContent = `“${k}” is open.`; text.scrollIntoView({ block: 'center' }); };
      const mine = text.value.trim(); !mine || Object.values(lists()).some(x => x.trim() === mine) ? open() : ask('Open this list?', 'The words on the page haven’t been saved and will be replaced.', 'Open', open);
    } }, k), h('button.plain.warn', { type: 'button', 'aria-label': `Delete ${k}`, onclick: () => ask(`Delete “${k}”?`, 'This list will be removed from this device. This can’t be undone.', 'Delete', () => { const m = lists(); delete m[k]; save('lists', m); showSaved(); }) }, 'Delete'))))] : []));
  }
  const keepList = btn('Save this list', () => {
    const k = name.value.trim(); err.textContent = say.textContent = '';
    if (!k) { err.textContent = 'Give the list a name first.'; return name.focus(); }
    if (!check().length) return void (err.textContent = 'Add at least one word first.');
    const put = () => { save('lists', { ...lists(), [k]: text.value }); say.textContent = `“${k}” is saved on this device.`; showSaved(); };
    const old = Object.hasOwn(lists(), k) ? lists()[k] : null;
    old !== null && old !== text.value ? ask(`Replace “${k}”?`, 'A list with this name is already saved.', 'Replace', put) : put();
  });
  const ownBox = h('div.stack', {}, h('label', {}, 'Name of the list', name), h('label', {}, 'Your words, one on each line', text), h('p', {}, 'Put a dash between a word and its clue. You can also paste two columns from Excel. Letters A to Z only, up to 16 in each word.'), count, bad, keepList, saved);
  const wordsBox = h('div.stack'), modes = [['age', 'Age group'], ['mine', 'My own words']];
  function side() { ageBox.hidden = t.mine; ownBox.hidden = !t.mine; wordsBox.replaceChildren(segment([[5, '5'], [10, '10'], [15, '15'], [20, '20'], [0, t.mine ? 'All' : 'Any']], t.n, v => { t.n = v; keep(); })); }
  const spellNote = h('p', {}); const tell = () => { spellNote.textContent = !t.spell ? 'Children see a clue and guess the word.' : 'Children tap the speaker to hear the word, then spell it. The clue stays hidden until they tap the light bulb, which reads it as the meaning.'; };
  tell();

  /** The game as set on this page, or null with a message. */
  function build() {
    err.textContent = say.textContent = '';
    const own = t.mine ? check() : null;
    if (own && !own.length) { err.textContent = 'Add at least one word first.'; return null; }
    if (!own && !t.n && !t.m) { err.textContent = 'Choose a number of words, a total time, or both.'; return null; }
    return cleanGame({ name: t.mine ? t.name : '', d: t.d, own, n: t.n, m: t.m, s: t.s, spell: t.spell });
  }
  const run = fn => () => { const g = build(); if (g) fn(g); };
  const pinned = !!load('class', null);
  const box = h('div.page', {}, say,
    h('h2', {}, 'Words'), segment(modes, t.mine ? 'mine' : 'age', v => { t.mine = v === 'mine'; keep(); err.textContent = ''; side(); }), ageBox, ownBox,
    h('h2', {}, 'How to play'), segment([[false, 'Clues'], [true, 'Listen and spell']], t.spell, v => { t.spell = v; keep(); tell(); check(); }), spellNote,
    h('h2', {}, 'The game ends after'), h('div.stack', {}, h('b', {}, 'Words solved'), wordsBox),
    h('div.stack', {}, h('b', {}, 'Total time, in minutes'), segment([[5, '5'], [10, '10'], [15, '15'], [20, '20'], [0, 'None']], t.m, v => { t.m = v; keep(); })), h('p', {}, 'If you set both, it ends at whichever comes first. The total time keeps running when a child pauses.'),
    h('h2', {}, 'Seconds for each guess'), segment([[20, '20'], [30, '30'], [40, '40'], [0, 'No limit']], t.s, v => { t.s = v; keep(); }),
    err, btn('Share with a QR code or link', run(g => sharePage(g)), 'go'), btn('Try it', run(g => playClass(g, () => teachers()))),
    btn('Put it on this device', run(g => { save('class', g); linked = null; leave(); })),
    pinned || linked ? btn('Take the class game off this device', () => { save('class', null); linked = null; teachers('The class game is off this device’s home screen.'); }, 'warn') : null,
    h('p', {}, 'Results stay on the child’s screen. Nothing is saved or sent.'));
  screen([topbar('Class games', leave), box], leave);
  side(); check(); showSaved();
}

async function sharePage(g) {
  const link = `${location.origin}${location.pathname}#class=${await packGame(g)}`, code = qr(link, 25), back = () => teachers();
  const note = h('p.ok', { role: 'status' });
  const send = btn(h('span', { style: 'display:flex;gap:9px;align-items:center' }, ic('share'), h('span', {}, 'Share the link')), async () => {
    try { if (navigator.share) await navigator.share({ title: 'zanyWord class game', text: 'Open this zanyWord class game', url: link }); else { await navigator.clipboard.writeText(link); note.textContent = 'Link copied. Paste it wherever your class will find it.'; } }
    catch (e) { if (e.name !== 'AbortError') note.replaceChildren('Copy this link: ', h('a', { href: link, style: 'overflow-wrap:anywhere' }, link)); }
  }, 'go');
  screen([topbar('Share the class game', back), h('div.page', {}, h('p', {}, code ? 'Children point the device’s camera at this code, then tap the link.' : 'This list is too long for a QR code. Share the link, or use fewer words or shorter clues.'),
    code ? h('div.qr', { role: 'img', 'aria-label': 'QR code for the class game', html: `<svg viewBox="0 0 ${code.length + 8} ${code.length + 8}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="${qrPath(code)}"/></svg>` }) : null,
    h('ul.news', {}, rules(g).slice(0, 4).map(t => h('li', {}, t))), send, note,
    h('p', {}, 'The words travel inside the code and the link. If you change the game, share it again.'), btn('Back to setup', back))], back);
}
