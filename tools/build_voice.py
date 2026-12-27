#!/usr/bin/env python3
"""Makes Emma's recordings: every word and every clue in docs/words.json, as small MP3 files in docs/voice/.

Only clips that are new or whose pronunciation changed are made, so running it again is quick.
Clips for words and clues that no longer exist are deleted.

Needs: pip install kokoro-onnx soundfile, ffmpeg, and these two files in the folder given with --model
  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
  https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
Run:   python3 tools/build_voice.py --model FOLDER
"""
import argparse, json, re, subprocess, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent
OUT, LOG, TAKES = ROOT / 'docs/voice', ROOT / 'tools/voice.json', ROOT / 'tools/takes.json'
VOICE, RATE = 'bf_emma', '40k'
LEAD = 'hˈiə ɪz ðə nˈɛkst wˈɜːd fɔː jˈuː. '      # "Here is the next word for you."
TAIL = ' ðˈat wɒz ðə wˈɜːd.'                               # "That was the word."
SPEED = [.84, .9, .78, .84, .9]                          # takes 3 and 4 add TAIL. tools/takes.json says which take was clearest
# clues the voice tool would misread, as (what's written, what it's given). The game still shows what's written.
SAY = [('The PIE', 'The P I E'), ('the ECP', 'the E C P'), ('Coaches use', 'Coaches yooz'), ('butcher uses', 'butcher yoozes'), ('camera uses', 'camera yoozes'), ('Wind it up', 'Wined it up')]
VOWELS = 'aɑæɐeɛəɜiɪoɔuʊʌɒᵻ'

def clip_name(text):
    """The same sum as clipName() in docs/speak.js. Clues are filed by their own text, so a race never gives the answer away."""
    m = 0xFFFFFFFF; a, b = 0xDEADBEEF, 0x41C6CE57
    for ch in text.encode('utf-16-le')[::2]:
        a = ((a ^ ch) * 2654435761) & m; b = ((b ^ ch) * 1597334677) & m
    a = (((a ^ (a >> 16)) * 2246822507) ^ ((b ^ (b >> 13)) * 3266489909)) & m
    b = (((b ^ (b >> 16)) * 2246822507) ^ ((a ^ (a >> 13)) * 3266489909)) & m
    return f'{b:08x}{a:08x}'
def plain(p): return re.sub('[ˈˌ]', '', p)
def tidy(p):
    """Dictionary phonetics -> the way Kokoro writes them (stress mark right before the vowel)."""
    p = p.strip('/').replace('æ', 'a').replace('r', 'ɹ').replace('g', 'ɡ').replace('.', '')
    return re.sub(f'([ˈˌ])([^{VOWELS}ˈˌ]*)', r'\2\1', p)
def jobs():
    w = json.loads((ROOT / 'docs/words.json').read_text())
    for d in ('easy', 'medium', 'hard'):
        for word, c, clue in w[d]:
            yield word, word.capitalize() + '.'
            said = clue
            for a, b in SAY: said = said.replace(a, b)
            yield f"{w['cats'][c]}. {clue}", re.sub(r'\s+--\s+', ', ', f"{w['cats'][c]}. {said}").rstrip('.') + '.'
class Say:
    def __init__(self, folder):
        from kokoro_onnx import Kokoro
        self.k = Kokoro(str(Path(folder) / 'kokoro-v1.0.onnx'), str(Path(folder) / 'voices-v1.0.bin')); self.fix = {}
        for line in (ROOT / 'tools/pronounce.txt').read_text(encoding='utf8').splitlines():
            if line.strip() and line[0] != '#':
                w, p = line.split(None, 1); self.fix[plain(self.raw(w))] = tidy(p.strip())
    def raw(self, text): return self.k.tokenizer.phonemize(text, 'en-gb').strip()
    def phonemes(self, text):
        def one(m):
            t = m[0]; k = plain(t)
            if k in self.fix: return self.fix[k]
            if k.endswith('ɹ') and k[:-1] in self.fix: return self.fix[k[:-1]] + 'ɹ'      # "after a": the r is heard
            return t
        return re.sub(r'[^\s.,;:!?"()“”—…]+', one, self.raw(text))
    def make(self, ph, speed):
        a, sr = self.k.create(ph, voice=VOICE, speed=speed, lang='en-gb', is_phonemes=True); return np.asarray(a, np.float32).reshape(-1), sr
    def sound(self, ph, take=None):
        """take: None for a clue, or which take of a single word. A word on its own starts with a stray noise,
        so it's said between LEAD and TAIL, which are then cut off at the pauses."""
        if take is None: a, sr = self.make(ph, .9)
        else:
            sp = SPEED[take]; a, sr = self.make(LEAD + ph + (TAIL if take > 2 else ''), sp); n = int(.005 * sr); runs = []; i = 0
            quiet = [np.sqrt(np.mean(a[i:i + n] ** 2)) < .01 for i in range(0, len(a) - n, n)]
            while i < len(quiet):
                j = i
                while j < len(quiet) and quiet[j]: j += 1
                if j > i: runs.append((j - i, i, j))
                i = max(j, i + 1)
            one = max(r for r in runs if r[2] > 270 / sp and r[1] < 350 / sp); assert one[0] >= 16, f'no clear pause before {ph}'
            two = max(r for r in runs if one[2] + 40 < r[1] and r[2] < len(quiet) - 100) if take > 2 else None
            a = a[int((one[2] * .005 - .05) * sr):int((two[1] * .005 + .03) * sr) if two else None]
        on = np.where(np.abs(a) > .01)[0]; a = a[max(0, on[0] - int(.04 * sr)):on[-1] + int(.06 * sr)].copy()
        n = min(len(a), int(.04 * sr)); a[-n:] *= np.linspace(1, 0, n)
        loud = np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)); return a * min(.12 / loud, .95 / np.abs(a).max()), sr
def mp3(a, sr, path):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', RATE, str(path)], input=a.astype(np.float32).tobytes(), check=True)

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--model', default='.'); a = p.parse_args()
    say, log = Say(a.model), json.loads(LOG.read_text()) if LOG.exists() else {}
    takes = json.loads(TAKES.read_text()) if TAKES.exists() else {}
    OUT.mkdir(exist_ok=True); keep = {}; todo = []
    for key, text in jobs():
        n, ph = clip_name(key), say.phonemes(text); take = None if '. ' in key else takes.get(key, 0)
        if n in keep: assert keep[n][0] == key, f'two texts share a file: {key}'
        mark = ph if take is None else f'word {take} {ph}'; keep[n] = (key, ph, take, mark)
        if log.get(n, [''])[0] != mark or not (OUT / f'{n}.mp3').exists(): todo.append(n)
    for f in OUT.glob('*.mp3'):
        if f.stem not in keep: f.unlink(); log.pop(f.stem, None)
    print(f'{len(keep)} clips, {len(todo)} to make', flush=True)
    for i, n in enumerate(todo):
        _, ph, take, mark = keep[n]; mp3(*say.sound(ph, take), OUT / f'{n}.mp3'); log[n] = [mark]
        if i % 50 == 49 or i == len(todo) - 1: LOG.write_text(json.dumps(log, ensure_ascii=False, indent=0, sort_keys=True)); print(i + 1, flush=True)
