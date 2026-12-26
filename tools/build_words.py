#!/usr/bin/env python3
"""Builds docs/words.json for zanyWord from Princeton WordNet 3.0.

  pip install wordfreq ; npm i wordnet-db naughty-words   (inside tools/)
  python3 tools/build_words.py

Output: {"cats":[...], "starters": how many easy words are hand-written, "easy":[[word, catIndex, clue]...], "medium":[...], "hard":[...]}
Edit tools/remove.txt (one word per line) to take a word out, or tools/add.txt
(difficulty|word|Category|clue) to add your own, then run this again.
"""
import json, re, sys, os
from wordfreq import zipf_frequency as zf
HERE = os.path.dirname(os.path.abspath(__file__))
NM = os.environ.get('NODE_MODULES', os.path.join(HERE, 'node_modules'))
D = os.path.join(NM, 'wordnet-db', 'dict')

syn = {}
for line in open(f'{D}/data.noun', encoding='latin-1'):
    if line.startswith(' '): continue
    head, gloss = line.split(' | ', 1)
    p = head.split()
    n = int(p[3], 16); words = [p[4 + 2*i] for i in range(n)]
    k = 4 + 2*n; pc = int(p[k]); hyp = []
    for i in range(pc):
        s, o, pos = p[k+1+4*i:k+4+4*i]
        if s in ('@', '@i') and pos == 'n': hyp.append(o)
    syn[p[0]] = (int(p[1]), words, hyp, gloss.strip())
counts = {}
for line in open(f'{D}/index.sense', encoding='latin-1'):
    key, off, num, tag = line.split()
    w, rest = key.split('%')
    counts.setdefault(w, []).append((int(tag), rest[0], int(num), off))

def ancestors(o, seen=None):
    seen = set() if seen is None else seen
    for h in syn[o][2]:
        if h not in seen: seen.add(h); ancestors(h, seen)
    return seen
def anc_words(o): return {w.lower() for a in ancestors(o) | {o} for w in syn[a][1]}

RULES = [  # first match wins: (category, any of these ancestor words)
 ('Musical instrument', {'musical_instrument'}), ('Vehicle', {'vehicle'}), ('Clothing', {'clothing', 'footwear', 'headdress'}),
 ('Furniture', {'furniture'}), ('Toy or game', {'plaything', 'game', 'sport'}), ('Building', {'building', 'edifice'}),
 ('Kitchen item', {'kitchen_utensil', 'cookware', 'tableware', 'kitchen_appliance', 'cutlery', 'crockery'}),
 ('Tool or machine', {'tool', 'machine', 'device', 'implement'}),
 ('Bird', {'bird'}), ('Fish or sea life', {'fish', 'crustacean', 'mollusk', 'aquatic_mammal', 'coelenterate', 'echinoderm'}),
 ('Insect or bug', {'insect', 'arachnid'}), ('Fruit', {'edible_fruit'}), ('Vegetable', {'vegetable'}),
 ('Job', {'worker', 'professional', 'entertainer', 'athlete', 'creator', 'scientist', 'educator', 'health_professional', 'skilled_worker'}),
 ('Shape', {'shape'}), ('Weather', {'weather', 'atmospheric_phenomenon', 'storm'}), ('Colour', {'color', 'chromatic_color'}),
 ('Body part', {'body_part'}), ('Science', {'science', 'natural_science'}), ('School', {'school', 'educational_institution'})]
LEX = {5: 'Animal', 13: 'Food or drink', 20: 'Plant', 6: 'Thing', 17: 'In nature', 27: 'Material', 19: 'In nature'}
BADANC = {'weapon', 'weaponry', 'drug', 'medicine', 'alcohol', 'alcoholic_drink', 'intoxicant', 'tobacco', 'sex_organ', 'reproductive_organ',
 'explosive', 'ammunition', 'criminal', 'wrongdoer', 'undergarment', 'body_waste', 'place_of_worship', 'gambling', 'gambling_game',
 'contraceptive', 'poison', 'unit_of_measurement', 'instrument_of_punishment', 'excreta', 'military_vehicle', 'warship', 'serviceman', 'military_personnel',
 'correctional_institution', 'religious_person', 'clergyman', 'spiritual_leader', 'burial_garment', 'grave', 'taxonomic_group', 'surgical_instrument','torso','lower_body'}
BADDEF = re.compile(r"\b(sex\w*|genital\w*|kill\w*|murder\w*|death|dead|corpse\w*|drunk\w*|alcohol\w*|liquor|wine|beer|whiske?y|vodka|rum|gin|brandy|narcotic\w*|drug\w*|opium|cannabis|tobacco|cigar\w*|smok\w*|gun\w*|weapon\w*|bomb\w*|explo\w*|slave\w*|prostitut\w*|prison\w*|execut\w*|tortur\w*|breast\w*|penis|vagina\w*|anus|anal|urin\w*|feces|faeces|excre\w*|buttock\w*|nude|naked|god|gods|christ\w*|jesus|jew\w*|muslim\w*|islam\w*|hindu\w*|buddh\w*|church\w*|priest\w*|relig\w*|worship\w*|offensive|derogatory|slang|obscene|vulgar|contracept\w*|pregnan\w*|menstrua\w*|negro\w*|black person|gambl\w*|casino|bet|bets|betting|coffin|burial|blood|suicid\w*|wound\w*|disease\w*|poison\w*|war|military|soldiers?|artillery|ammunition|toilet|vomit\w*|abort\w*|semen|womb|uter\w*|testic\w*|pubic|erotic\w*|intoxic\w*|hang\w*)\b", re.I)
nw = json.load(open(f'{NM}/naughty-words/en.json'))
BAD = {w.lower() for w in nw}
def lines(f):
    p = os.path.join(HERE, f)
    return [l.strip() for l in open(p, encoding='utf8') if l.strip() and not l.startswith('#')] if os.path.exists(p) else []
