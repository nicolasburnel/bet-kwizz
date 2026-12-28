# Batracanto v0 — rapport de fiabilité

*28 décembre 2026 · reconnaissance des chants d'anoures de Guyane, hors connexion*

## En bref

- **124 espèces** reconnues sur 129 anoures de la liste ; 5 sans aucun enregistrement : Amazophrynella sp. 1, Anomaloglossus sp. 1, Hyalinobatrachium sp. 2, Pristimantis grandoculis, Rhinella latebrosa.
- Sur des enregistrements **jamais vus à l'entraînement**, la bonne espèce arrive **en tête dans 68 %** des cas, **dans les 3 premières dans 82 %**, dans les 5 premières dans 86 % (validation croisée en 5 groupes, 3 répétitions : de 67 % à 69 % en tête).
- Sur les 392 enregistrements xeno-canto de Guyane localisés : 79 % en tête, 91 % dans les 3 premières.
- Fiabilité par espèce : 48 bonnes, 40 moyennes, 36 faibles. Le facteur décisif est le **nombre d'enregistrements indépendants**.
- Le modèle tourne dans le navigateur : empreinte BirdNET identique à celle de Python (écart maximal 0), environ 50 ms par fenêtre de 3 s sur un ordinateur ; le temps sur téléphone reste à mesurer.

## Données

| Source | Enregistrements | Espèces | Usage |
|---|---|---|---|
| Sonothèque Cerato | 103 | 102 | entraînement + chant de référence dans l'appli |
| Atlas des amphibiens de Guyane | 124 | 124 | entraînement seulement (aucun son diffusé) |
| xeno-canto (GF 406, BR 124, SR 95, VE 4, GY 3) | 632 | 97 | entraînement (licences CC BY, BY-SA, BY-NC-SA ; aucune ND) |
| xeno-canto, insectes et oiseaux de Guyane | 170 | — | exemples « pas de grenouille » (3066 fenêtres) |
| Chœurs synthétiques | 2240 + 300 bruits | — | 1 à 5 espèces d'un même milieu Krapo, gains et bruit aléatoires |

Les paires Atlas/Cerato de Marty & Gaucher sont en partie **les mêmes enregistrements** (fenêtres quasi identiques, cosinus > 0,98 pour 11 espèces). Elles comptent donc comme un seul enregistrement dans la validation : sinon le score serait gonflé (98 % en tête sur ces paires).

## Méthode

