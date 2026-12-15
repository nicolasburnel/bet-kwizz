# Bèt Kwizz

Quiz naturaliste sur la faune de Guyane : amphibiens, reptiles, oiseaux (photos + chants xeno-canto), mammifères terrestres, chauves-souris et araignées (Micrathena, salticides, genres).
Appli web statique (PWA), sans compilation : `index.html`, `css/`, `js/app.js`.

## Données
- `data/especes.csv` : la liste des espèces (une ligne par espèce). Colonnes principales : `id, groupe, sous_groupe, nom, vern, famille, alt` (ancien nom / nom du guide), `inat_id` (facultatif, forcé), `taille, habitat, alimentation, criteres` (séparés par `|`), `confusions, infos, son, photos_locales` (`chemin~légende|…`), `source`.
- `data/g/<groupe>.json` : photos iNaturalist (licences CC), points d'observation en Guyane, famille, résumé Wikipédia — **générés automatiquement**.
- `data/g/sons-oiseaux.json` : 3 meilleurs enregistrements xeno-canto par oiseau — **générés automatiquement**.
- `data/carte.json` : contour de la Guyane, cases de la carte à dévoiler et lieux.
- `photos/micrathena/` : photos du guide Micrathena de Guyane (E. Remérand 2025, avec accord).

## Mise à jour automatique
Le workflow `.github/workflows/donnees.yml` relance `tools/build_inat.py` et `tools/build_sons.py` à chaque modification de `data/especes.csv`, le 2 de chaque mois, ou à la main (onglet Actions → Run workflow).
Pour les chants de meilleure qualité, ajouter la clé API xeno-canto comme secret `XC_KEY` (Settings → Secrets and variables → Actions).

Après une modification du code, augmenter `VERSION` dans `sw.js`.
