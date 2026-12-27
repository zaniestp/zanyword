#!/usr/bin/env python3
"""Makes docs/words.json, the game's word list, from tools/words.txt.

Edit tools/words.txt, then run:
  python3 tools/build_words.py
  python3 tools/build_voice.py --model FOLDER     (Emma's recordings; see the top of that file)
"""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
out, seen, meanings, errors = {'cats': ["Fruit", "Animal", "Insect or bug", "Fish or sea life", "Bird", "Food or drink", "Vegetable", "Weather", "In nature", "Plant", "Job", "Vehicle", "Musical instrument", "Clothing", "Furniture", "Kitchen item", "Tool or machine", "School", "Toy or game", "Shape", "Colour", "Body part", "Building", "Thing", "Science", "Material"],
    'starters': 0, 'easy': [], 'medium': [], 'hard': []}, set(), set(), []
start, rest = [], {'easy': [], 'medium': [], 'hard': []}
for n, line in enumerate((ROOT / 'tools/words.txt').read_text(encoding='utf8').splitlines(), 1):
    if not line.strip() or line[0] == '#': continue
    p = [x.strip() for x in line.split('|')]
    def bad(why): errors.append(f'line {n}: {why}: {line}')
    if len(p) != 4: bad('needs level|word|Category|meaning'); continue
    level, word, cat, meaning = p
    if level not in ('start', *rest): bad('level must be start, easy, medium or hard'); continue
    if cat not in out['cats']: bad('unknown category'); continue
    if not re.fullmatch('[a-z]{3,12}', word): bad('a word is 3 to 12 letters, a to z')
    if word in seen: bad('word is listed twice')
    if meaning.lower() in meanings: bad('another word has the same meaning')
    if not 5 < len(meaning) < 92: bad('a meaning is 6 to 91 characters')
    if re.search(rf'\b{word}\b', meaning, re.I): bad('the meaning gives the word away')
    seen.add(word); meanings.add(meaning.lower())
    (start if level == 'start' else rest[level]).append([word, out['cats'].index(cat), meaning])
if errors: sys.exit('\n'.join(errors))
out['starters'] = len(start); out.update(rest); out['easy'] = start + rest['easy']
(ROOT / 'docs/words.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print(len(start), 'starters,', ', '.join(f'{len(out[k])} {k}' for k in rest))
