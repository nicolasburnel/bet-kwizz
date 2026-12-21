"""Bèt Kwizz — listes d'espèces tirées d'iNaturalist (espèces observées en Guyane).
Pour chaque groupe de GROUPES, récupère toutes les espèces (rang espèce uniquement) ayant au moins
une observation vérifiable en Guyane (place_id 6949) et remplace les lignes de ce groupe dans data/especes.csv.
Les genres seuls, sous-espèces et hybrides sont ignorés."""
import csv, json, time, urllib.request, urllib.parse, re, sys, unicodedata

GROUPES = {  # groupe : (taxon iNat, source)
    'mantes': (48112, 'iNaturalist — Mantodea observés en Guyane'),
    'phasmes': (47198, 'iNaturalist — Phasmida observés en Guyane'),
    'orthopteres': (47651, 'iNaturalist — Orthoptera observés en Guyane'),
}

def get(path, **q):
    url = 'https://api.inaturalist.org/v1/' + path + '?' + urllib.parse.urlencode(q)
    for k in range(6):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'BetKwizz/1.0 (github.com/nicolasburnel/bet-kwizz)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                time.sleep(1.0); return json.load(r)
        except Exception as e:
            print('retry', url, e, file=sys.stderr); time.sleep(6 * (k + 1))
    raise SystemExit('iNat injoignable')

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

path = 'data/especes.csv'
rows = list(csv.DictReader(open(path, encoding='utf-8')))
cols = list(rows[0].keys())
only = sys.argv[1:] or list(GROUPES)
for g in only:
    if g not in GROUPES: continue
    tid, src = GROUPES[g]
    sp, page = [], 1
    while True:
        j = get('observations/species_counts', place_id=6949, taxon_id=tid, verifiable='true', hrank='species', lrank='species', per_page=500, page=page)
        res = j.get('results') or []
        sp += [r['taxon'] for r in res if r['taxon'].get('rank') == 'species']
        if len(res) < 500: break
        page += 1
    old = {r['id']: r for r in rows if r['groupe'] == g}
    rows = [r for r in rows if r['groupe'] != g]
    for t in sorted(sp, key=lambda t: t['name']):
        sid = slug(t['name'])
        r = old.get(sid) or {c: '' for c in cols}
        r.update(id=sid, groupe=g, nom=t['name'], inat_id=str(t['id']), source=src)
        rows.append(r)
    print(g, len(sp), 'espèces')
w = csv.DictWriter(open(path, 'w', newline='', encoding='utf-8'), fieldnames=cols)
w.writeheader(); w.writerows(rows)