1. Fenêtres de 3 s à 48 kHz, pas de 1,5 s ; on garde les fenêtres dont l'énergie dépasse 30 % du 90e centile de l'enregistrement.
2. Empreinte : BirdNET 2.4 (couche `GLOBAL_AVG_POOL`, 1024 valeurs), sans la couche oiseaux (modèle de 25 Mo).
3. Classifieur : une régression logistique par espèce (C = 0,2, données standardisées). Elle fait aussi bien ou mieux qu'un réseau à une couche cachée (64,8 % en tête) ou qu'un mélange des deux (66,0 %).
4. Validation : 5 groupes construits par enregistrement (chaque enregistrement entier va d'un seul côté) ; les chœurs synthétiques qui contiennent un enregistrement test sont retirés de l'entraînement.
5. Contexte (appli) : la cote du classifieur est multipliée par 0,6 si aucune observation iNat à moins de 60 km, par 1,15 à moins de 25 km, par 0,85 si le mois est hors phénologie, par 0,85 si l'heure ne colle pas, par 0,5 si le milieu choisi ne convient pas.

## Résultats

![Reconnaissance selon le nombre d'enregistrements](fig_fiabilite_enregistrements.png)

Pourcentage d'enregistrements non vus dont la bonne espèce arrive en tête (ronds) ou dans les 3 premières (carrés), selon le nombre d'enregistrements indépendants de l'espèce (répétition 1 de la validation croisée). Les barres sont des intervalles de confiance à 95 % calculés sur les enregistrements, sans tenir compte de leur regroupement par espèce, donc un peu trop étroits. Les espèces à un seul enregistrement ne peuvent pas être testées.

Par source testée : Atlas 56 % en tête, Cerato 61 %, xeno-canto 71 %. Les enregistrements Atlas et Cerato sont souvent la seule trace d'espèces rares, d'où des scores plus bas.

**Seuil de détection** (fenêtre par fenêtre, répétition 1). Le « rappel » compte toutes les fenêtres, même celles où l'espèce se tait entre deux chants : il sous-estime donc la détection à l'échelle d'un enregistrement.

| Seuil | Fenêtres où la bonne espèce passe le seuil | Fausses espèces par fenêtre | Précision |
|---|---|---|---|
| 0.15 | 47 % | 0.26 | 64 % |
| 0.20 | 45 % | 0.22 | 68 % |
| 0.30 | 42 % | 0.16 | 72 % |
| 0.40 | 40 % | 0.13 | 75 % |
| 0.50 | 38 % | 0.11 | 78 % |
| 0.60 | 36 % | 0.09 | 80 % |
| 0.75 | 32 % | 0.07 | 83 % |

L'appli démarre avec un seuil de 45 % (curseur « Sensibilité »).

**Effet du contexte** sur les 392 enregistrements xeno-canto de Guyane localisés : en tête 79 % sans contexte, 79 % avec ; dans les 3 premières 91 % → 92 %. Avec des facteurs plus forts (0,6 pour le mois, 0,5 pour l'heure), le mois et l'heure faisaient légèrement baisser le score : la phénologie du guide décrit l'observation, pas le chant, et les heures d'activité sont grossières. Ils sont donc gardés mais adoucis ; le lieu aide un peu.

**Confusions les plus fréquentes** (vraie espèce → espèce proposée en tête, sur les 3 répétitions) :

| Espèce | Prise pour | Fois |
|---|---|---|
| *Chiasmocleis haddadi* | *Atelopus flavescens* | 11 |
| *Atelopus flavescens* | *Atelopus hoogmoedi* | 7 |
| *Rhaebo guttatus* | *Boana boans* | 7 |
| *Synapturanus mirandaribeiroi* | *Synapturanus zombie* | 7 |
| *Scinax boesemani* | *Scinax ruber* | 7 |
| *Osteocephalus oophagus* | *Boana boans* | 6 |
| *Pristimantis chiastonotus* | *Adenomera andreae* | 6 |
| *Rhinella martyi* | *Rhinella margaritifera* | 6 |
| *Boana boans* | *Rhaebo guttatus* | 6 |
| *Callimedusa tomopterna* | *Pithecopus hypochondrialis* | 6 |

Certaines paires sont attendues (deux *Atelopus*, deux *Synapturanus*, deux *Trachycephalus*, *Scinax boesemani*/*ruber*) ; d'autres trahissent plutôt un manque d'enregistrements.

## Espèces à enregistrer en priorité

Fiabilité faible, triées par nombre d'observations iNat en Guyane (les plus communes d'abord : ce sont celles qu'on entendra le plus) :

| Espèce | Enregistrements | Observations iNat | En tête (test) |
|---|---|---|---|
| *Osteocephalus taurinus* | 4 | 520 | 33 % |
| *Leptodactylus pentadactylus* | 9 | 384 | 33 % |
| *Dendrobates tinctorius* | 1 | 326 | — |
| *Callimedusa tomopterna* | 2 | 289 | 0 % |
| *Phyllomedusa vaillantii* | 1 | 171 | — |
| *Boana courtoisae* | 2 | 137 | 0 % |
| *Scinax x-signatus* | 5 | 107 | 20 % |
| *Rhinella merianae* | 1 | 77 | — |
| *Trachycephalus coriaceus* | 4 | 75 | 20 % |
| *Leptodactylus fremitus* | 2 | 68 | 0 % |
| *Scinax proboscideus* | 2 | 43 | 0 % |
| *Osteocephalus cabrerai* | 1 | 39 | — |
| *Leptodactylus macrosternum* | 3 | 32 | 0 % |
| *Amazophrynella teko* | 1 | 30 | — |
| *Pristimantis crepitaculus* | 3 | 29 | 0 % |
| *Lithobates palmipes* | 2 | 20 | 0 % |
| *Scinax jolyi* | 2 | 20 | 0 % |
| *Hyalinobatrachium iaspidiense* | 2 | 19 | 0 % |
| *Pipa aspera* | 1 | 19 | — |
| *Boana ornatissima* | 3 | 15 | 0 % |

Plus les 5 espèces sans aucun enregistrement. Le tableau complet est dans `fiabilite_par_espece.csv`.

## Limites

- **Aucun test sur le terrain** : les chœurs synthétiques ne remplacent pas une vraie mare en explosion, avec l'écho, les insectes et la pluie. Le test en conditions réelles (étape « You » du plan) est l'étape suivante.
- xeno-canto inclut des enregistrements du Brésil et du Suriname : des complexes d'espèces cryptiques (*Rhinella margaritifera*, *Adenomera*, *Scinax*) peuvent y porter le même nom pour des populations différentes.
- Les espèces à 1 ou 2 enregistrements sont apprises par cœur plus que généralisées ; elles sont marquées « peu fiable » dans l'appli.
- Le modèle de base BirdNET est sous licence non commerciale (CC BY-NC-SA 4.0).
- Trois fichiers jamais vus (une note vocale WhatsApp en mp3, un mp3, un m4a) s'analysent sans erreur dans l'appli ; je ne connais pas les espèces présentes, ce n'est donc qu'un test de lecture des formats.

## Pour aller plus loin

1. Enregistrer les espèces prioritaires (AudioMoth sur les mares, ou téléphone avec le bouton « Garder 30 s » de l'appli).
2. Annoter quelques vrais chœurs (qui chante quand) pour tester et calibrer sur le terrain.
3. Ajouter des exemples négatifs de Guyane (pluie, insectes nocturnes, rivières) enregistrés sur place.
4. Intégrer l'écoute à Krapo Kwizz (même moteur, même fichier `clf.json`).