"""Bèt Kwizz — candidats pour les photos de présentation : observations de Guyane les plus aimées, photo sous licence libre.
Sortie : cand/candidats.json (lu ensuite pour choisir à l'œil)."""
import json, os, time, urllib.request, urllib.parse
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa'}
def get(path, **q):
    u = f"https://api.inaturalist.org/v1/{path}?" + urllib.parse.urlencode(q)
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'BetKwizz/1.0'}), timeout=60) as r:
                time.sleep(1); return json.load(r)
        except Exception as e: print('retry', e); time.sleep(5)
    return {}
def obs(**kw):
    out = []
    for o in get('observations', place_id=6949, photos='true', per_page=60, order_by='votes', photo_license='cc0,cc-by,cc-by-nc,cc-by-sa,cc-by-nc-sa', **kw).get('results') or []:
        ps = [p for p in o.get('photos') or [] if p.get('license_code') in OK]
        if not ps: continue
        out.append(dict(obs=o['id'], sp=(o.get('taxon') or {}).get('name'), user=o['user']['login'], faves=o.get('faves_count'),
                        photos=[dict(id=p['id'], u=p['url'].replace('square', 'medium'), lic=p['license_code'], by=p.get('attribution'), dims=p.get('original_dimensions')) for p in ps[:3]]))
    return out
C = {}
C['anoures'] = obs(taxon_id=20979)
tm = [x for x in get('taxa', q='Membracidae', rank='family').get('results') or [] if x['name'] == 'Membracidae']
C['membracides_taxon'] = tm[0]['id'] if tm else None
C['membracides'] = obs(taxon_id=tm[0]['id']) if tm else []
t = get('taxa/autocomplete', q='criquet arlequin', locale='fr', per_page=10).get('results') or []
C['criquet_arlequin_taxa'] = [dict(id=x['id'], name=x['name'], fr=x.get('preferred_common_name'), obs=x.get('observations_count')) for x in t]
if t: C['criquet_arlequin'] = obs(taxon_id=t[0]['id'])
C['users'] = [dict(login=u['login'], name=u.get('name'), n=u.get('observations_count')) for u in get('users/autocomplete', q='burnel', per_page=10).get('results') or []]
boas = []
for u in C['users']:
    r = get('observations', taxon_name='Boa constrictor', user_login=u['login'], photos='true', per_page=50)
    for o in r.get('results') or []:
        boas.append(dict(obs=o['id'], user=u['login'], date=o.get('observed_on'), place=o.get('place_guess'),
                         photos=[dict(id=p['id'], u=p['url'].replace('square', 'medium'), lic=p.get('license_code'), by=p.get('attribution'), dims=p.get('original_dimensions')) for p in o.get('photos') or []]))
C['boa_utilisateur'] = boas
os.makedirs('cand', exist_ok=True); json.dump(C, open('cand/candidats.json', 'w'), ensure_ascii=False, indent=1)
print({k: (len(v) if isinstance(v, list) else v) for k, v in C.items()})
