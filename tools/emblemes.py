"""Bèt Kwizz — photos de présentation des groupes (data/emblemes_src.json -> data/emblemes.json).
Pour chaque groupe : une observation iNat (1re photo) ou une photo iNat précise. On garde l'URL,
l'auteur, la licence et le nom de l'espèce. Les photos sans licence libre sont signalées et ignorées."""
import json, urllib.request, re, time
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa'}
def get(u):
    req = urllib.request.Request(u, headers={'User-Agent': 'BetKwizz/1.0 (github.com/nicolasburnel/bet-kwizz)'})
    with urllib.request.urlopen(req, timeout=60) as r:
        time.sleep(1); return json.load(r)
def clean(a):
    a = re.sub(r'^\(c\)\s*', '', a or '')
    return re.sub(r',?\s*((some|all|no) rights reserved|(certains|tous) droits réservés|aucun droit réservé).*$', '', a, flags=re.I).strip()
src = json.load(open('data/emblemes_src.json')); out = {}
for g, s in src.items():
    try:
        if 'fixe' in s:
            out[g] = dict(s['fixe'], pos=s.get('pos', '50% 50%')); continue
        if 'obs' in s:
            o = get(f"https://api.inaturalist.org/v1/observations/{s['obs']}")['results'][0]
            p = o['photos'][s.get('i', 0)]; sp = (o.get('taxon') or {}).get('name', ''); obs = o['id']
        else:
            p = get(f"https://api.inaturalist.org/v1/photos/{s['photo']}")['results'][0]; sp = s.get('sp', ''); obs = None
            try:
                o = get(f"https://api.inaturalist.org/v1/observations?photo_id={s['photo']}")['results'][0]; sp = sp or (o.get('taxon') or {}).get('name', ''); obs = o['id']
            except Exception: pass
        url = (p.get('url') or '').replace('square', 'large')
        out[g] = {'u': url, 'by': clean(p.get('attribution')), 'lic': p.get('license_code') or '', 'sp': sp, 'obs': obs, 'ok': (p.get('license_code') in OK), 'pos': s.get('pos', '50% 50%'), 'autorise': s.get('autorise', False)}
        print(g, out[g])
    except Exception as e:
        print('ERREUR', g, e)
json.dump(out, open('data/emblemes.json', 'w'), ensure_ascii=False, indent=1)
