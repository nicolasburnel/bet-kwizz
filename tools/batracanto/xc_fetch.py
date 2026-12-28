"""Batracanto — enregistrements d'anoures sur xeno-canto (API v3, clé XC_KEY), Guyane puis pays voisins.
Pour chaque espèce de la liste amphibiens de Bèt Kwizz : jusqu'à MAX enregistrements, Guyane d'abord.
On ne garde pas l'audio : seulement les empreintes BirdNET (xc/emb/<xc>.npz) et la table xc/xc.csv."""
import csv, json, os, re, sys, time, urllib.request, urllib.parse, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from bn_embed import load, windows, Embedder
KEY = os.environ['XC_KEY'].strip()
MAX = int(os.environ.get('XC_MAX', '25'))
PAYS = {'French Guiana': 0, 'Suriname': 1, 'Guyana': 1, 'Brazil': 2, 'Venezuela': 3}
os.makedirs('xc/emb', exist_ok=True); os.makedirs('/tmp/xca', exist_ok=True)

def get(url, raw=False):
    for k in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Batracanto/0.1 (github.com/nicolasburnel)'})
            with urllib.request.urlopen(req, timeout=90) as r:
                time.sleep(0.3); return r.read() if raw else json.load(r)
        except Exception as e:
            print('retry', k, e, file=sys.stderr); time.sleep(4 * (k + 1))
    return None

rows = [r for r in csv.DictReader(open('data/especes.csv', encoding='utf-8')) if r['groupe'] == 'amphibiens' and r['famille'] not in ('Siphonopidae', 'Caeciliidae', 'Typhlonectidae', 'Rhinatrematidae')]
emb = Embedder('/tmp/bn', threads=4)
out = []
for r in rows:
    noms = [r['nom']] + [a.strip() for a in re.split(r'[;,/]', r.get('alt') or '') if re.match(r'^[A-Z][a-z]+ [a-z]+$', a.strip())]
    cands, seen = [], set()
    for nom in noms:
        if ' sp' in nom: continue
        j = get('https://xeno-canto.org/api/3/recordings?' + urllib.parse.urlencode({'query': f'sp:"{nom}" grp:frogs', 'key': KEY, 'per_page': 500})) or {}
        for x in j.get('recordings') or []:
            if x['id'] in seen or x.get('cnt') not in PAYS: continue
            seen.add(x['id']); cands.append(x)
    cands.sort(key=lambda x: (PAYS[x['cnt']], {'A': 0, 'B': 1, 'C': 2}.get(x.get('q'), 3)))
    n = 0
    for x in cands[:MAX]:
        f = f"/tmp/xca/{x['id']}"
        try:
            dat = get(x['file'], raw=True)
            if not dat: continue
            open(f, 'wb').write(dat)
            y = load(f)
            y = y[:48000 * 180]                       # 3 min au plus par enregistrement
            X, t = windows(y)
            E = emb(X); rms = np.sqrt((X ** 2).mean(1))
            np.savez_compressed(f"xc/emb/{x['id']}.npz", E=E.astype(np.float16), t=t.astype(np.float32), rms=rms.astype(np.float32))
            out.append(dict(xc=x['id'], id=r['id'], nom_xc=f"{x.get('gen')} {x.get('sp')}", pays=x.get('cnt'), loc=x.get('loc'),
                            lat=x.get('lat'), lon=x.get('lon') or x.get('lng'), date=x.get('date'), time=x.get('time'),
                            type=x.get('type'), q=x.get('q'), auteur=x.get('rec'), licence=x.get('lic'),
                            autres=x.get('also'), url=f"https://xeno-canto.org/{x['id']}", n_fen=len(X)))
            n += 1
        except Exception as e:
            print('ERREUR', x['id'], e, file=sys.stderr)
        finally:
            if os.path.exists(f): os.remove(f)
    print(r['nom'], len(cands), 'trouvés,', n, 'gardés', flush=True)
with open('xc/xc.csv', 'w', newline='', encoding='utf-8') as fh:
    w = csv.DictWriter(fh, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
print('TOTAL', len(out))
