"""Bèt Kwizz — chants d'oiseaux depuis xeno-canto -> data/g/sons-oiseaux.json
{id: [[url_mp3, auteur, licence, numéro XC, type, pays, durée_s], ...]} (3 meilleurs enregistrements).
- Si la variable d'environnement XC_KEY existe (clé API xeno-canto, secret GitHub), on interroge l'API v3
  et on garde les enregistrements de qualité A/B, chants d'abord, Guyane puis pays voisins.
- Sinon, on passe par le miroir GBIF de xeno-canto (pas de note de qualité : chants d'abord,
  Guyane puis pays voisins, durée 10-90 s privilégiée, enregistrements récents)."""
import csv, json, time, urllib.request, urllib.parse, re, sys, os

XC_KEY = os.environ.get('XC_KEY', '').strip()
GBIF_XC = 'b1047888-ae52-4179-9dd5-5448ea342a24'
PAYS = ['GF', 'SR', 'GY', 'BR', 'VE']
PAYS_XC = {'French Guiana': 'GF', 'Suriname': 'SR', 'Guyana': 'GY', 'Brazil': 'BR', 'Venezuela': 'VE'}

def get(url):
    for k in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'BetKwizz/1.0 (github.com/nicolasburnel/bet-kwizz)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                time.sleep(0.4)
                return json.load(r)
        except Exception as e:
            print('retry', url, e, file=sys.stderr); time.sleep(5 * (k + 1))
    return {}

def lic(u):
    m = re.search(r'licenses/([a-z-]+)/', u or '')
    return 'cc-' + m.group(1) if m else ''

def score(c):
    s = 0
    s += {'A': 40, 'B': 25, 'C': 5}.get(c.get('q', ''), 10)
    t = (c['type'] or '').lower()
    s += 30 if 'song' in t else (8 if 'call' in t else 0)
    s += {'GF': 25, 'SR': 15, 'GY': 15, 'BR': 8, 'VE': 6}.get(c['pays'], 0)
    d = c['dur'] or 0
    s += 12 if 12 <= d <= 75 else (5 if 6 <= d <= 120 else -10)
    s += min(8, max(0, (c.get('an') or 2000) - 2010) / 2)
    return s

def via_xc(nom):
    cands = []
    for page in (1, 2):
        q = f'sp:"{nom}" grp:birds'
        j = get('https://xeno-canto.org/api/3/recordings?' + urllib.parse.urlencode({'query': q, 'key': XC_KEY, 'page': page, 'per_page': 500}))
        for x in j.get('recordings') or []:
            if 'nd' in (x.get('lic') or ''): continue
            m = re.match(r'(\d+):(\d+)', x.get('length') or '')
            d = int(m.group(1)) * 60 + int(m.group(2)) if m else 0
            cands.append(dict(url=x.get('file'), by=x.get('rec'), lic=lic(x.get('lic')), xc=x.get('id'), type=x.get('type', ''),
                              pays=PAYS_XC.get(x.get('cnt'), x.get('cnt', '')[:2]), dur=d, q=x.get('q', ''),
                              an=int((x.get('date') or '0')[:4] or 0)))
        if int(j.get('numPages') or 1) <= page: break
    return cands

def via_gbif(nom):
    cands = []
    for pays in PAYS:
        j = get('https://api.gbif.org/v1/occurrence/search?' + urllib.parse.urlencode(
            {'datasetKey': GBIF_XC, 'scientificName': nom, 'country': pays, 'limit': 150, 'mediaType': 'Sound'}))
        for o in j.get('results') or []:
            for m in o.get('media') or []:
                if m.get('type') != 'Sound' or not m.get('identifier'): continue
                l = lic(m.get('license'))
                if '-nd' in l: continue
                d = re.match(r'(\d+)', m.get('description') or '')
                cands.append(dict(url=m['identifier'], by=o.get('recordedBy') or m.get('creator'), lic=l,
                                  xc=(o.get('catalogNumber') or '').replace('XC', ''), type=o.get('behavior') or '',
                                  pays=pays, dur=int(d.group(1)) if d else 0, an=o.get('year') or 0))
        if len([c for c in cands if 'song' in c['type'].lower()]) >= 6: break
    return cands

rows = [r for r in csv.DictReader(open('data/especes.csv', encoding='utf-8')) if r['groupe'] == 'oiseaux']
out = {}
for r in rows:
    try:
        cands = via_xc(r['nom']) if XC_KEY else via_gbif(r['nom'])
    except Exception as e:
        print('ERREUR', r['nom'], e, file=sys.stderr); cands = []
    cands.sort(key=score, reverse=True)
    best, seen = [], set()
    for c in cands:
        if c['by'] in seen and len(cands) > 3: continue  # varier les enregistreurs
        seen.add(c['by']); best.append([c['url'], c['by'], c['lic'], c['xc'], c['type'], c['pays'], c['dur']])
        if len(best) == 3: break
    if best: out[r['id']] = best
    print(r['nom'], len(cands), 'enregistrements ->', len(best), flush=True)
os.makedirs('data/g', exist_ok=True)
json.dump(out, open('data/g/sons-oiseaux.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('==', len(out), '/', len(rows), 'oiseaux avec chant')
