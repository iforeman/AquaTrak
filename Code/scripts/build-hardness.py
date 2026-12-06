#!/usr/bin/env python3
"""23-issues-04: GH (dH) and KH ranges for every Aquadex fish and invertebrate that lacks them.

GH comes from FishBase / SeaLifeBase (stocks.dHMin/dHMax dumps, newest release at
huggingface.co/datasets/cboettig/fishbase): the species' own range, else the median range of its genus.
No public database records KH per species, so KH is estimated from the species' pH range (the carbonate
buffer that holds that pH), never above its GH max; marked "estimate". Seawater species get the reef-standard GH
(345-375 dGH: calcium 400-450 and magnesium 1250-1350 mg/l) and keep their own KH.

Usage: python3 -I scripts/build-hardness.py <dir with species.csv stocks.csv slb_species.csv slb_stocks.csv,
       and synonyms.csv slb_synonyms.csv (optional, for renamed species)>
Writes src/data/aquadex/hardness.json and src/data/aquadex/hardness-list.md (the list).
"""
import csv, json, re, sys, statistics, os, hashlib
csv.field_size_limit(10**9)
SRC = sys.argv[1]
VER = os.environ.get('FISHBASE_VERSION') or (re.search(r'v\d+\.\d+', os.path.abspath(SRC)) or [None])[0] or 'v24.07'
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def num(x):
    try:
        v = float(x)
        return v if 0 < v < 100 else None
    except (TypeError, ValueError):
        return None

def load(species, stocks, synonyms):
    """(current names -> dH, older names -> dH). FishBase renames species between releases (v25.04 moved 292,
    e.g. Hyphessobrycon eques -> Megalamphodus eques) while the catalogue keeps the names it was written with, so
    a <synonyms> file, when present, maps an old name to its species if it names exactly one."""
    codes = {}
    for r in csv.DictReader(open(f'{SRC}/{species}', encoding='utf-8', errors='replace')):
        codes[f"{r['Genus'].strip().lower()} {r['Species'].strip().lower()}"] = r['SpecCode']
    dh = {}
    for r in csv.DictReader(open(f'{SRC}/{stocks}', encoding='utf-8', errors='replace')):
        a, b = num(r.get('dHMin')), num(r.get('dHMax'))
        if a is not None and b is not None and a <= b and r['SpecCode'] not in dh:
            dh[r['SpecCode']] = (a, b)
    by_name = {k: dh[c] for k, c in codes.items() if c in dh}
    old = {}
    if os.path.exists(f'{SRC}/{synonyms}'):
        for r in csv.DictReader(open(f'{SRC}/{synonyms}', encoding='utf-8', errors='replace')):
            k = f"{(r['SynGenus'] or '').strip().lower()} {(r['SynSpecies'] or '').strip().lower()}"
            if r.get('Status') == 'synonym' and k not in codes:
                old.setdefault(k, set()).add(r['SpecCode'])
    old = {k: dh[next(iter(c))] for k, c in old.items() if len(c) == 1 and next(iter(c)) in dh}
    return by_name, old

FB, FB_OLD = load('species.csv', 'stocks.csv', 'synonyms.csv')
SLB, SLB_OLD = load('slb_species.csv', 'slb_stocks.csv', 'slb_synonyms.csv')
genus = {}
for db in (FB, SLB):
    for k, v in db.items():
        genus.setdefault(k.split()[0], []).append(v)
GENUS = {g: (statistics.median(a for a, _ in l), statistics.median(b for _, b in l)) for g, l in genus.items() if len(l) >= 2}

def key(sci):
    return ' '.join(re.sub(r'[^a-z ]', ' ', (sci or '').lower()).split()[:2])

