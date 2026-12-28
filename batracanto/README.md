# Batracanto

Reconnaissance **hors connexion** des chants d'anoures (grenouilles et crapauds) de Guyane, dans le navigateur.
Prototype v0 — Nicolas Burnel, décembre 2026.

## Chaîne
1. Son (micro ou fichier) → fenêtres de 3 s à 48 kHz, une toutes les 1,5 s.
2. Empreinte BirdNET 2.4 (couche `GLOBAL_AVG_POOL`, 1024 valeurs) — `model/embed.tflite`, version allégée du modèle
   BirdNET (couche de classification oiseaux retirée, 25 Mo), exécutée sur l'appareil par LiteRT.js (`vendor/litert`).
3. Classifieur Guyane : une régression logistique par espèce (`model/clf.json` : moyenne, écart-type, poids, biais).
4. Ajustement « probable ici, maintenant » : lieu (mailles de 0,1° des observations iNaturalist), mois (phénologie du guide),
   heure (diurne/nocturne) et milieu choisi. Il multiplie la cote du classifieur et peut être coupé.

## Données d'apprentissage
- Sonothèque Cerato (droits accordés à N. Burnel) et Atlas des amphibiens de Guyane : entraînement seulement, aucun son de l'Atlas n'est diffusé.
- xeno-canto (Guyane, Suriname, Guyana, Brésil, Venezuela) : empreintes seulement, table `xc.csv` (auteur, licence) sur la branche `batracanto-xc`.
- Exemples sans grenouille : orthoptères et oiseaux de jour de Guyane (xeno-canto), chœurs synthétiques par milieu.
Scripts : `tools/batracanto/` ; workflows `batracanto-xc`, `batracanto-neg`, `batracanto-inat`.

## Licences
BirdNET : CC BY-NC-SA 4.0 (K. Lisa Yang Center for Conservation Bioacoustics, Cornell Lab of Ornithology, et TU Chemnitz) → Batracanto est non commercial.
LiteRT.js : Apache 2.0. Photos : iNaturalist (licences indiquées dans l'appli).
