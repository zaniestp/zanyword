import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanId, graphemes, isRude, Attempt, pickWord, poolFor } from '../../docs/core.js';
import { Race, REJOIN, COUNTDOWN, BREAK } from '../src/race.js';
const words = JSON.parse(readFileSync(new URL('../../docs/words.json', import.meta.url)));

test('IDs: 4 visible characters in any language', () => {
  assert.equal(cleanId('PAULINE'), 'PAUL'); assert.equal(cleanId('小明'), '小明'); assert.equal(cleanId('அம்மா'), 'அம்மா');
  assert.equal(cleanId('🐸Zed'), '🐸Zed'); assert.equal(graphemes(cleanId('👨‍👩‍👧‍👦🇸🇬👍🏽1x')).length, 4);
  assert.equal(cleanId('P\u200B\u202EA\u3164 UL'), 'PAUL'); assert.equal(cleanId('\u200D\u3164\u2800  '), '');
  assert.equal(cleanId('e' + '\u0301\u0302\u0303\u0304\u0305\u0306'), '');
  assert.equal(cleanId('<b>x'), '<b>x'); assert.equal(cleanId(null), '');
});
test('rude IDs are blocked, ordinary ones are not', () => {
  for (const r of ['sh1t', 'SHIT', 'ＳＨＩＴ', 'a$$', '🖕', 'f.uk']) assert.ok(isRude(r), r);
  for (const n of ['PAUL', 'Bass', '小明', 'MONA', 'Siti', 'Ravi', 'அம்மா', 'Mei', '🐸Zed', 'Ali', '美玲', 'gay']) assert.ok(!isRude(n), n);
});
test('word list is sound', () => {
  const seen = new Set();
  for (const d of ['easy', 'medium', 'hard']) for (const [w, c, clue] of words[d]) {
    assert.match(w, /^[a-z]{3,12}$/); assert.ok(words.cats[c]); assert.ok(clue.length > 5 && clue.length < 92, w);
    assert.ok(!seen.has(w), w); seen.add(w); assert.ok(!new RegExp(`\\b${w}\\b`, 'i').test(clue), `clue gives away ${w}`); assert.ok(!isRude(w), w);
  }
  assert.ok(words.starters > 100 && words.starters < words.easy.length);
  for (const l of [1, 10, 13, 31, 80, 500]) assert.ok(pickWord(words, { ...poolFor(l), boss: l % 10 === 0 }).word);
});
test('a gull takes a balloon but never the last, and it is not a mistake', () => {
  const a = new Attempt('ANT', 2); assert.ok(a.peck()); assert.equal(a.lives, 1); assert.equal(a.misses, 0); assert.ok(!a.peck()); assert.equal(a.lives, 1);
});
test('the cast: 15 people, each with a drawing, an item and a voice', async () => {
  const { CAST } = await import('../../docs/cast.js');
  assert.equal(CAST.length, 15); assert.equal(new Set(CAST.map(c => c.id)).size, 15); assert.equal(new Set(CAST.map(c => c.item)).size, 15);
  for (const c of CAST) { assert.ok(c.draw.includes('wave') && c.item.length > 50 && c.pitch > .6 && c.pitch < 1.7, c.id); assert.ok(!(c.draw + c.item).includes('undefined'), c.id); }
});
test('one attempt', () => {
  const a = new Attempt('ICE CREAM', 2);
  assert.equal(a.guess('E'), 2); assert.equal(a.guess('E'), -1); assert.equal(a.guess('Z'), 0); assert.equal(a.lives, 1); assert.equal(a.guess('?'), -1);
  for (const l of 'ICRAM') a.guess(l); assert.ok(a.solved); assert.equal(a.mask()[3], ' ');
});

function setup(n = 2) {
  let t = 1000; const inbox = {}, matches = [];
  const r = new Race({ code: 'BCDFG', words, send: (p, m) => { inbox[p] = m; }, onMatch: m => matches.push(m), now: () => t, rand: () => .3 });
  for (let i = 0; i < n; i++) assert.equal(r.join({ pid: 'p' + i, name: 'N' + i, tag: i }), null);
  return { r, inbox, matches, go: ms => { const end = t + ms; for (;;) { const at = r.next(); if (at > end) break; t = Math.max(t, at); if (r.tick() === null) return; } t = end; r.tick(); }, solve: p => { for (const l of new Set(r.pick.word)) r.guess(p, l); } };
}
test('race: first to 3 wins, word stays hidden until the round ends', () => {
  const { r, inbox, matches, go, solve } = setup(3);
  r.start('p1', 'hard'); assert.equal(r.phase, 'lobby', 'only the host can start');
  r.start('p0', 'easy');
  for (let i = 0; i < 3; i++) {
    assert.equal(inbox.p1.clue, undefined); go(COUNTDOWN); assert.equal(r.phase, 'playing');
    assert.equal(inbox.p1.word, undefined); assert.ok(!JSON.stringify(inbox.p1).toUpperCase().includes(`"${r.pick.word}"`));
    r.guess('p0', r.pick.word[0]); assert.equal(inbox.p1.guessed, ''); assert.ok(inbox.p1.players[0].found > 0);
    solve('p1'); if (i < 2) { assert.equal(r.phase, 'break'); assert.equal(inbox.p0.word, r.pick.word); go(BREAK); }
  }
  assert.equal(r.phase, 'over'); assert.equal(matches[0].winner, 'p1'); assert.equal(matches[0].players.length, 3);
  r.start('p0', 'easy'); assert.equal(r.phase, 'countdown'); assert.equal(r.players.get('p1').rounds, 0);
});
test('race: timeouts pop balloons and everyone can drop', () => {
  const { r, go } = setup(); r.start('p0'); go(COUNTDOWN); go(20800);
  assert.equal(r.players.get('p0').a.lives, 6); go(20000 * 6 + 1000);
  assert.equal(r.round, 1); assert.equal(r.result.winner, null); assert.equal(r.phase, 'break');
});
test('race: rejoin within 30 seconds, forfeit after', () => {
  const { r, matches, go } = setup(); r.start('p0'); go(COUNTDOWN);
  r.guess('p1', r.pick.word[0]); const found = r.players.get('p1').a.found; r.drop('p1'); go(REJOIN - 5000);
  assert.equal(r.join({ pid: 'p1', name: 'N1', tag: 1 }), null); assert.equal(r.players.get('p1').a.found, found);
  r.drop('p1'); go(REJOIN + 100); assert.equal(r.phase, 'over'); assert.equal(matches[0].winner, 'p0');
});
test('race: limits and host handover', () => {
  const { r } = setup(4); assert.match(r.join({ pid: 'x', name: 'x', tag: 1 }), /full/);
  r.leave('p0'); assert.equal(r.host, 'p1'); r.start('p1'); assert.match(r.join({ pid: 'x', name: 'x', tag: 1 }), /started/);
  r.leave('p1'); r.leave('p2'); assert.equal(r.phase, 'over');
});
test('race: an idle room closes', () => { const { r, go, inbox } = setup(); go(11 * 60000); assert.equal(inbox.p0.t, 'closed'); });
