"""Bèt Kwizz — régénère data/g/<groupe>.json depuis iNaturalist.
Lancé par GitHub Actions (.github/workflows/donnees.yml).
Pour chaque espèce de data/especes.csv :
  t  : identifiant du taxon iNaturalist
  f  : famille, o : ordre, v : nom commun français iNat (si le guide n'en donne pas)
  ph : photos de présentation sous licence libre [id, ext, auteur, licence, obs]
  q  : photos d'observations « qualité recherche » pour le quiz (Guyane d'abord) [id, ext, obs, auteur, licence]
  pt : localités d'observation en Guyane (points arrondis, coordonnées non masquées)
  n  : nombre d'observations qualité recherche en Guyane
  w  : résumé Wikipédia (fr) fourni par iNat
Usage : python tools/build_inat.py [groupe ...]"""
import csv, json, time, urllib.request, urllib.parse, re, sys, os

API = 'https://api.inaturalist.org/v1'
OK = {'cc0', 'cc-by', 'cc-by-nc', 'cc-by-sa', 'cc-by-nc-sa'}
GUYANE, AMSUD = 6949, 97389
ICON = {'oiseaux': 'Aves', 'mammiferes': 'Mammalia', 'chiropteres': 'Mammalia', 'araignees': 'Arachnida',
        'amphibiens': 'Amphibia', 'reptiles': 'Reptilia', 'scorpions': 'Arachnida', 'membracides': 'Insecta',
        'mantes': 'Insecta', 'phasmes': 'Insecta', 'orthopteres': 'Insecta'}

def get(path, **q):
    url = f'{API}/{path}' + ('?' + urllib.parse.urlencode(q) if q else '')
    for k in range(6):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'BetKwizz/1.0 (github.com/nicolasburnel/bet-kwizz)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                time.sleep(1.0)
                return json.load(r)
        except Exception as e:
            print('retry', url, e, file=sys.stderr); time.sleep(6 * (k + 1))
    return {}

def clean(a):
    a = re.sub(r'^\(c\)\s*', '', a or '')
    a = re.sub(r',?\s*(some|no) rights reserved.*$', '', a, flags=re.I)
    a = re.sub(r',?\s*uploaded by.*$', '', a, flags=re.I)
    a = re.sub(r',?\s*(certains|tous) droits réservés.*$|,?\s*aucun droit réservé.*$|,?\s*publiées? par.*$', '', a, flags=re.I)
    return a.strip() or 'iNaturalist'

def ext(url): return (url or '').rsplit('.', 1)[-1].split('?')[0]

def resolve(r):
    if r.get('inat_id'):
        return [int(i) for i in r['inat_id'].split('+') if i.strip()]
    nom = r['nom']
    if re.search(r'\b(sp|aff|cf)\.', nom) or ' sp ' in nom: return []
    names = [nom] + ([r['alt']] if r.get('alt') and ' ' in r['alt'] and r['alt'] not in ('genre', 'espece') else [])
    rank = 'genus' if len(nom.split()) == 1 else 'species'
    for nm in names:
        j = get('taxa', q=nm, rank=rank, per_page=30)
        res = [t for t in j.get('results') or [] if t.get('iconic_taxon_name') == ICON.get(r['groupe'], t.get('iconic_taxon_name'))]
        for t in res:
            if t['name'].lower() == nm.lower(): return [t['id']]
        for t in res:
            if (t.get('matched_term') or '').lower() == nm.lower(): return [t['id']]
    return []

def photo_row(p, o):
    m = re.search(r'photos/(\d+)/\w+\.(\w+)', p.get('url') or '')
    if not m or p.get('license_code') not in OK: return None
    return [int(m.group(1)), m.group(2), o['id'], clean(p.get('attribution')), p['license_code']]

def build(r):
    ids = resolve(r)
    if not ids: return None
    out = {'t': ids[0], 'ph': [], 'q': [], 'pt': [], 'n': 0}
    obs = []
    for tid in ids:
        t = (get(f'taxa/{tid}', locale='fr').get('results') or [{}])[0]
        if tid == ids[0]:
            for a in t.get('ancestors') or []:
                if a.get('rank') == 'family': out['f'] = a['name']
                if a.get('rank') == 'order': out['o'] = a['name']
                if a.get('rank') == 'suborder': out['so'] = a['name']
            if t.get('preferred_common_name'): out['v'] = t['preferred_common_name']
            w = re.sub(r'<[^>]+>', '', t.get('wikipedia_summary') or '').strip()
            if w: out['w'] = w[:420]
        if ' aff.' not in r['nom'] and ' cf.' not in r['nom']:
            for tp in t.get('taxon_photos') or []:
                p = tp.get('photo') or {}
                if p.get('license_code') in OK:
                    out['ph'].append([p['id'], ext(p.get('url')), clean(p.get('attribution')), p['license_code'], 0])
        j = get('observations', taxon_id=tid, place_id=GUYANE, quality_grade='research', photos='true', per_page=200, order_by='votes')
        obs += j.get('results') or []
        out['n'] += j.get('total_results') or 0
    seen = {p[0] for p in out['ph']}
    q = []
    for o in obs:
        for p in (o.get('photos') or [])[:2]:
            row = photo_row(p, o)
            if row and row[0] not in seen: seen.add(row[0]); q.append(row)
    if len(q) < 8:  # peu de photos en Guyane : on complète avec l'Amérique du Sud puis le monde
        for place in (AMSUD, None):
            kw = dict(taxon_id=ids[0], quality_grade='research', photos='true', per_page=60, order_by='votes')
            if place: kw['place_id'] = place
            for o in get('observations', **kw).get('results') or []:
                for p in (o.get('photos') or [])[:1]:
                    row = photo_row(p, o)
                    if row and row[0] not in seen: seen.add(row[0]); row.append(0 if place else 1); q.append(row)
            if len(q) >= 8: break
    out['q'] = q[:40]
    out['ph'] = out['ph'][:6] + [[x[0], x[1], x[3], x[4], x[2]] for x in q[:max(0, 8 - len(out['ph'][:6]))]]
    cells = set()
    for o in obs:
        g = o.get('geojson')
        if not g or o.get('obscured'): continue
        lon, lat = g['coordinates']
        c = (round(lon * 20), round(lat * 20))
        if c in cells: continue
        cells.add(c); out['pt'].append([round(lon, 2), round(lat, 2)])
    return out

rows = list(csv.DictReader(open('data/especes.csv', encoding='utf-8')))
groups = sys.argv[1:] or sorted({r['groupe'] for r in rows})
os.makedirs('data/g', exist_ok=True)
for g in groups:
    res = {}
    for r in [x for x in rows if x['groupe'] == g]:
        try:
            b = build(r)
        except Exception as e:
            print('ERREUR', r['nom'], e, file=sys.stderr); b = None
        if b: res[r['id']] = b
        print(g, r['nom'], '->', (b or {}).get('t'), len((b or {}).get('q', [])), 'photos', flush=True)
    json.dump(res, open(f'data/g/{g}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('==', g, len(res), 'espèces trouvées sur iNat', flush=True)

# liste des espèces ayant au moins une photo iNat (l'appli masque celles qui n'ont aucune photo)
import glob
have = set()
for f in glob.glob('data/g/*.json'):
    if f.endswith(('sons-oiseaux.json', 'avec-photo.json')): continue
    for k, v in json.load(open(f)).items():
        if v.get('ph') or v.get('q'): have.add(k)
json.dump(sorted(have), open('data/g/avec-photo.json', 'w'), separators=(',', ':'))