GUIDE = {
    'neocaridina': (4, 12, 2, 8), 'caridina': (6, 12, 2, 8), 'atyopsis': (6, 15, 3, 10), 'atya': (6, 15, 3, 10),
    'palaemonetes': (6, 15, 3, 10), 'macrobrachium': (6, 15, 3, 10), 'cambarellus': (6, 18, 3, 12),
    'procambarus': (8, 20, 4, 12), 'tylomelania': (4, 12, 3, 8), 'syntripsa': (4, 8, 3, 6),
    'platythelphusa': (10, 20, 10, 18), 'limnopilos': (6, 15, 3, 10), 'geosesarma': (6, 15, 3, 10),
    'metasesarma': (8, 15, 5, 12), 'parathelphusa': (6, 15, 3, 10), 'ptychognathus': (8, 15, 5, 12),
    'lepidothelphusa': (6, 15, 3, 10), 'uca': (10, 20, 8, 15),
}
SOFT_CARIDINA = {'caridina cantonensis': (4, 6, 0, 2), 'caridina cf': (4, 6, 0, 2), 'caridina mariae': (4, 8, 0, 4),
                 'caridina serrata': (4, 8, 0, 4), 'caridina dennerli': (3, 6, 2, 4)}
SNAILS = {'pomacea', 'anentome', 'neritina', 'clithon', 'vittina', 'septaria', 'melanoides', 'physella', 'planorbarius',
          'planorbella', 'marisa', 'lymnaea', 'cipangopaludina', 'faunus', 'ampullaceana'}

def guide_for(sci):
    k = key(sci)
    if k in SOFT_CARIDINA: return SOFT_CARIDINA[k]
    g = k.split()[0] if k else ''
    if g in SNAILS: return (8, 18, 5, 12)
    return GUIDE.get(g)

def gh_for(sci):
    k = key(sci)
    if k in FB: return FB[k], 'fishbase'
    if k in SLB: return SLB[k], 'sealifebase'
    if k in FB_OLD: return FB_OLD[k], 'fishbase'
    if k in SLB_OLD: return SLB_OLD[k], 'sealifebase'
    g = k.split()[0] if k else ''
    if g in GENUS: return GENUS[g], 'genus'
    return None, None

def kh_estimate(ph_min, ph_max, gh_max):
    """KH that holds the pH range: soft-acid 0-4, neutral 3-8, hard-alkaline 8-15+."""
    if ph_min is None or ph_max is None: return None
    lo = 0 if ph_min < 6.5 else 2 if ph_min < 7.0 else 4 if ph_min < 7.5 else 8
    hi = 3 if ph_max <= 6.5 else 6 if ph_max <= 7.0 else 10 if ph_max <= 7.5 else 14 if ph_max <= 8.2 else 18
    if gh_max is not None: hi = max(lo + 1, min(hi, round(gh_max)))
    return (lo, hi)

def gh_estimate(ph_min, ph_max):
    if ph_min is None or ph_max is None: return None
    lo = 1 if ph_min < 6.5 else 4 if ph_min < 7.0 else 8 if ph_min < 7.5 else 10
    hi = 8 if ph_max <= 6.5 else 12 if ph_max <= 7.0 else 18 if ph_max <= 7.5 else 25
    return (lo, hi)

out, rows = {}, []
def add(slug, name, sci, kind, ph_min, ph_max, gh0, kh0, marine=False):
    rec = {}
    guide = None if gh0 or marine else guide_for(sci)
    if gh0: gh, ghs = gh0, 'own'
    elif marine: gh, ghs = (345, 375), 'reef standard'
    elif guide: gh, ghs = guide[:2], 'keeping guide'
    else:
        gh, ghs = gh_for(sci)
        if gh is None:
            gh, ghs = gh_estimate(ph_min, ph_max), 'estimate'
    if kh0: kh, khs = kh0, 'own'
    elif guide: kh, khs = guide[2:], 'keeping guide'
    elif marine: kh, khs = (7, 12), 'reef standard'
    else: kh, khs = kh_estimate(ph_min, ph_max, gh[1] if gh else None), 'estimate'
    if gh and ghs != 'own': rec.update(ghMin=round(gh[0], 1), ghMax=round(gh[1], 1), ghSource=ghs)
    if kh and khs != 'own': rec.update(khMin=kh[0], khMax=kh[1], khSource=khs)
    if rec: out[slug] = rec
    rows.append((kind, name, sci, gh0 is None, kh0 is None, gh, ghs, kh, khs))

