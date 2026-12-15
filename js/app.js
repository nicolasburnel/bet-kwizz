/* Bèt Kwizz — quiz naturaliste de Guyane. Vanilla JS, aucune dépendance. */
'use strict';

/* ================= utilitaires ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = s => (s || '').split('|').map(x => x.trim()).filter(Boolean);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.random() * a.length | 0];
function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.some(x => x.trim())).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const seededShuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };
const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function toast(msg, ms = 2600) { const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = msg; document.body.append(t); setTimeout(() => t.remove(), ms); }

/* ================= icônes ================= */
const I = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h11a3 3 0 013 3v13H7a3 3 0 01-3-3z"/><path d="M4 17a3 3 0 013-3h11"/><path d="M9 8h5"/></svg>',
  guide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 3C9 3 4 9 4 15c0 2 .6 3.6 1.5 5C7 15 11 11 16 9c-4 3-7 6.5-8.5 11.3.8.4 1.8.7 3 .7C17 21 21 14 20 3z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1"/><rect x="14" y="4.5" width="4" height="15" rx="1"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.2 4.5 7 4.5c2.1 0 3.6 1.1 5 3 1.4-1.9 2.9-3 5-3 3.8 0 6 3.8 4.5 7.3C19.5 16.4 12 21 12 21z"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  photo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.6"/><path d="M8.5 6l1.5-2.5h4L15.5 6"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h2l2-6 3 12 3-9 2 5 2-2h4"/></svg>',
  timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5"/></svg>',
  series: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.2" fill="currentColor"/><circle cx="4" cy="12" r="1.2" fill="currentColor"/><circle cx="4" cy="18" r="1.2" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M12 8.5c-1.4-1.7-4-.6-3.6 1.4.3 1.6 3.6 3.6 3.6 3.6s3.3-2 3.6-3.6c.4-2-2.2-3.1-3.6-1.4z" fill="currentColor"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/></svg>',
};

