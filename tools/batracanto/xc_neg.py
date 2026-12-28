"""Batracanto — exemples « pas de grenouille » : insectes (orthoptères, cigales) et oiseaux de jour de Guyane sur xeno-canto.
Empreintes seulement -> xc/neg/<xc>.npz + xc/neg.csv."""
import csv, os, sys, re, urllib.parse
sys.path.insert(0, os.path.dirname(__file__))
from bn_embed import load, windows, Embedder
from xc_fetch_lib import get, KEY
import numpy as np
os.makedirs('xc/neg', exist_ok=True)
emb = Embedder('/tmp/bn', threads=4)
out = []
for q, nmax in [('grp:grasshoppers cnt:"French Guiana"', 120), ('grp:grasshoppers cnt:Suriname', 40), ('grp:birds cnt:"French Guiana" q:A', 160)]:
    j = get('https://xeno-canto.org/api/3/recordings?' + urllib.parse.urlencode({'query': q, 'key': KEY, 'per_page': 500})) or {}
    recs = j.get('recordings') or []
    if 'birds' in q:   # chants de jour, pour limiter les grenouilles en fond
        recs = [x for x in recs if re.match(r'(0[7-9]|1[0-6]):', x.get('time') or '')]
    for x in recs[:nmax]:
        f = f"/tmp/n{x['id']}"
        try:
            open(f, 'wb').write(get(x['file'], raw=True))
            X, t = windows(load(f)[:48000 * 60])
            np.savez_compressed(f"xc/neg/{x['id']}.npz", E=emb(X).astype(np.float16), rms=np.sqrt((X ** 2).mean(1)).astype(np.float32))
            out.append(dict(xc=x['id'], groupe=x.get('grp'), nom=f"{x.get('gen')} {x.get('sp')}", pays=x.get('cnt'), auteur=x.get('rec'), licence=x.get('lic'), n_fen=len(X)))
        except Exception as e: print('ERREUR', x['id'], e, file=sys.stderr)
        finally:
            if os.path.exists(f): os.remove(f)
    print(q, len(out), flush=True)
with open('xc/neg.csv', 'w', newline='', encoding='utf-8') as fh:
    w = csv.DictWriter(fh, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