sys.path.insert(0, APP)
fish = json.load(open(f'{APP}/src/data/vendor/fish.json'))
for f in fish:
    if f.get('isJoke'): continue
    kind = 'Invertebrate' if str(f.get('group', '')).startswith('invert') else 'Fish'
    add(f['name'], f['name'], f.get('scientificName'), kind, f.get('phMin'), f.get('phMax'), None, None,
        marine=(f.get('phMin') or 0) >= 8.1)
for i in json.load(open(f'{APP}/src/data/aquadex/invertebrates.json')):
    gh0 = (i['ghMin'], i['ghMax']) if i['ghMin'] is not None and i['ghMax'] is not None else None
    kh0 = (i['khMin'], i['khMax']) if i['khMin'] is not None and i['khMax'] is not None else None
    if gh0 and kh0: continue
    add('aquadex:' + i['slug'], i['commonName'], i['scientificName'], 'Invertebrate (AquaDex)',
        i['phMin'], i['phMax'], gh0, kh0, marine=i['waterTypes'] == ['Seawater'])

def sha(*paths):
    h = hashlib.sha256()
    for p in paths: h.update(open(p, 'rb').read())
    return h.hexdigest()[:16]
INPUTS = dict(catalogue=sha(f'{APP}/src/data/vendor/fish.json', f'{APP}/src/data/aquadex/invertebrates.json'),
              rules=sha(os.path.abspath(__file__)), release=VER)

json.dump(dict(inputs=INPUTS, source=f'FishBase / SeaLifeBase {VER} dH ranges (huggingface.co/datasets/cboettig/fishbase); KH estimated from pH'
                      '; seawater GH from reef-standard calcium 400-450 and magnesium 1250-1350 mg/l',
               species=out), open(f'{APP}/src/data/aquadex/hardness.json', 'w'), indent=0, sort_keys=True)

fmt = lambda r: f'{r[0]:g}–{r[1]:g}' if r else '—'
from collections import Counter
c = Counter((k, gs) for k, *_, gs, _, _ in [(r[0], r[6], 0, 0) for r in rows])
md = ['# 23-issues-04 — Fish and invertebrates without KH / GH (dH)', '',
      f'{len(rows)} Aquadex fish and invertebrates had no GH or no KH before 23-issues-04 '
      f'({sum(1 for r in rows if r[0]=="Fish")} fish, {sum(1 for r in rows if r[0]!="Fish")} invertebrates).', '',
      '| GH source | count |', '|---|---|'] + [f'| {k[0]} · {k[1]} | {v} |' for k, v in sorted(c.items())] + ['',
      'Sources: FishBase / SeaLifeBase `stocks` dH ranges (the species, else its genus median). No database records KH '
      'per species, so KH is estimated from the pH range (soft-acid 0–4, neutral 3–8, hard-alkaline 8–15+), capped at '
      'the GH max. Seawater species: GH 345–375 dGH, worked out from reef-standard calcium (400–450 mg/l) and magnesium (1250–1350 mg/l).', '',
      '| Kind | Name | Scientific name | GH (°dH) | GH source | KH (°dKH) | KH source |', '|---|---|---|---|---|---|---|']
for kind, name, sci, _, _, gh, ghs, kh, khs in sorted(rows):
    md.append(f'| {kind} | {name} | *{sci}* | {fmt(gh)} | {ghs} | {fmt(kh)} | {khs} |')
open(f'{APP}/src/data/aquadex/hardness-list.md', 'w').write('\n'.join(md) + '\n')
print(len(rows), 'rows;', dict(c))
