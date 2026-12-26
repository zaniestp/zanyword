import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { harderFor, pickWord, poolFor } from '../../docs/core.js';
import { parseWords, cleanGame, packGame, unpackGame, goal, checkWord, MAX_WORDS } from '../../docs/classdata.js';
import { pickVoice, clipName, knowWords, hasClip } from '../../docs/speak.js';
import { qr } from '../../docs/qr.js';
const words = JSON.parse(readFileSync(new URL('../../docs/words.json', import.meta.url)));

test('harder levels climb, and only change what they should', () => {
  assert.deepEqual([1, 30, 31, 70, 71, 900].map(l => [harderFor(l).ms, harderFor(l).lives]), [[20000, 7], [20000, 7], [18000, 6], [18000, 6], [15000, 6], [15000, 6]]);
  const mean = l => { let t = 0; for (let i = 0; i < 400; i++) t += pickWord(words, { ...poolFor(l), climb: harderFor(l).climb }).word.length; return t / 400; };
  assert.ok(mean(12) > mean(1) + 1); assert.ok(mean(29) > mean(13) + 1); assert.ok(mean(70) > mean(31) + 1); assert.ok(mean(121) > mean(71) + 1);
  for (let l = 1; l < 200; l++) { const seen = []; for (let i = 0; i < 40; i++) { const w = pickWord(words, { ...poolFor(l), boss: l % 10 === 0, climb: harderFor(l).climb }, seen).word.toLowerCase(); assert.ok(!seen.includes(w)); seen.push(w); } }
});
test('teachers can type or paste words in the usual ways', () => {
  const { list, problems } = parseWords('habitat - the place where an animal lives\n1. Orbit: path around a planet\n• seed\ttiny start of a plant\nice cream – cold treat\n\nhabitat\ngravity = pulls things down\r\nlight\n');
  assert.deepEqual(problems, []);
  assert.deepEqual(list, [['HABITAT', 'the place where an animal lives'], ['ORBIT', 'path around a planet'], ['SEED', 'tiny start of a plant'], ['ICE CREAM', 'cold treat'], ['GRAVITY', 'pulls things down'], ['LIGHT', '']]);
});
test('bad lines are explained, not used', () => {
  for (const [l, why] of [['café', 'A to Z'], ['well-being - feeling good', 'A to Z'], ['x', '2 letters'], ['abcdefghijklmnopq', '16'], ['shit - x', 'allowed'], ['cat - what a shit, animal', 'allowed'], ['cat - a cat that purrs', 'gives'], ['cat - ' + 'a '.repeat(80), 'characters'], ['cat, dog', 'A to Z']]) {
    const r = parseWords(l); assert.equal(r.list.length, 0, l); assert.ok(r.problems[0].includes(why), r.problems[0]);
  }
  assert.equal(parseWords(Array.from({ length: 130 }, (_, i) => 'w' + 'abcdefghij'[i % 10] + 'abcdefghijklm'[Math.floor(i / 10)]).join('\n')).list.length, MAX_WORDS);
});
test('a class game survives the trip through a link', async () => {
  const g = cleanGame({ name: 'Week 3', d: 'medium', own: parseWords('habitat - home of an animal\nlight').list, n: 5, m: 10, s: 30, spell: true });
  const link = await packGame(g); assert.match(link, /^z?a?[\w-]+$/); assert.deepEqual(await unpackGame(link), g); assert.equal(goal(g), 2);
  const age = cleanGame({ d: 'hard', n: 0, m: 5, s: 0 }); assert.deepEqual(await unpackGame(await packGame(age)), age); assert.equal(goal(age), 0);
  globalThis.keep = globalThis.CompressionStream; delete globalThis.CompressionStream; const plain = await packGame(g); globalThis.CompressionStream = globalThis.keep;
  assert.equal(plain[0], 'a'); assert.deepEqual(await unpackGame(plain), g);
});
test('damaged or nasty links do no harm', async () => {
  const mk = x => 'a' + Buffer.from(JSON.stringify(x)).toString('base64url');
  for (const s of ['', 'z', 'zAAAA', 'a!!', 'b123', 'a' + 'x'.repeat(40000), mk(null), mk(['', 'easy', 0, 0, 0, 0, 'shit|x'])]) assert.equal(await unpackGame(s), null, s.slice(0, 20));
  const g = await unpackGame(mk(['shit', 'zzz', -4, 1e9, 7, 'yes', '<b>x|y\ncat|<img src=x onerror=alert(1)>\ncat|again']));
  assert.deepEqual([g.name, g.d, g.n, g.m, g.s, g.spell, g.own.length], ['', 'easy', 0, 120, 20, true, 1]);
  assert.equal(cleanGame({}).n, 10); assert.equal(typeof checkWord('CAT', 'purrs'), 'object');
});
test('the voice is English and lives on the device', () => {
  const v = (name, lang, localService = true, d = false) => ({ name, lang, localService, default: d });
  assert.equal(pickVoice([v('Li', 'zh-CN'), v('Google UK', 'en-GB', false)]), null);
  assert.equal(pickVoice([v('Bad News', 'en-US'), v('Samantha', 'en-US'), v('Daniel', 'en-GB')]).name, 'Daniel');
  assert.equal(pickVoice([v('x', 'en_US')]).name, 'x'); assert.equal(pickVoice([]), null);
});
test('QR codes grow with the text and say no when it is too long', () => {
  assert.equal(qr('HELLO').length, 21); assert.ok(qr('x'.repeat(1200), 25)); assert.equal(qr('x'.repeat(1300), 25), null);
});
test('every word and clue has a recording, and nothing is left over', () => {
  knowWords(words); const dir = new URL('../../docs/voice/', import.meta.url), files = new Set(readdirSync(dir)), need = new Set();
  for (const d of ['easy', 'medium', 'hard']) for (const [w, c, clue] of words[d]) for (const t of [w, `${words.cats[c]}. ${clue}`]) {
    const f = clipName(t) + '.mp3'; assert.ok(hasClip(t)); assert.ok(files.has(f), `no recording of "${t}": run tools/build_voice.py`); assert.ok(statSync(new URL(f, dir)).size > 1500, t); need.add(f);
  }
  assert.equal(need.size, files.size); assert.ok(!hasClip('zorble'));
});