/* ================= configuration ================= */
const GROUPS = [
  { id: 'amphibiens', nom: 'Amphibiens', c: '#2f8a52', emb: 'dendrobates-tinctorius', desc: 'Grenouilles, crapauds, rainettes, cécilies' },
  { id: 'reptiles', nom: 'Reptiles', c: '#8a5a2b', emb: 'corallus-caninus', desc: 'Serpents, lézards, tortues, caïmans' },
  { id: 'oiseaux', nom: 'Oiseaux', c: '#e07b16', emb: 'rupicola-rupicola', desc: 'Photos et chants xeno-canto' },
  { id: 'mammiferes', nom: 'Mammifères', c: '#b5482f', emb: 'panthera-onca', desc: 'Mammifères terrestres non volants' },
  { id: 'chiropteres', nom: 'Chauves-souris', c: '#574a8f', emb: 'vampyrum-spectrum', desc: 'Les 110 chiroptères de Guyane' },
  { id: 'araignees', nom: 'Araignées', c: '#b08214', emb: 'micrathena-cyanospina', desc: 'Micrathena, salticides, mygales et genres' },
  { id: 'scorpions', nom: 'Scorpions', c: '#7b3f2a', emb: 'tityus-obscurus', desc: 'Les 30 scorpions de Guyane' },
  { id: 'membracides', nom: 'Membracides', c: '#5f8a1c', emb: 'umbonia-spinosa', desc: 'Les « casques » de Guyane' },
];
const GBY = Object.fromEntries(GROUPS.map(g => [g.id, g]));
const ORDRES = { Didelphimorphia: 'Marsupiaux', Rodentia: 'Rongeurs', Primates: 'Singes', Carnivora: 'Carnivores', Pilosa: 'Fourmiliers & paresseux', Cingulata: 'Tatous', Artiodactyla: 'Ongulés', Perissodactyla: 'Ongulés', Passeriformes: 'Passereaux' };
const STAT = {
  uicn: { LC: ['LC · préoccupation mineure', ''], NT: ['NT · quasi menacée', 'warn'], VU: ['VU · vulnérable', 'red'], EN: ['EN · en danger', 'red'], CR: ['CR · en danger critique', 'red'], DD: ['DD · données insuffisantes', 'warn'], NA: ['NA · non applicable', ''] },
  abondance: { TC: 'Très commun', C: 'Commun', PF: 'Peu fréquent', R: 'Rare', TR: 'Très rare' },
  venin: { N: 'Non venimeux', NM: 'Venimeux, non mordeur', L: 'Venimeux, venin léger', F: 'Venimeux, venin fort' },
  protection: { P: 'Protégée', H: 'Protégée avec son habitat' },
};
const GUIDES = [
  { g: 'oiseaux', t: 'Oiseaux de Guyane — non-passereaux', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/1-oiseaux-non-passereaux.pdf' },
  { g: 'oiseaux', t: 'Oiseaux de Guyane — passereaux', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/2-oiseaux-passereaux.pdf' },
  { g: 'oiseaux', t: 'Limicoles de Guyane', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/4-limicoles-de-guyane.pdf' },
  { g: 'oiseaux', t: 'Oiseaux des jardins', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/5-oiseaux-des-jardins.pdf' },
  { g: 'oiseaux', t: 'Aras, amazones et toucans de Guyane', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/aras-amazones-et-toucans-de-guyane.pdf' },
  { g: 'mammiferes', t: 'Mammifères des forêts de Guyane (PAG)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/mammiferes-de-guyane.pdf' },
  { g: 'mammiferes', t: 'Marsupiaux et rongeurs de Guyane', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/marsupiaux-et-rongeurs-de-guyane.pdf' },
  { g: 'chiropteres', t: 'Chiroptères de Guyane — clé de détermination (Uriot 2020)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/chiropteres-de-guyane.pdf' },
  { g: 'reptiles', t: 'Serpents de Guyane (Remérand 2024)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/guide-des-serpents-de-guyane-2024.pdf' },
  { g: 'reptiles', t: 'Lézards de Guyane (Remérand 2021)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/lezard-de-guyane.pdf' },
  { g: 'reptiles', t: 'Tortues de Guyane', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/tortues-de-guyane.pdf' },
  { g: 'reptiles', t: 'Caïmans de Guyane', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/caimans-de-guyane.pdf' },
  { g: 'amphibiens', t: 'Amphibiens de Guyane (Remérand & Uriot)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/1-amphibiens-de-guyane-basse-def.pdf' },
  { g: 'amphibiens', t: 'Amphibiens du littoral', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/2-amphibiens-du-littoral-1.pdf' },
  { g: 'amphibiens', t: 'Amphibiens de Saül', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/3-amphibiens-de-saul-1.pdf' },
  { g: 'amphibiens', t: 'Amphibiens de Papaïchton', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/4-amphibiens-papaichton-1.pdf' },
  { g: 'amphibiens', t: 'Genre Boana', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/5-amphibiens-du-genre-boana-1.pdf' },
  { g: 'amphibiens', t: 'Genre Dendropsophus', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/6-amphibiens-du-genre-dendropsophus-1.pdf' },
  { g: 'amphibiens', t: 'Genres Scinax et Sphaenorhynchus', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/7-amphibiens-du-genre-scinax-2.pdf' },
  { g: 'amphibiens', t: 'Genre Osteocephalus', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/8-amphibiens-du-genre-osteocephalus-1.pdf' },
  { g: 'amphibiens', t: 'Dépliant amphibiens du Parc amazonien', u: 'https://naturatheque.fr/wp-content/uploads/2026/10/vsmartphone_depliant_amphibiens_de_guyane_pag_0.pdf' },
  { g: 'araignees', t: 'Salticides de Guyane (Courtial et al. 2026)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/guide-salticidae.pdf' },
  { g: 'araignees', t: 'Micrathena de Guyane (Remérand 2025)', u: '' },
  { g: 'scorpions', t: 'Scorpions de Guyane (Naturathèque)', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/scorpions.pdf' },
  { g: 'scorpions', t: 'Scorpions — association Trésor', u: 'https://naturatheque.fr/wp-content/uploads/2026/11/scorpions-asso-tresor.pdf' },
  { g: 'scorpions', t: 'Ythier (2018), synopsis des scorpions de Guyane, ZooKeys 764', u: 'https://doi.org/10.3897/zookeys.764.25108' },
  { g: 'membracides', t: 'Guide illustré des Membracides de Guyane (Lapèze 2021)', u: '' },
  { g: 'araignees', t: 'Petit guide des araignées de Guyane (Remérand 2025)', u: '' },
];
const MYGALES = new Set(['Theraphosidae', 'Actinopodidae', 'Cyrtaucheniidae', 'Dipluridae', 'Halonoproctidae', 'Idiopidae', 'Ischnothelidae', 'Paratropidae', 'Barychelidae', 'Nemesiidae', 'Pycnothelidae', 'Theraphosidae']);

/* ================= stockage ================= */
const Store = {
  k: 'betkwizz-v1',
  d: null,
  load() { try { this.d = JSON.parse(localStorage.getItem(this.k)) || {}; } catch (e) { this.d = {}; } this.d.sp ??= {}; this.d.vu ??= {}; this.d.pts ??= 0; this.d.defi ??= {}; this.d.lieux ??= {}; this.d.reglages ??= { expert: false, courantes: true }; },
  save() { try { localStorage.setItem(this.k, JSON.stringify(this.d)); } catch (e) { } },
  sp(id) { return this.d.sp[id] ??= { ok: 0, ko: 0 }; },
};
Store.load();
const known = id => { const s = Store.d.sp[id]; return s && s.ok >= 1; };
const mastered = id => { const s = Store.d.sp[id]; return s && s.ok >= 3 && s.ok >= 2 * s.ko; };
const toReview = id => { const s = Store.d.sp[id]; return s && s.ko > 0 && s.ko >= s.ok; };

/* ================= données ================= */
let SP = [], BY = {}, CARTE = null;
const GD = {}, GLOAD = {};
let SONS = null;
const inatImg = (id, ext, size = 'medium') => `https://inaturalist-open-data.s3.amazonaws.com/photos/${id}/${size}.${ext}`;
const PAYS = { GF: 'Guyane', SR: 'Suriname', GY: 'Guyana', BR: 'Brésil', VE: 'Venezuela', Fr: 'France' };
const LICS = { 'cc0': 'CC0', 'cc-by': 'CC BY', 'cc-by-nc': 'CC BY-NC', 'cc-by-sa': 'CC BY-SA', 'cc-by-nc-sa': 'CC BY-NC-SA' };

async function loadBase() {
  const [csv, carte] = await Promise.all([fetch('data/especes.csv').then(r => r.text()), fetch('data/carte.json').then(r => r.json())]);
  CARTE = carte;
  SP = parseCSV(csv).map(r => ({
    id: r.id, g: r.groupe, sg: r.sous_groupe, nom: r.nom, vern: r.vern, fam: r.famille, alt: r.alt, taille: r.taille, habitat: r.habitat, alim: r.alimentation,
    moeurs: r.moeurs, act: r.activite, ab: r.abondance, uicn: r.uicn, prot: r.protection, venin: r.venin, statut: r.statut, exo: r.exotique === 'oui',
    crit: list(r.criteres), conf: list(r.confusions), infos: r.infos, son: r.son, sonBy: r.son_auteur, carte: r.carte, source: r.source,
    loc: list(r.photos_locales).map(x => { const [u, lab] = x.split('~'); return { u, by: lab && lab.startsWith('©') ? lab : (r.credit_local || guideCredit(r)), lab: lab && !lab.startsWith('©') ? lab : '', local: true }; }),
    noinat: r.noinat === 'oui', confTxt: r.conf_txt || '',
  }));
  for (const s of SP) BY[s.id] = s;
}
function guideCredit(r) { const m = /photos : (.*)$/.exec(r.source || ''); return m ? '© ' + m[1] + ' (guide Micrathena de Guyane)' : r.source; }

function loadGroup(g) {
  if (GLOAD[g]) return GLOAD[g];
  GLOAD[g] = fetch(`data/g/${g}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(async d => {
    GD[g] = d;
    if (g === 'oiseaux' && !SONS) SONS = await fetch('data/g/sons-oiseaux.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    for (const s of SP.filter(x => x.g === g)) enrich(s, d[s.id]);
    return d;
  });
  return GLOAD[g];
}
const loadAll = () => Promise.all(GROUPS.map(g => loadGroup(g.id)));

function enrich(s, d) {
  s.d = d || null;
  if (d) { s.fam ||= d.f || ''; s.ordre = d.o || ''; const arthro = ['araignees', 'scorpions', 'membracides'].includes(s.g); if (!s.vern && d.v && !arthro) s.vern = d.v; if (!s.vern && d.v && arthro) s.vernInat = d.v; }
  const toP = (x, pres) => pres
    ? { u: inatImg(x[0], x[1]), sm: inatImg(x[0], x[1], 'small'), by: x[2], lic: x[3], link: x[4] ? 'https://www.inaturalist.org/observations/' + x[4] : '' }
    : { u: inatImg(x[0], x[1]), sm: inatImg(x[0], x[1], 'small'), by: x[3], lic: x[4], link: 'https://www.inaturalist.org/observations/' + x[2], horsGF: x[5] !== undefined };
  const loc = s.loc.map(p => ({ ...p, sm: p.u }));
  s.pres = s.noinat ? loc : [...loc, ...(d ? d.ph.map(x => toP(x, true)) : [])];
  s.quizPh = s.noinat ? loc : [...loc, ...(d ? d.q.map(x => toP(x, false)) : [])];
  if (!s.quizPh.length) s.quizPh = s.pres;
  s.sons = s.g === 'oiseaux' ? ((SONS && SONS[s.id]) || []).map(x => ({ u: x[0], by: x[1], lic: x[2], xc: x[3], type: x[4], pays: x[5], dur: x[6] }))
    : s.son ? [{ u: s.son, by: s.sonBy }] : [];
  s.nObs = d ? d.n : 0;
  s.sub = subOf(s);
}
function subOf(s) {
  if (s.g === 'araignees' && MYGALES.has(s.fam)) return 'Mygales';
  if (s.sg) return s.sg;
  if (s.g === 'oiseaux') return s.ordre === 'Passeriformes' ? 'Passereaux' : (s.ordre ? 'Non-passereaux' : '');
  if (s.g === 'mammiferes') return ORDRES[s.ordre] || s.ordre || '';
  if (s.g === 'chiropteres' || s.g === 'amphibiens') return s.fam || '';
  if (s.g === 'scorpions') return s.fam || '';
  return '';
}
const nameOf = s => s.g === 'oiseaux' ? (s.vern || s.nom) : sciOf(s);
const latinFirst = s => s.g !== 'oiseaux';
// nom principal (gras) et nom secondaire : latin d'abord, sauf pour les oiseaux
function names(s) { return latinFirst(s) ? { main: `<i>${esc(sciOf(s))}</i>`, sub: s.vern ? esc(s.vern) : '' } : { main: esc(s.vern || s.nom), sub: s.vern ? `<i>${esc(s.nom)}</i>` : '' }; }
const sciOf = s => s.nom + (s.nom.split(' ').length === 1 ? ' (genre)' : '');
const photoOf = (s, sm) => { const p = s.pres[0] || s.quizPh[0]; return p ? (sm ? p.sm : p.u) : ''; };
const credit = p => p ? (p.local ? esc(p.by) : `${p.link ? `<a href="${p.link}" target="_blank" rel="noopener">` : ''}© ${esc(p.by)}${p.link ? '</a>' : ''}${p.lic ? ' · ' + (LICS[p.lic] || p.lic) : ''}${p.horsGF ? ' · hors Guyane' : ''} · iNaturalist`) : '';

/* ================= rendu général ================= */
const view = () => $('#view');
function setTab(t) { $$('nav.tabs a').forEach(a => a.classList.toggle('on', a.dataset.t === t)); }
const loadingHTML = (t = 'Chargement…') => `<div class="loading"><div class="spin"></div>${t}</div>`;

function route() {
  stopAudio();
  const h = location.hash.slice(1) || '/';
  const p = h.split('/').filter(Boolean);
  window.scrollTo(0, 0);
  if (!p.length) return pageHome();
  if (p[0] === 'g' && p[2] === 'liste') return pageListe(p[1]);
  if (p[0] === 'g') return pageGroupe(p[1]);
  if (p[0] === 'f') return pageFiche(decodeURIComponent(p[1]));
  if (p[0] === 'multi') return pageMulti();
  if (p[0] === 'carnet') return pageCarnet();
  if (p[0] === 'guides') return pageGuides();
  if (p[0] === 'defi') return startDefi();
  pageHome();
}

/* ================= accueil ================= */
function groupStats(g) {
  const sps = SP.filter(s => s.g === g);
  return { n: sps.length, known: sps.filter(s => known(s.id)).length, master: sps.filter(s => mastered(s.id)).length, vu: sps.filter(s => Store.d.vu[s.id]).length };
}
function pageHome() {
  setTab('home');
  const tot = SP.length, kn = SP.filter(s => known(s.id)).length, ma = SP.filter(s => mastered(s.id)).length, vu = Object.keys(Store.d.vu).length;
  const dd = Store.d.defi[today()];
  view().innerHTML = `
  <section class="hero">
    <h1>Bèt Kwizz</h1>
    <p>Apprends à reconnaître la faune de Guyane : photos, chants et fiches de ${tot.toLocaleString('fr-FR')} espèces.</p>
    <div class="stats">
      <div class="stat"><b>${kn}</b><span>reconnues</span></div>
      <div class="stat"><b>${ma}</b><span>maîtrisées</span></div>
      <div class="stat"><b>${vu}</b><span>déjà observées</span></div>
    </div>
  </section>
  <button class="defi" id="go-defi"><span class="ic">${I.sun}</span><span><b>Défi du jour</b><span>${dd ? `Fait aujourd'hui : ${dd.score}/10. Reviens demain !` : '10 espèces tirées au sort, tous groupes confondus'}</span></span><span class="go">${dd ? '' : 'Jouer →'}</span></button>
  <a class="defi multi" href="#/multi"><span class="ic">${I.grid}</span><span><b>Kwizz multitaxon</b><span>Choisis les groupes sur lesquels tu veux être interrogé</span></span><span class="go">Composer →</span></a>
  <div class="sec"><h2>Les groupes</h2></div>
  <div class="groupes">${GROUPS.map(g => { const st = groupStats(g.id); return `
    <a class="gcard" href="#/g/${g.id}" style="--c:${g.c}">
      <img alt="" loading="lazy" data-g="${g.id}">
      <div class="gin"><b>${g.nom}</b><small>${st.n} espèces · ${st.known} reconnues</small><div class="bar"><i style="width:${st.n ? st.known / st.n * 100 : 0}%"></i></div></div>
    </a>`; }).join('')}</div>`;
  $('#go-defi').onclick = () => dd ? toast('Défi déjà joué aujourd\'hui 🙂') : (location.hash = '#/defi');
  for (const g of GROUPS) loadGroup(g.id).then(() => { const im = $(`img[data-g="${g.id}"]`); const s = BY[g.emb]; if (im && s) im.src = photoOf(s); });
}

/* ================= configuration d'un quiz (un groupe ou multitaxon) ================= */
let QSET = {};
const modeBtn = (m, ic, t, s) => `<button class="mode" data-m="${m}">${ic}<span><b>${t}</b><small>${s}</small></span></button>`;
const fmtBtn = (f, ic, t, s) => `<button class="mode" data-f="${f}">${ic}<span><b>${t}</b><small>${s}</small></span></button>`;
function setupPanel(single) {
  const gs = QSET.gs, sps = SP.filter(s => gs.includes(s.g));
  const hasSon = sps.some(s => s.sons.length);
  let subList = [];
  if (single) { const subs = {}; for (const s of sps) if (s.sub) subs[s.sub] = (subs[s.sub] || 0) + 1; subList = Object.entries(subs).sort((a, b) => b[1] - a[1]); const myg = subList.find(x => x[0] === 'Mygales'); subList = subList.slice(0, 9); if (myg && !subList.includes(myg)) subList.push(myg); }
  const rev = sps.filter(s => toReview(s.id)).length;
  return `
      <div class="panel"><h3>Mode de jeu</h3>
        <div class="modes" id="modes">
          ${modeBtn('photo', I.photo, 'Photo → nom', 'Reconnais l\'espèce')}
          ${modeBtn('nom', I.grid, 'Nom → photo', 'Trouve la bonne photo')}
          ${hasSon ? modeBtn('chant', I.note, 'Chant', single && gs[0] !== 'oiseaux' ? 'Écoute le chant' : 'Enregistrements xeno-canto') : ''}
        </div>
        <h3 style="margin-top:14px">Format</h3>
        <div class="modes" id="fmts">
          ${fmtBtn('serie', I.series, 'Série', '10 questions')}
          ${fmtBtn('serie20', I.series, 'Série longue', '20 questions')}
          ${fmtBtn('chrono', I.timer, 'Chrono', '60 secondes')}
          ${fmtBtn('survie', I.shield, 'Survie', '3 vies')}
        </div>
      </div>
      <div class="panel"><h3>Espèces</h3>
        ${subList.length > 1 ? `<div class="chips" id="subs"><button class="chip on" data-s="">Toutes <small>${sps.length}</small></button>${subList.map(([k, n]) => `<button class="chip" data-s="${esc(k)}">${esc(k)} <small>${n}</small></button>`).join('')}</div>` : ''}
        ${gs.includes('oiseaux') ? `<label class="switch"><input type="checkbox" id="courantes" ${QSET.courantes ? 'checked' : ''}> Oiseaux : espèces courantes seulement (≥ 25 observations iNat en Guyane)</label>` : ''}
        <label class="switch"><input type="checkbox" id="expert" ${QSET.expert ? 'checked' : ''}> Mode expert : propositions du même genre ou de la même famille</label>
        ${rev ? `<label class="switch"><input type="checkbox" id="revoir"> Seulement mes ${rev} espèces à retravailler</label>` : ''}
        <p class="note" id="pool"></p>
      </div>
      <button class="cta" id="go">Jouer</button>`;
}
function bindSetup() {
  const upd = () => {
    $$('#modes .mode').forEach(b => b.classList.toggle('on', b.dataset.m === QSET.mode));
    $$('#fmts .mode').forEach(b => b.classList.toggle('on', b.dataset.f === QSET.fmt));
    $$('#subs .chip').forEach(b => b.classList.toggle('on', b.dataset.s ? QSET.subs.has(b.dataset.s) : !QSET.subs.size));
    const n = poolFor(QSET).length;
    $('#pool').textContent = !QSET.gs.length ? 'Choisis au moins un groupe.' : n >= 4 ? `${n} espèces dans le tirage.` : 'Pas assez d\'espèces avec photo ou chant pour ce choix.';
    $('#go').disabled = n < 4;
  };
  $$('#modes .mode').forEach(b => b.onclick = () => { QSET.mode = b.dataset.m; upd(); });
  $$('#fmts .mode').forEach(b => b.onclick = () => { QSET.fmt = b.dataset.f; upd(); });
  $$('#subs .chip').forEach(b => b.onclick = () => { const s = b.dataset.s; if (!s) QSET.subs.clear(); else QSET.subs.has(s) ? QSET.subs.delete(s) : QSET.subs.add(s); upd(); });
  const c = $('#courantes'); if (c) c.onchange = () => { QSET.courantes = c.checked; Store.d.reglages.courantes = c.checked; Store.save(); upd(); };
  $('#expert').onchange = e => { QSET.expert = e.target.checked; Store.d.reglages.expert = e.target.checked; Store.save(); };
  const r = $('#revoir'); if (r) r.onchange = () => { QSET.revoir = r.checked; upd(); };
  $('#go').onclick = () => startQuiz({ ...QSET, subs: new Set(QSET.subs) });
  upd();
}
function pageGroupe(gid) {
  const g = GBY[gid]; if (!g) return pageHome();
  setTab('home');
  view().innerHTML = loadingHTML();
  loadGroup(gid).then(() => {
    const st = groupStats(gid);
    QSET = { gs: [gid], subs: new Set(), mode: QSET.gs && QSET.gs.length === 1 && QSET.gs[0] === gid ? QSET.mode : 'photo', fmt: QSET.fmt || 'serie', expert: Store.d.reglages.expert, courantes: Store.d.reglages.courantes, revoir: false };
    view().innerHTML = `
    <a class="back" href="#/">${I.left.replace('<svg', '<svg width="18" height="18"')} Accueil</a>
    <section class="ghead" style="--c:${g.c}">${photoOf(BY[g.emb]) ? `<img src="${photoOf(BY[g.emb])}" alt="">` : ''}<h1>${g.nom}</h1><p>${st.n} espèces · ${st.known} reconnues · ${st.master} maîtrisées</p></section>
    <div style="--c:${g.c}">${setupPanel(true)}
      <a class="cta alt" href="#/g/${gid}/liste">Voir les ${st.n} fiches</a>
    </div>`;
    bindSetup();
  });
}
function pageMulti() {
  setTab('home');
  view().innerHTML = loadingHTML();
  loadAll().then(() => {
    if (!QSET.multi) QSET = { multi: true, gs: Store.d.reglages.multi || GROUPS.map(g => g.id), subs: new Set(), mode: 'photo', fmt: 'serie', expert: Store.d.reglages.expert, courantes: Store.d.reglages.courantes, revoir: false };
    const draw = () => {
      view().innerHTML = `
      <a class="back" href="#/">${I.left.replace('<svg', '<svg width="18" height="18"')} Accueil</a>
      <section class="ghead" style="--c:#0e3b2b;min-height:110px"><h1>Kwizz multitaxon</h1><p>Coche les groupes sur lesquels tu veux être interrogé.</p></section>
      <div class="panel"><h3>Groupes</h3><div class="chips" id="gsel">${GROUPS.map(g => `<button class="chip ${QSET.gs.includes(g.id) ? 'on' : ''}" style="--c:${g.c}" data-g="${g.id}">${g.nom} <small>${SP.filter(s => s.g === g.id).length}</small></button>`).join('')}</div>
        <div class="chips" style="margin-top:8px"><button class="chip" id="all">Tout cocher</button><button class="chip" id="none">Tout décocher</button></div></div>
      <div style="--c:var(--foret)">${setupPanel(false)}</div>`;
      $$('#gsel .chip').forEach(b => b.onclick = () => { const g = b.dataset.g; QSET.gs = QSET.gs.includes(g) ? QSET.gs.filter(x => x !== g) : [...QSET.gs, g]; Store.d.reglages.multi = QSET.gs; Store.save(); if (QSET.mode === 'chant' && !SP.some(s => QSET.gs.includes(s.g) && s.sons.length)) QSET.mode = 'photo'; draw(); });
      $('#all').onclick = () => { QSET.gs = GROUPS.map(g => g.id); Store.d.reglages.multi = QSET.gs; Store.save(); draw(); };
      $('#none').onclick = () => { QSET.gs = []; Store.d.reglages.multi = QSET.gs; Store.save(); draw(); };
      bindSetup();
    };
    draw();
  });
}
function poolFor(o) {
  return SP.filter(s => o.gs.includes(s.g) && (!o.subs.size || o.subs.has(s.sub)) && (!o.courantes || s.g !== 'oiseaux' || s.nObs >= 25) && (!o.revoir || toReview(s.id))
    && (o.mode === 'chant' ? s.sons.length : s.quizPh.length));
}

/* ================= liste et fiches ================= */
function pageListe(gid) {
  const g = GBY[gid]; if (!g) return pageHome();
  setTab('home');
  view().innerHTML = loadingHTML();
  loadGroup(gid).then(() => {
    const sps = SP.filter(s => s.g === gid);
    view().innerHTML = `<a class="back" href="#/g/${gid}">${I.left.replace('<svg', '<svg width="18" height="18"')} ${g.nom}</a>
      <h1 class="bc" style="margin:0;font-size:32px;text-transform:uppercase;color:var(--canopee)">${g.nom} <small style="color:var(--gris);font-size:20px">${sps.length} espèces</small></h1>
      <div class="search"><input id="q" placeholder="Rechercher un nom, une famille…" autocomplete="off"></div>
      <div class="splist" id="sl"></div>`;
    const draw = () => {
      const q = $('#q').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
      const f = sps.filter(s => !q || norm(s.vern + ' ' + s.nom + ' ' + s.fam + ' ' + s.sub).includes(q));
      const byFam = {}; for (const s of f) (byFam[s.fam || 'Famille non renseignée'] ??= []).push(s);
      const fams = Object.keys(byFam).sort((a, b) => a.localeCompare(b));
      $('#sl').innerHTML = f.length ? fams.map(fm => `<div class="fam">${esc(fm)} <small style="color:var(--gris)">${byFam[fm].length}</small></div>` + byFam[fm].sort((a, b) => nameOf(a).localeCompare(nameOf(b))).map(spCard).join('')).join('') : '<div class="empty" style="grid-column:1/-1">Aucune espèce trouvée.</div>';
    };
    $('#q').oninput = draw; draw();
  });
}
function spCard(s, cls = '') {
  const ph = photoOf(s, true);
  return `<a class="sp ${cls}" href="#/f/${encodeURIComponent(s.id)}" style="text-decoration:none;color:inherit">
    ${ph ? `<img class="ph" src="${ph}" alt="" loading="lazy">` : `<div class="noph">Pas encore de photo</div>`}
    ${known(s.id) ? `<span class="dot">${I.check}</span>` : ''}
    <div class="t"><b>${names(s).main}</b>${names(s).sub ? `<span class="sub">${names(s).sub}</span>` : ''}</div></a>`;
}

let galIdx = 0;
function pageFiche(id) {
  const s = BY[id]; if (!s) return pageHome();
  const g = GBY[s.g];
  setTab('home');
  view().innerHTML = loadingHTML();
  loadGroup(s.g).then(() => {
    galIdx = 0;
    const tags = [];
    if (s.sub && s.sub !== s.fam) tags.push(`<span class="tag c">${esc(s.sub)}</span>`);
    if (s.fam) tags.push(`<span class="tag">${esc(s.fam)}</span>`);
    if (s.exo) tags.push(`<span class="tag warn">Espèce introduite</span>`);
    if (s.uicn && STAT.uicn[s.uicn]) tags.push(`<span class="tag ${STAT.uicn[s.uicn][1]}">UICN Guyane : ${STAT.uicn[s.uicn][0]}</span>`);
    if (s.prot && STAT.protection[s.prot]) tags.push(`<span class="tag">${STAT.protection[s.prot]}</span>`);
    if (s.ab && STAT.abondance[s.ab]) tags.push(`<span class="tag">${STAT.abondance[s.ab]}</span>`);
    if (s.venin && STAT.venin[s.venin]) tags.push(`<span class="tag ${s.venin === 'F' ? 'red' : s.venin === 'N' ? '' : 'warn'}">${STAT.venin[s.venin]}</span>`);
    if (s.statut) tags.push(`<span class="tag">${esc(s.statut)}</span>`);
    if (s.nObs) tags.push(`<span class="tag">${s.nObs.toLocaleString('fr-FR')} obs. iNat en Guyane</span>`);
    const kv = [['Taille', s.taille], ['Habitat', s.habitat], ['Alimentation', s.alim]].filter(x => x[1]);
    const confs = s.conf.map(c => { const t = SP.find(x => x.g === s.g && (x.vern === c || x.nom === c || nameOf(x).toLowerCase() === c.toLowerCase())); return t ? `<a href="#/f/${t.id}">${esc(c)}</a>` : esc(c); });
    const st = Store.d.sp[s.id];
    view().innerHTML = `<div class="fiche" style="--c:${g.c}">
      <a class="back" href="#/g/${s.g}/liste">${I.left.replace('<svg', '<svg width="18" height="18"')} ${g.nom}</a>
      ${s.pres.length ? `<div class="gal" id="gal"><img id="galimg" alt="${esc(nameOf(s))}"><div class="cred" id="galcred"></div>
        ${s.pres.length > 1 ? `<button class="nav l" id="gl">${I.left.replace('<svg', '<svg width="22" height="22"')}</button><button class="nav r" id="gr">${I.right.replace('<svg', '<svg width="22" height="22"')}</button>` : ''}</div>
        <div class="thumbs" id="th">${s.pres.map((p, i) => `<img src="${p.sm}" data-i="${i}" alt="" loading="lazy">`).join('')}</div>` : `<div class="gal" style="display:grid;place-items:center;color:#fff;font-weight:800">Pas encore de photo libre de droits</div>`}
      <h1 class="${latinFirst(s) ? 'lat' : ''}">${names(s).main}</h1>
      ${names(s).sub || (s.alt && s.alt.includes(' ')) ? `<div class="sci">${names(s).sub}${s.alt && s.alt.includes(' ') ? ` <small style="font-style:normal">(${s.g === 'chiropteres' ? 'guide' : 'synonyme'} : <i>${esc(s.alt)}</i>)</small>` : ''}</div>` : ''}
      ${s.vernInat ? `<div class="note">Nom courant sur iNaturalist : ${esc(s.vernInat)}</div>` : ''}
      <div class="meta">${tags.join('')}</div>
      ${st ? `<p class="note">En quiz : ${st.ok} bonne${st.ok > 1 ? 's' : ''} réponse${st.ok > 1 ? 's' : ''}, ${st.ko} erreur${st.ko > 1 ? 's' : ''}.</p>` : ''}
      <button class="vu ${Store.d.vu[s.id] ? 'on' : ''}" id="vu">${Store.d.vu[s.id] ? I.check : I.eye}<span>${Store.d.vu[s.id] ? 'Déjà observée' : 'Marquer comme déjà observée'}</span></button>
      ${s.sons.length ? `<div class="panel"><h3>${s.g === 'oiseaux' ? 'Chants et cris' : 'Chant'}</h3>${s.sons.map((x, i) => `<div class="son"><button class="play" data-u="${esc(x.u)}">${I.play}</button><div><b>${x.type ? esc(typeFR(x.type)) : 'Enregistrement'}${x.pays ? ' · ' + esc(PAYS[x.pays] || x.pays) : ''}${x.dur ? ' · ' + x.dur + ' s' : ''}</b><small>© ${esc(x.by || '')}${x.xc ? ` · <a href="https://xeno-canto.org/${x.xc}" target="_blank" rel="noopener">XC${x.xc}</a>` : ''}${x.lic ? ' · ' + (LICS[x.lic] || x.lic) : ''}</small></div></div>`).join('')}</div>` : ''}
      ${kv.length ? `<div class="panel"><h3>En bref</h3><dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>` : ''}
      ${s.crit.length ? `<div class="panel"><h3>Critères d'identification</h3><ul class="crit">${s.crit.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
      ${confs.length || s.confTxt ? `<div class="panel"><h3>Confusions possibles</h3>${confs.length ? `<p style="margin:0">${confs.join(', ')}</p>` : ''}${s.confTxt ? `<p class="wiki" style="margin:${confs.length ? '8px' : 0} 0 0">${esc(s.confTxt)}</p>` : ''}</div>` : ''}
      ${s.infos ? `<div class="panel"><h3>${s.sg === 'Micrathena & Gasteracantha' ? 'Description (femelle)' : s.g === 'membracides' ? 'Description' : s.g === 'scorpions' ? 'Répartition et remarques' : 'À savoir'}</h3><p class="wiki" style="margin:0">${esc(s.infos)}</p></div>` : ''}
      ${s.d && s.d.w && s.d.w.length > 90 ? `<div class="panel"><h3>Wikipédia</h3><p class="wiki" style="margin:0">${esc(s.d.w)}${s.d.w.length >= 418 ? '…' : ''}</p><p class="src">Résumé Wikipédia (CC BY-SA) via iNaturalist.</p></div>` : ''}
      ${s.d && s.d.pt.length ? `<div class="panel mapbox"><h3>Observations en Guyane</h3>${distMap(s.d.pt, g.c)}<p class="note" style="text-align:center">Localités des observations iNaturalist de qualité recherche (positions non masquées).</p></div>` : (s.carte ? `<div class="panel mapbox"><h3>Répartition</h3><img src="${esc(s.carte)}" alt="" style="max-width:300px;width:100%;margin:0 auto"></div>` : '')}
      <div class="panel" style="font-size:13.5px">${s.d ? `<a href="https://www.inaturalist.org/taxa/${s.d.t}" target="_blank" rel="noopener">Voir sur iNaturalist ${I.ext}</a>` : ''}
        <p class="src">Sources : ${esc(s.source)}${s.d ? ' ; photos iNaturalist (licences libres, auteurs cités)' : ''}.</p></div>
    </div>`;
    const show = i => { galIdx = (i + s.pres.length) % s.pres.length; const p = s.pres[galIdx]; $('#galimg').src = p.u; $('#galcred').innerHTML = (p.lab ? `<b>${esc(p.lab)}</b> · ` : '') + credit(p); $$('#th img').forEach(t => t.classList.toggle('on', +t.dataset.i === galIdx)); };
    if (s.pres.length) { show(0); $$('#th img').forEach(t => t.onclick = () => show(+t.dataset.i)); if ($('#gl')) { $('#gl').onclick = () => show(galIdx - 1); $('#gr').onclick = () => show(galIdx + 1); } }
    $('#vu').onclick = () => { if (Store.d.vu[s.id]) delete Store.d.vu[s.id]; else Store.d.vu[s.id] = 1; Store.save(); pageFiche(id); };
    $$('.son .play').forEach(b => b.onclick = () => toggleAudio(b.dataset.u, b));
  });
}
function distMap(pts, col) {
  const C = CARTE, P = (lo, la) => [((lo - C.LON0) * C.K * C.C).toFixed(1), ((C.LAT0 - la) * C.K).toFixed(1)];
  return `<svg viewBox="-6 -6 ${C.W + 12} ${C.H + 12}"><path d="${C.d}" fill="#dfeccb" stroke="#2f8a52" stroke-width="1.5" stroke-linejoin="round"/>
    ${pts.map(([lo, la]) => { const [x, y] = P(lo, la); return `<circle cx="${x}" cy="${y}" r="3.6" fill="${col}" fill-opacity=".8" stroke="#fff" stroke-width=".8"/>`; }).join('')}</svg>`;
}

const typeFR = t => t.replace(/\bsong\b/g, 'chant').replace(/\bcalls?\b/g, 'cri').replace(/\bflight\b/g, 'en vol').replace(/\bnocturnal\b/g, 'nocturne').replace(/\balarm\b/g, 'alarme').replace(/\bdawn\b/g, 'aube').replace(/\bduet\b/g, 'duo');
/* ================= audio ================= */
let AUDIO = null, AUDIO_BTN = null;
function stopAudio() { if (AUDIO) { AUDIO.pause(); AUDIO = null; } if (AUDIO_BTN) { AUDIO_BTN.innerHTML = I.play; AUDIO_BTN.classList.remove('playing'); AUDIO_BTN = null; } }
function toggleAudio(u, btn) {
  if (AUDIO && AUDIO_BTN === btn) { stopAudio(); return; }
  stopAudio();
  AUDIO = new Audio(u); AUDIO_BTN = btn; btn.innerHTML = I.pause; btn.classList.add('playing');
  AUDIO.play().catch(() => { toast('Lecture impossible (hors connexion ?)'); stopAudio(); });
  AUDIO.onended = () => stopAudio();
}

/* ================= quiz ================= */
let Q = null;
const FMT_N = { serie: 10, serie20: 20 };
function startQuiz(o) {
  const pool = poolFor(o);
  if (pool.length < 4) return toast('Pas assez d\'espèces pour ce choix.');
  Q = { ...o, pool, i: 0, score: 0, lives: 3, done: [], n: FMT_N[o.fmt] || Infinity, end: o.fmt === 'chrono' ? Date.now() + 60000 : 0, used: new Set() };
  nextQ();
}
function startDefi() {
  if (Store.d.defi[today()]) { toast('Défi déjà joué aujourd\'hui'); location.hash = '#/'; return; }
  view().innerHTML = loadingHTML('Préparation du défi…');
  loadAll().then(() => {
    const r = rng(hashStr('defi' + today()));
    const pool = SP.filter(s => s.quizPh.length && (s.g !== 'oiseaux' || s.nObs >= 25) && (s.g !== 'araignees' || s.sub !== 'Autres araignées'));
    const targets = [];
    for (const g of seededShuffle(GROUPS, r).concat(seededShuffle(GROUPS, r))) {
      if (targets.length >= 10) break;
      const c = seededShuffle(pool.filter(s => s.g === g.id && !targets.includes(s)), r)[0]; if (c) targets.push(c);
    }
    Q = { gs: [], defi: true, mode: 'photo', fmt: 'serie', expert: false, pool, targets, i: 0, score: 0, lives: 3, done: [], n: targets.length, end: 0, used: new Set(), r };
    nextQ();
  });
}
function chooseTarget() {
  if (Q.defi) return Q.targets[Q.i];
  const fresh = Q.pool.filter(s => !Q.used.has(s.id));
  const cand = fresh.length ? fresh : Q.pool;
  const w = cand.map(s => { const st = Store.d.sp[s.id]; return !st ? 2 : st.ko > st.ok ? 3 : st.ok >= 3 ? 0.6 : 1.3; });
  let x = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cand.length; i++) { x -= w[i]; if (x <= 0) return cand[i]; }
  return cand[cand.length - 1];
}
function distractors(t) {
  const src = Q.defi ? SP.filter(s => s.quizPh.length) : Q.pool;
  let base = src.filter(s => s.g === t.g && s.id !== t.id && nameOf(s) !== nameOf(t));
  if (base.length < 3) base = SP.filter(s => s.g === t.g && s.id !== t.id && (Q.mode === 'chant' ? s.sons.length : s.quizPh.length));
  let out = [];
  const sameSub = base.filter(s => s.sub && s.sub === t.sub);
  if (sameSub.length >= 3 && (['araignees', 'reptiles', 'membracides', 'scorpions'].includes(t.g) || Math.random() < .6)) base = sameSub;
  if (Q.expert || Q.defi) {
    const sameGen = base.filter(s => s.nom.split(' ')[0] === t.nom.split(' ')[0]);
    const sameFam = base.filter(s => s.fam && s.fam === t.fam);
    out = shuffle(sameGen).slice(0, 2);
    out = out.concat(shuffle(sameFam.filter(s => !out.includes(s)))).slice(0, 3);
  }
  if (out.length < 3) out = out.concat(shuffle(base.filter(s => !out.includes(s)))).slice(0, 3);
  return out;
}
// photo suivante d'une espèce (bouton « changer de photo »)
function nextPhoto(s, cur) { const ph = s.quizPh; if (ph.length < 2) return cur; const i = ph.indexOf(cur); return ph[(i + 1 + Math.floor(Math.random() * Math.min(3, ph.length - 1))) % ph.length] === cur ? ph[(i + 1) % ph.length] : ph[(i + 1 + Math.floor(Math.random() * Math.min(3, ph.length - 1))) % ph.length]; }
const credShort = p => esc(p.local ? p.by : '© ' + p.by);
function nextQ() {
  stopAudio();
  if (Q.fmt === 'chrono' && Date.now() > Q.end) return endQuiz();
  if (Q.i >= Q.n || (Q.fmt === 'survie' && Q.lives <= 0)) return endQuiz();
  const t = chooseTarget(); Q.used.add(t.id);
  const opts = shuffle([t, ...distractors(t)]);
  const g = GBY[t.g];
  Q.cur = { t, opts, answered: false };
  const back = Q.defi ? '#/' : Q.multi ? '#/multi' : '#/g/' + Q.gs[0];
  const head = `<div class="qtop"><a class="back" style="margin:0" href="${back}">${I.left.replace('<svg', '<svg width="20" height="20"')}</a>
    <div class="prog"><i style="width:${Q.n < Infinity ? Q.i / Q.n * 100 : Q.fmt === 'chrono' ? Math.max(0, (Q.end - Date.now()) / 600) : 100}%"></i></div>
    ${Q.fmt === 'survie' ? `<div class="lives">${[0, 1, 2].map(k => I.heart.replace('<svg', `<svg class="${k < Q.lives ? '' : 'off'}"`)).join('')}</div>` : ''}
    <div class="cnt" id="cnt">${Q.fmt === 'chrono' ? Math.ceil((Q.end - Date.now()) / 1000) + ' s' : Q.n < Infinity ? `${Q.i + 1}/${Q.n}` : Q.score}</div></div>`;
  const multiLab = Q.defi || (Q.gs && Q.gs.length > 1) ? `${esc(g.nom)} : ` : '';
  let body = '';
  if (Q.mode === 'nom') {
    Q.cur.ph = Object.fromEntries(opts.map(s => [s.id, pick(s.quizPh)]));
    const n = names(t);
    body = `<div class="qq">${multiLab}laquelle est <span class="qname">${n.main}</span>${n.sub ? ` <span class="qsub">(${n.sub})</span>` : ''} ?</div>
      <div class="pchoices">${opts.map(s => `<button class="pchoice" data-id="${s.id}"><img src="${Q.cur.ph[s.id].u}" alt=""></button>`).join('')}</div>
      <button class="swap" id="swap">${I.photo} Changer les photos</button>`;
  } else {
    if (Q.mode === 'chant') {
      Q.cur.son = pick(t.sons);
      body = `<div class="qbox audio"><div style="text-align:center"><button class="bigplay" id="bp">${I.play}</button><p>Écoute et trouve l'espèce</p></div></div>`;
    } else {
      Q.cur.p = pick(t.quizPh);
      body = `<div class="qbox"><img id="qimg" src="${Q.cur.p.u}" alt="Photo à identifier"><div class="cred" id="qcred">${credShort(Q.cur.p)}</div>
        ${t.quizPh.length > 1 ? `<button class="swap over" id="swap" title="Changer de photo">${I.photo}<span>Autre photo</span></button>` : ''}</div>`;
    }
    body += `<div class="qq">${multiLab}quelle espèce ?</div>
      <div class="choices">${opts.map(s => { const n = names(s); return `<button class="choice" data-id="${s.id}"><b>${n.main}</b>${n.sub ? `<span class="sub">${n.sub}</span>` : ''}</button>`; }).join('')}</div>`;
  }
  view().innerHTML = `<div style="--c:${g.c}">${head}${body}<div id="fb"></div></div>`;
  $$('.choice,.pchoice').forEach(b => b.onclick = () => answer(b.dataset.id));
  const sw = $('#swap');
  if (sw) sw.onclick = () => {
    if (Q.mode === 'nom') { for (const s of opts) { Q.cur.ph[s.id] = nextPhoto(s, Q.cur.ph[s.id]); $(`.pchoice[data-id="${s.id}"] img`).src = Q.cur.ph[s.id].u; } }
    else { Q.cur.p = nextPhoto(t, Q.cur.p); $('#qimg').src = Q.cur.p.u; $('#qcred').innerHTML = credShort(Q.cur.p); }
  };
  if (Q.mode === 'chant') { const bp = $('#bp'); bp.onclick = () => toggleAudio(Q.cur.son.u, bp); toggleAudio(Q.cur.son.u, bp); }
  if (Q.fmt === 'chrono') { clearInterval(Q.tick); Q.tick = setInterval(() => { const c = $('#cnt'); const left = Math.ceil((Q.end - Date.now()) / 1000); if (c) c.textContent = Math.max(0, left) + ' s'; const pr = $('.qtop .prog i'); if (pr) pr.style.width = Math.max(0, (Q.end - Date.now()) / 600) + '%'; if (left <= 0) { clearInterval(Q.tick); if (!Q.cur.answered) endQuiz(); } }, 250); }
}
function answer(id) {
  if (!Q.cur || Q.cur.answered) return;
  Q.cur.answered = true;
  const t = Q.cur.t, ok = id === t.id;
  const st = Store.sp(t.id), first = st.ok === 0;
  if (ok) { st.ok++; Q.score++; } else { st.ko++; Q.lives--; }
  st.last = Date.now();
  Q.done.push({ id: t.id, ok });
  Q.i++;
  $$('.choice,.pchoice').forEach(b => { b.classList.add(b.dataset.id === t.id ? 'ok' : b.dataset.id === id ? 'ko' : 'dim'); b.disabled = true; });
  if (Q.mode === 'nom') $$('.pchoice').forEach(b => { const s = BY[b.dataset.id]; b.insertAdjacentHTML('beforeend', `<span class="lab">${names(s).main}</span>`); });
  const ph = Q.mode === 'chant' ? photoOf(t, true) : '';
  const n = names(t);
  $('#fb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'ko'}">${ph ? `<img src="${ph}" alt="">` : ''}<div>${ok ? (first ? 'Bravo, nouvelle espèce reconnue !' : 'Bonne réponse !') : 'Raté…'} C'était <a href="#/f/${t.id}" target="_blank"><b>${n.main}</b></a>${n.sub ? ` (${n.sub})` : ''}.
    ${Q.mode === 'chant' && Q.cur.son ? `<small style="display:block;font-weight:600;margin-top:3px">Enregistrement © ${esc(Q.cur.son.by || '')}${Q.cur.son.xc ? ' · XC' + Q.cur.son.xc : ''}</small>` : ''}</div>
    <button class="next" id="nx">${Q.fmt === 'chrono' || Q.i < Q.n && !(Q.fmt === 'survie' && Q.lives <= 0) ? 'Suivant' : 'Résultat'}</button></div>`;
  Store.save();
  $('#nx').onclick = nextQ;
  if (Q.fmt === 'chrono' && ok) setTimeout(() => { if (Q && Q.cur && Q.cur.t === t && $('#nx')) nextQ(); }, 700);
}
function endQuiz() {
  clearInterval(Q.tick); stopAudio();
  if (Q.defi) Store.d.defi[today()] = { score: Q.score };
  Store.save();
  const g = Q.gs && Q.gs.length === 1 ? GBY[Q.gs[0]] : null;
  const titre = Q.defi ? 'Défi du jour' : g ? g.nom : 'Kwizz multitaxon';
  const back = Q.multi ? '#/multi' : g ? '#/g/' + g.id : '#/';
  view().innerHTML = `<div class="result" style="--c:${g ? g.c : 'var(--foret)'}">
    <div class="qq" style="text-align:center">${titre}</div>
    <div class="big">${Q.score}${Q.n < Infinity ? '/' + Q.n : ''}</div>
    <div>${Q.fmt === 'chrono' ? 'bonnes réponses en 60 s' : Q.fmt === 'survie' ? 'bonnes réponses avant de perdre tes 3 vies' : 'bonnes réponses'}</div>
    <div class="rlist">${Q.done.map(d => spCard(BY[d.id], d.ok ? 'ok' : 'ko')).join('')}</div>
    ${Q.defi ? `<a class="cta" href="#/">Retour à l'accueil</a>` : `<button class="cta" id="again">Rejouer</button><a class="cta alt" href="${back}">Changer de mode</a>`}
  </div>`;
  const a = $('#again'); if (a) a.onclick = () => startQuiz({ ...Q, subs: Q.subs });
}

/* ================= carnet ================= */
function pageCarnet() {
  setTab('carnet');
  view().innerHTML = loadingHTML();
  loadAll().then(() => {
    const vus = SP.filter(s => Store.d.vu[s.id]).sort((a, b) => a.g.localeCompare(b.g) || nameOf(a).localeCompare(nameOf(b)));
    const rev = SP.filter(s => toReview(s.id));
    view().innerHTML = `<div class="sec" style="margin-top:4px"><h2>Mon carnet</h2></div>
      <div class="cstats">${GROUPS.map(g => { const sp = SP.filter(s => s.g === g.id); const v = sp.filter(s => Store.d.vu[s.id]).length; return `<a class="cstat" style="--c:${g.c};text-decoration:none;color:inherit" href="#/g/${g.id}/liste"><b>${v}<small style="display:inline;font-size:15px"> / ${sp.length}</small></b><span>${g.nom}</span><small>déjà observées · ${sp.filter(s => known(s.id)).length} reconnues en quiz</small></a>`; }).join('')}</div>
      <div class="sec"><h2>Déjà observées</h2></div>
      ${vus.length ? `<div class="splist">${vus.map(s => spCard(s)).join('')}</div>` : `<div class="empty">Aucune espèce cochée pour l'instant. Ouvre une fiche et touche « Marquer comme déjà observée ».</div>`}
      <div class="sec"><h2>À retravailler</h2></div>
      ${rev.length ? `<div class="splist">${rev.map(s => spCard(s, 'ko')).join('')}</div>` : `<div class="empty">Rien à retravailler : les espèces ratées en quiz apparaîtront ici.</div>`}
      <div class="panel"><h3>Sauvegarde</h3><p class="note" style="margin-top:0">Ta progression est enregistrée sur cet appareil. Tu peux l'exporter pour la transférer.</p>
        <div class="chips"><button class="chip" id="exp">Exporter</button><button class="chip" id="imp">Importer</button><button class="chip" id="raz" style="color:var(--ko)">Effacer ma progression</button></div></div>`;
    $('#exp').onclick = async () => { const t = btoa(unescape(encodeURIComponent(JSON.stringify(Store.d)))); try { await navigator.clipboard.writeText(t); toast('Code de sauvegarde copié dans le presse-papiers'); } catch (e) { prompt('Copie ce code :', t); } };
    $('#imp').onclick = () => { const t = prompt('Colle ton code de sauvegarde :'); if (!t) return; try { const d = JSON.parse(decodeURIComponent(escape(atob(t.trim())))); localStorage.setItem(Store.k, JSON.stringify(d)); Store.load(); toast('Progression importée'); pageCarnet(); } catch (e) { toast('Code invalide'); } };
    $('#raz').onclick = () => { if (confirm('Effacer toute ta progression (quiz et carnet) ?')) { localStorage.removeItem(Store.k); Store.load(); toast('Progression effacée'); pageCarnet(); } };
  });
}

/* ================= guides ================= */
function pageGuides() {
  setTab('guides');
  view().innerHTML = `<div class="sec" style="margin-top:4px"><h2>Guides</h2></div>
    <p class="note" style="margin-top:0">Les guides d'identification de Guyane, en libre accès sur <a href="https://naturatheque.fr/bibliotheque-naturaliste/" target="_blank" rel="noopener">Naturathèque</a>. Les textes des fiches en sont tirés.</p>
    ${GROUPS.map(g => { const gs = GUIDES.filter(x => x.g === g.id); return gs.length ? `<div class="sec"><h2 style="font-size:19px;color:${g.c}">${g.nom}</h2></div><div class="guides">${gs.map(x => `<${x.u ? `a href="${x.u}" target="_blank" rel="noopener"` : 'div'} class="guide" style="--c:${g.c}"><span class="gi">${I.guide}</span><span><b>${esc(x.t)}</b><small>${x.u ? 'PDF · Naturathèque' : 'Guide transmis par l\'auteur'}</small></span></${x.u ? 'a' : 'div'}>`).join('')}</div>` : ''; }).join('')}
    <div class="panel"><h3>Crédits</h3><p class="wiki" style="margin:0">Photos : contributeurs iNaturalist (licences Creative Commons, auteur cité sous chaque photo), guides Amphibiens, Serpents et Micrathena de Guyane avec l'accord des auteurs. Chants : contributeurs xeno-canto (licences CC). Listes d'espèces : Faune-Guyane, Naturathèque et catalogues cités sur chaque fiche.</p></div>`;
}

/* ================= démarrage ================= */
async function init() {
  document.body.innerHTML = `
  <header class="top"><div class="top-in">
    <a class="brand" href="#/"><img src="assets/logo-blanc.svg" alt=""><span><b>BÈT KWIZZ</b><small>Faune de Guyane</small></span></a>
    <span class="grow"></span>
  </div></header>
  <main id="view">${loadingHTML()}</main>
  <nav class="tabs">
    <a href="#/" data-t="home">${I.home}Jouer</a>
    <a href="#/carnet" data-t="carnet">${I.book}Carnet</a>
    <a href="#/guides" data-t="guides">${I.guide}Guides</a>
  </nav>`;
  try { await loadBase(); } catch (e) { view().innerHTML = '<div class="empty">Impossible de charger les données. Vérifie ta connexion.</div>'; return; }
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
}
init();
