// Read aloud. It only ever speaks when someone taps a speaker icon.
// The game's own words and clues are recordings (docs/voice, made by tools/build_voice.py). Anything else, such as a
// teacher's or a friend's own words, uses an English voice stored on the device: never an online one, so no text leaves it.
const S = globalThis.speechSynthesis;
const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;
const LANGS = ['en-sg', 'en-gb', 'en-au', 'en-us'];
let voice = null, now = null;                        // now: the reading in progress
const watchers = new Set(), recorded = new Set();

/** The clearest English voice on this device, or null. */
export function pickVoice(list) {
  const rank = v => { const l = LANGS.indexOf(v.lang.replace('_', '-').toLowerCase()); return (ODD.test(v.name) ? 20 : 0) + (l < 0 ? 6 : l) - (v.default ? 5 : 0); };
  return list.filter(v => /^en([-_]|$)/i.test(v.lang) && v.localService !== false).sort((a, b) => rank(a) - rank(b))[0] || null;
}
function refresh() { voice = S ? pickVoice(S.getVoices()) : null; for (const w of [...watchers]) if (w() === false) watchers.delete(w); }
if (S) { refresh(); S.addEventListener?.('voiceschanged', refresh); }
/** Call fn whenever the voices change (some phones load them late). It stops when fn returns false. */
export function onVoices(fn) { watchers.add(fn); }

/** The file name of a recording. The same sum is in tools/build_voice.py. */
export function clipName(text) {
  let a = 0xDEADBEEF, b = 0x41C6CE57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i) & 255; a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [b, a].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
/** Tell the reader which words and clues have recordings. */
export function knowWords(words) {
  for (const d of ['easy', 'medium', 'hard']) for (const [w, c, clue] of words[d]) recorded.add(w).add(`${words.cats[c]}. ${clue}`);
}
export const hasClip = text => recorded.has(text);
export const canRead = text => hasClip(text) || !!voice;
export const speaking = () => !!now;

const clipFile = async text => { const r = await fetch(`voice/${clipName(text)}.mp3`, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('no clip'); return r.blob(); };
const HUSHED = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA==';
let player = null, url = '';
export function hush() { const n = now; now = null; if (n) { clearTimeout(n.id); S?.cancel(); player?.pause(); n.done(false); } }

/** Read text aloud, then call done(true). done(false) means it was cut short; done(false, why) that it can't be read here. */
export async function speak(text, done = () => {}) {
  const again = !!now; hush();
  const me = { done }, end = (ok, why) => { if (now !== me) return; now = null; clearTimeout(me.id); done(ok, why); };
  now = me;
  if (hasClip(text)) {
    try {
      player ||= new Audio();
      player.onended = player.onerror = null; player.src = HUSHED; player.play().catch(() => {});      // iPhones and iPads only allow sound that starts with the tap itself
      const file = await clipFile(text); if (now !== me) return;
      URL.revokeObjectURL(url); url = URL.createObjectURL(file);
      player.onended = () => end(true); player.src = url;
      me.id = setTimeout(() => { player.pause(); end(true); }, 25000);
      await player.play(); return;
    } catch { if (now !== me) return; clearTimeout(me.id); }
  }
  if (!voice) return void setTimeout(end, 0, false, hasClip(text) ? 'offline' : 'novoice');
  const u = me.u = new SpeechSynthesisUtterance(text);                  // keeping u stops some phones from dropping it halfway
  u.voice = voice; u.lang = voice.lang; u.rate = .85; u.onend = u.onerror = () => end(true);
  me.id = setTimeout(() => { if (now === me) { S.cancel(); end(true); } }, 4000 + text.length * 160);   // a voice that never says it has finished
  if (again) setTimeout(() => { if (now === me) S.speak(u); }, 80); else S.speak(u);
}