REMOVE = set(lines('remove.txt'))

def clean(g):
    g = g.split('; "')[0].split(' "')[0]
    g = re.sub(r'^\([^)]*\)\s*', '', g); g = re.sub(r'\s*\([^)]*\)', '', g)
    g = g.split(';')[0].strip(' ,;:.').replace('`', "'")
    return re.sub(r'\s+', ' ', g)
UK = {'color': 'colour', 'center': 'centre', 'gray': 'grey', 'fiber': 'fibre', 'flavor': 'flavour', 'odor': 'odour', 'plow': 'plough',
      'traveling': 'travelling', 'harbor': 'harbour', 'favorite': 'favourite', 'meter': 'metre', 'jewelry': 'jewellery', 'gasses': 'gases', 'airplane': 'aeroplane'}
def british(g):
    for a, b in UK.items(): g = re.sub(rf'\b{a}', b, g)
    return g
SHAPES = {'angle', 'bubble', 'cube', 'curve', 'square', 'crescent', 'cylinder', 'sphere', 'equilateral', 'hexagon', 'octagon', 'ovoid', 'polygon',
          'rectangle', 'teardrop', 'tesseract', 'wedge', 'whorl', 'quadrangle', 'vortex', 'pentagon'}
def leaks(w, g):
    if any(w.startswith(x) or w.endswith(x) or w.startswith(x.rstrip('s')) for x in re.findall(r'[a-z]{4,}', g.lower())): return True
    stem = w[:max(4, len(w) - 3)] if len(w) > 4 else w
    return stem in g.lower().replace('-', '').replace(' ', '') if len(w) > 4 else bool(re.search(rf'\b{w}', g.lower()))

# Rare material names are mostly chemistry jargon, so only these are kept.
MATERIALS = set('''agate alabaster amethyst antifreeze brownstone butane charcoal compost cornstarch detergent driftwood epoxy fertiliser fibreglass firewood helium hyacinth icicle iodine kerosene krypton linoleum lipstick magma malachite moonstone mouthwash nectar neon nickel obsidian onyx opal parchment pumice putty rainwater rhinestone sandpaper sawdust seawater sheepskin sourdough suede topsoil tungsten turpentine wicker zirconium'''.split())
US = set('''armor harbor color flavor humor odor parlor vapor center theater fiber caliper gray pajama mustache plow aluminum sulfur jewelry airplane tire donut omelet yogurt fertilizer fiberglass woolen draftsman licorice'''.split())
cats, out, seen, clues = [], {'easy': [], 'medium': [], 'hard': []}, set(), set()
def put(d, w, c, g):
    if c not in cats: cats.append(c)
    out[d].append([w, cats.index(c), g[0].upper() + g[1:]]); seen.add(w); clues.add(g.lower())
for l in lines('add.txt'):
    d, w, c, g = l.split('|'); put(d, w.lower(), c, g)
starters = len(out['easy'])
for w, ss in sorted(counts.items()):
    if not re.fullmatch(r'[a-z]{4,11}', w) or w in REMOVE or w in BAD or w in seen or w in US: continue
    if len(set(w)) < 3: continue
    f = zf(w, 'en')
    if f < 2.35: continue
    nouns = sorted((s for s in ss if s[1] == '1'), key=lambda s: s[2])
    if not nouns: continue
    top = nouns[0]; total = sum(s[0] for s in ss)
    if total and top[0] / total < .5: continue           # the clue must be the usual meaning
    if not total and len(ss) > 2: continue
    lex, words, _, gloss = syn[top[3]]
    if w not in words: continue                            # skip names with capitals
    if w not in seen and w.endswith('s') and not w.endswith('ss') and zf(w[:-1], 'en') > f and w[:-1] in counts: continue
    a = anc_words(top[3])
    if a & BADANC: continue
    cat = next((c for c, k in RULES if a & k), None)
    if cat == 'Job' and lex != 18 or cat == 'Toy or game' and lex not in (4, 6): cat = None
    cat = cat or LEX.get(lex)
    if not cat: continue
    g = clean(gloss)
    if not 12 <= len(g) <= 88 or BADDEF.search(gloss) or leaks(w, g): continue
    if british(g).lower() in clues: continue             # two words with one clue would be unfair
    if cat == 'Shape' and w not in SHAPES: cat = 'In nature' if lex in (17, 19) else 'Thing'
    g = british(g)
    d = 'easy' if f >= 4.0 and len(w) <= 7 else 'medium' if f >= 3.3 else 'hard'
    if d == 'hard' and cat == 'Material' and w not in MATERIALS: continue
    put(d, w, cat, g)
out = {'cats': cats, 'starters': starters, **out}
json.dump(out, open(os.path.join(HERE, '..', 'docs', 'words.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(starters, {k: len(v) for k, v in out.items() if k != 'starters'}, file=sys.stderr)
