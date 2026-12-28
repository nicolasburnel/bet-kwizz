"""Batracanto — répartition : observations iNaturalist (qualité recherche, Guyane place 6949) de chaque anoure,
résumées en mailles de 0,1° (~11 km) -> xc/grille.json {id: {"n": total, "m": {"lat,lon": n}}} + mois d'observation."""
import csv, json, os, time, urllib.request, urllib.parse, sys
def get(u):
    for k in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Batracanto/0.1'}), timeout=60) as r:
                time.sleep(1.0); return json.load(r)
        except Exception as e: print('retry', e, file=sys.stderr); time.sleep(5 * (k + 1))
    return {}
T = json.load(open('data/g/amphibiens.json'))
rows = [dict(r, inat_id=str(T.get(r['id'], {}).get('t') or r['inat_id'])) for r in csv.DictReader(open('data/especes.csv', encoding='utf-8')) if r['groupe'] == 'amphibiens']
rows = [r for r in rows if r['inat_id'] not in ('', 'None')]
out = {}
for r in rows:
    m, mois, n, idb = {}, [0] * 12, 0, 0
    while True:
        j = get('https://api.inaturalist.org/v1/observations?' + urllib.parse.urlencode({'taxon_id': r['inat_id'], 'place_id': 6949,
                'quality_grade': 'research,needs_id', 'per_page': 200, 'order_by': 'id', 'order': 'asc', 'id_above': idb,
                'fields': 'id,geojson,observed_on,quality_grade,obscured'}))
        res = j.get('results') or []
        for o in res:
            idb = max(idb, o['id'])
            g = o.get('geojson') or {}
            if g.get('coordinates') and not o.get('obscured'):
                lon, lat = g['coordinates']; k = f"{round(lat, 1)},{round(lon, 1)}"; m[k] = m.get(k, 0) + 1; n += 1
            d = o.get('observed_on') or ''
            if len(d) >= 7: mois[int(d[5:7]) - 1] += 1
        if len(res) < 200 or n > 5000: break
    out[r['id']] = {'n': n, 'm': m, 'mois': mois}
    print(r['nom'], n, flush=True)
os.makedirs('xc', exist_ok=True); json.dump(out, open('xc/grille.json', 'w'))
