// Read aloud. It only ever speaks when someone taps a speaker icon.
// Uses voices stored on the device, never an online voice, so no text leaves the phone.
const S = globalThis.speechSynthesis;
const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo\b|grandma|grandpa|reed|rocko|sandy|shelley/i;
const LANGS = ['en-sg', 'en-gb', 'en-au', 'en-us'];
let voice = null, now = null;                        // now: the reading in progress
const watchers = new Set();

/** The clearest English voice on this device, or null. */
export function pickVoice(list) {
  const rank = v => { const l = LANGS.indexOf(v.lang.replace('_', '-').toLowerCase()); return (ODD.test(v.name) ? 20 : 0) + (l < 0 ? 6 : l) - (v.default ? 5 : 0); };
  return list.filter(v => /^en([-_]|$)/i.test(v.lang) && v.localService !== false).sort((a, b) => rank(a) - rank(b))[0] || null;
}
function refresh() { voice = S ? pickVoice(S.getVoices()) : null; for (const w of [...watchers]) if (w() === false) watchers.delete(w); }
if (S) { refresh(); S.addEventListener?.('voiceschanged', refresh); }

export const canSpeak = () => !!voice;
export const speaking = () => !!now;
/** Call fn whenever the voices change (some phones load them late). It stops when fn returns false. */
export function onVoices(fn) { watchers.add(fn); }

export function hush() { const n = now; now = null; if (n) { clearTimeout(n.id); S.cancel(); n.done(false); } }
/** Read text aloud, then call done(true). done(false) means it was cut short. */
export function speak(text, done = () => {}) {
  const again = !!now; hush();
  if (!voice || !text) return void done(false);
  const u = new SpeechSynthesisUtterance(text), me = { u, done };       // keeping u stops some phones from dropping it halfway
  u.voice = voice; u.lang = voice.lang; u.rate = .85;
  const end = () => { if (now !== me) return; now = null; clearTimeout(me.id); done(true); };
  u.onend = u.onerror = end;
  me.id = setTimeout(() => { if (now === me) { S.cancel(); end(); } }, 4000 + text.length * 160);   // a voice that never says it has finished
  now = me;
  if (again) setTimeout(() => { if (now === me) S.speak(u); }, 80); else S.speak(u);
}
