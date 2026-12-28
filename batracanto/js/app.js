/* Batracanto — reconnaissance hors connexion des chants d'anoures de Guyane.
   Chaîne : micro ou fichier -> fenêtres de 3 s à 48 kHz -> empreinte BirdNET 2.4 (1024 valeurs, LiteRT.js, sur l'appareil)
   -> classifieur Guyane -> ajustement par le lieu, le mois, l'heure et le milieu. */
import { loadLiteRt, loadAndCompile, Tensor } from '../vendor/litert/index.js';

const APP_VERSION = '0.1 (28/12/2026)';
const SR = 48000, WIN = 3 * SR, HOP = 1.5, KEEP_S = 30;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_C = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const HABS = { foret: 'Forêt', crique: 'Crique, rivière', mare: 'Mare, marais', savane: 'Savane', 'savane-roche': 'Savane-roche', littoral: 'Littoral', anthropique: 'Village, jardin' };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('batra:' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('batra:' + k, JSON.stringify(v)); } catch (e) { } } };
const fmtT = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const hhmm = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

let SP = [], BYID = {}, CLF = null, MODEL = null;
const S = { loc: store.get('loc', null), habs: new Set(store.get('habs', [])), prior: store.get('prior', true), sens: store.get('sens', 0.5),
  session: {}, clips: {}, running: false, log: store.get('log', []) };
const thr = () => 0.15 + (1 - S.sens) * 0.6;   // sensibilité 0..1 -> seuil 75 %..15 %

/* ---------------- chargement ---------------- */
function prog(p, txt) { $('#loadbar').style.width = (p * 100).toFixed(0) + '%'; if (txt) $('#loading span').textContent = txt; }
async function boot() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  netState(); addEventListener('online', netState); addEventListener('offline', netState);
  tabs(); ctxUI();
  prog(0.05, 'Chargement des espèces…');
  const [sp, clf] = await Promise.all([fetch('data/especes.json').then(r => r.json()), fetch('model/clf.json').then(r => r.json())]);
  SP = sp; BYID = Object.fromEntries(SP.map(s => [s.id, s]));
  CLF = clf; CLF.K = clf.species.length;
  for (const m of CLF.models) for (const L of m.layers) L.Wf = b64f32(L.W);
  renderSpecies(); renderAbout(); renderLog();
  prog(0.15, 'Chargement du moteur (une seule fois, puis hors connexion)…');
  await loadLiteRt(new URL('../vendor/litert/wasm/', import.meta.url).href);
  prog(0.3, 'Chargement du modèle d\'écoute (25 Mo, une seule fois)…');
  const buf = await fetchProgress('model/embed.tflite', p => prog(0.3 + 0.6 * p));
  MODEL = await loadAndCompile(buf, { accelerator: 'wasm' });
  await embed(new Float32Array(WIN));   // préchauffage
  prog(1, 'Prêt');
  $('#loading').hidden = true; $('#btn-rec').disabled = false; $('#lbl-file').classList.remove('off');
  status('Prêt. Le modèle tourne sur ton appareil : aucune connexion nécessaire.');
  document.body.dataset.ready = '1';
}
function b64f32(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); }
async function fetchProgress(url, cb) {
  const r = await fetch(url); const n = +r.headers.get('content-length') || 25e6;
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; cb(Math.min(1, got / n)); }
  const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
function netState() { $('#netstate').textContent = navigator.onLine ? '' : 'hors connexion ✓'; }

/* ---------------- modèle ---------------- */
async function embed(x48) {
  const t = new Tensor(x48, [1, WIN]); const [o] = await MODEL.run(t); const e = new Float32Array(await o.data());
  t.delete(); o.delete(); return e;
}
function classify(e) {   // moyenne des modèles ; chaque modèle = normalisation + couches denses (relu), sortie sigmoïde
  const K = CLF.K, acc = new Float32Array(K);
  for (const m of CLF.models) {
    let h = new Float32Array(e.length); for (let i = 0; i < e.length; i++) h[i] = (e[i] - m.mean[i]) / m.scale[i];
    m.layers.forEach((L, li) => {
      const o = new Float32Array(L.out), W = L.Wf, n = L.in;
      for (let k = 0; k < L.out; k++) { let s = L.b[k]; const off = k * n; for (let i = 0; i < n; i++) s += h[i] * W[off + i]; o[k] = s; }
      if (li < m.layers.length - 1) for (let k = 0; k < o.length; k++) o[k] = o[k] > 0 ? o[k] : 0;
      h = o;
    });
    for (let k = 0; k < K; k++) acc[k] += 1 / (1 + Math.exp(-h[k])) / CLF.models.length;
  }
  return acc;
}
/* Facteur « probable ici, maintenant » : multiplie la cote (odds) du classifieur. Mêmes règles que l'évaluation (REPORT.md). */
function priorFactor(s, date = new Date(), loc = S.loc) {
  if (!S.prior) return { f: 1, why: [] };
  let f = 1; const why = [], P = CLF.prior || {};
  const m = date.getMonth(), ph = s.ph && s.ph.length === 12 ? +s.ph[m] : null;
  if (ph === 0) { f *= P.mois0 ?? 0.6; why.push('peu observée en ' + MOIS[m]); }
  const h = date.getHours(), nuit = h >= 18 || h < 6;
  if (s.act && s.act.length && !s.act.includes(nuit ? 'nuit' : 'jour')) { f *= P.heure ?? 0.5; why.push(nuit ? 'espèce plutôt diurne' : 'espèce plutôt nocturne'); }
  if (loc && s.nobs >= 5) {
    const d = nearestObs(s, loc);
    if (d > (P.dloin ?? 60)) { f *= P.loin ?? 0.35; why.push(`aucune observation iNat à moins de ${Math.round(d)} km`); }
    else if (d <= 25) { f *= P.pres ?? 1.15; why.push(`observée à ${Math.max(1, Math.round(d))} km`); }
  }
  if (S.habs.size && s.hab && s.hab.length && !s.hab.some(x => S.habs.has(x))) { f *= P.milieu ?? 0.5; why.push('milieu inhabituel'); }
  return { f, why };
}
function nearestObs(s, loc) {
  let best = 1e9; const cl = Math.cos(loc.lat * Math.PI / 180);
  for (const k in s.grid) { const [a, o] = k.split(',').map(Number); const d = Math.hypot((a - loc.lat) * 111, (o - loc.lon) * 111 * cl); if (d < best) best = d; }
  return best;
}
function adjust(p, s, date) { const { f } = priorFactor(s, date); const od = p / (1 - p + 1e-9) * f; return od / (1 + od); }
function score(e, date = new Date()) {
  const p = classify(e), out = [];
  CLF.species.forEach((id, k) => { const s = BYID[id]; if (s) out.push({ id, p: adjust(p[k], s, date), raw: p[k] }); });
  return out.sort((a, b) => b.p - a.p);
}

/* ---------------- audio ---------------- */
async function resample(x, rate) {   // Float32Array -> 48 kHz (rééchantillonnage du navigateur)
  if (rate === SR) return x;
  const ab = new AudioBuffer({ length: x.length, numberOfChannels: 1, sampleRate: rate }); ab.copyToChannel(x, 0);
  return to48k(ab);
}
async function to48k(buf) {
  const len = Math.ceil(buf.duration * SR);
  const oc = new OfflineAudioContext(1, Math.max(len, 1), SR); const src = oc.createBufferSource(); src.buffer = buf; src.connect(oc.destination); src.start();
  return (await oc.startRendering()).getChannelData(0);
}
function fit(x) { if (x.length >= WIN) return x.slice(0, WIN); const y = new Float32Array(WIN); y.set(x); return y; }

let AC = null, stream = null, proc = null, analyser = null, ring = null, ringPos = 0, filled = 0, ringRate = 48000, tick = null, busy = false, wake = null, t0rec = 0;
function lastSamples(sec) {
  const n = Math.min(Math.round(sec * ringRate), filled, ring.length), out = new Float32Array(n);
  let st = (ringPos - n + ring.length) % ring.length;
  for (let i = 0; i < n; i++) { out[i] = ring[st]; st = (st + 1) % ring.length; }
  return out;
}
async function startRec() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  } catch (e) { status('Micro refusé ou indisponible : ' + e.message); return; }
  AC = new (window.AudioContext || window.webkitAudioContext)(); ringRate = AC.sampleRate;
  if (AC.state === 'suspended') await AC.resume();
  const src = AC.createMediaStreamSource(stream);
  analyser = AC.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0; src.connect(analyser);
  ring = new Float32Array(Math.ceil(ringRate * KEEP_S)); ringPos = 0; filled = 0;
  proc = AC.createScriptProcessor(4096, 1, 1);
  proc.onaudioprocess = ev => { const d = ev.inputBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) { ring[ringPos] = d[i]; ringPos = (ringPos + 1) % ring.length; } filled += d.length; };
  src.connect(proc); const mute = AC.createGain(); mute.gain.value = 0; proc.connect(mute); mute.connect(AC.destination);
  S.running = true; t0rec = Date.now(); $('#btn-rec').classList.add('rec'); $('#btn-rec b').textContent = 'Arrêter'; $('#btn-save').hidden = false; $('#rec-time').textContent = '0:00';
  status('À l\'écoute… les espèces s\'affichent toutes les 1,5 s.');
  try { wake = await navigator.wakeLock?.request('screen'); } catch (e) { }
  drawLiveSpec();
  tick = setInterval(async () => {
    $('#rec-time').textContent = fmtT((Date.now() - t0rec) / 1000);
    if (busy || filled < 3 * ringRate) return; busy = true;
    try {
      const x = fit(await resample(lastSamples(3), ringRate)); const e = await embed(x); const sc = score(e);
      record(sc, Date.now(), null, x); showNow(sc);
    } catch (err) { status('Erreur d\'analyse : ' + err.message); }
    busy = false;
  }, HOP * 1000);
}
function stopRec() {
  S.running = false; clearInterval(tick);
  try { proc && proc.disconnect(); stream && stream.getTracks().forEach(t => t.stop()); AC && AC.close(); wake && wake.release(); } catch (e) { }
  $('#btn-rec').classList.remove('rec'); $('#btn-rec b').textContent = 'Écouter'; $('#btn-save').hidden = true;
  status('Écoute arrêtée. Elle est enregistrée dans ton carnet.'); $('#now').innerHTML = ''; saveLog('Écoute');
}
async function saveLast() {   // les 30 dernières secondes en WAV, pour garder une preuve ou l'envoyer à un expert
  const x = lastSamples(KEEP_S); const name = `batracanto_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`;
  download(wav(x, ringRate), name); status(`Les ${Math.round(x.length / ringRate)} dernières secondes sont enregistrées (${name}).`);
}
function wav(x, rate) {
  const b = new ArrayBuffer(44 + x.length * 2), v = new DataView(b), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + x.length * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
  return new Blob([b], { type: 'audio/wav' });
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }

function specColor(v) { return [20 + 200 * v * v, 25 + 215 * v, 18 + 70 * v * (1 - v) + 40 * v * v * v]; }
function drawAxis(g, W, H, fmax) {
  g.fillStyle = 'rgba(232,241,234,.6)'; g.font = `${10 * devicePixelRatio}px system-ui`;
  for (let k = 2; k < fmax / 1000; k += 2) { const y = H * (1 - k * 1000 / fmax); g.fillRect(0, y, 6 * devicePixelRatio, 1); g.fillText(k + ' kHz', 8 * devicePixelRatio, y + 4 * devicePixelRatio); }
}
function drawLiveSpec() {
  const cv = $('#spec'), g = cv.getContext('2d'); cv.width = cv.clientWidth * devicePixelRatio; cv.height = 160 * devicePixelRatio;
  const bins = new Float32Array(analyser.frequencyBinCount), fmax = 12000, nb = Math.floor(fmax / (AC.sampleRate / 2) * bins.length);
  const ov = document.createElement('canvas'); ov.width = cv.width; ov.height = cv.height; const og = ov.getContext('2d'); og.fillStyle = '#06100b'; og.fillRect(0, 0, ov.width, ov.height);
  const col = og.createImageData(2, cv.height);
  const step = () => {
    if (!S.running) return; analyser.getFloatFrequencyData(bins);
    og.drawImage(ov, -2, 0);
    for (let y = 0; y < cv.height; y++) {
      const db = bins[Math.floor((1 - y / cv.height) * nb)], v = Math.max(0, Math.min(1, (db + 105) / 70)), [r, gg, b] = specColor(v);
      for (let x = 0; x < 2; x++) { const j = (y * 2 + x) * 4; col.data[j] = r; col.data[j + 1] = gg; col.data[j + 2] = b; col.data[j + 3] = 255; }
    }
    og.putImageData(col, ov.width - 2, 0); g.drawImage(ov, 0, 0); drawAxis(g, cv.width, cv.height, fmax);
    requestAnimationFrame(step);
  }; step();
}
function specImage(cv, y, fmax = 12000, H = 160) {   // spectrogramme d'un signal 48 kHz (FFT 1024 points, 70 dB d'échelle)
  const g = cv.getContext('2d'); cv.width = Math.max(200, cv.clientWidth * devicePixelRatio); cv.height = H * devicePixelRatio;
  const N = 1024, cols = cv.width, Hh = cv.height, kmax = Math.floor(fmax / (SR / 2) * N / 2), hop = Math.max(1, (y.length - N) / cols);
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), M = [];
  let mx = -1e9;
  for (let c = 0; c < cols; c++) {
    const re = new Float32Array(N), im = new Float32Array(N), o = Math.floor(c * hop); if (o + N > y.length) break;
    for (let i = 0; i < N; i++) re[i] = y[o + i] * win[i];
    fft(re, im); const cc = new Float32Array(kmax);
    for (let k = 0; k < kmax; k++) { cc[k] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-12); if (cc[k] > mx) mx = cc[k]; }
    M.push(cc);
  }
  const img = g.createImageData(cols, Hh);
  M.forEach((cc, c) => { for (let r = 0; r < Hh; r++) { const v = Math.max(0, Math.min(1, (cc[Math.floor((1 - r / Hh) * (kmax - 1))] - mx + 70) / 70)), [R, G, B] = specColor(v), j = (r * cols + c) * 4; img.data[j] = R; img.data[j + 1] = G; img.data[j + 2] = B; img.data[j + 3] = 255; } });
  g.putImageData(img, 0, 0); drawAxis(g, cv.width, cv.height, fmax);
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], k = i + j + len / 2, vr = re[k] * cr - im[k] * ci, vi = re[k] * ci + im[k] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[k] = ur - vr; im[k] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}

let fileRun = 0;
async function analyseFile(f) {
  if (!MODEL) return;
  if (S.running) stopRec();
  const run = ++fileRun;
  status('Décodage de ' + f.name + '…'); $('#btn-stopfile').hidden = false;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const buf = await ac.decodeAudioData(await f.arrayBuffer()); ac.close();
    const y = await to48k(buf); const dur = y.length / SR, maxd = Math.min(dur, 20 * 60);
    specImage($('#spec'), y.subarray(0, Math.min(y.length, 60 * SR)));
    const n = Math.max(1, Math.floor((Math.max(maxd, 3) - 3) / HOP) + 1);
    const t0 = f.lastModified ? new Date(f.lastModified) : new Date(); const tStart = performance.now();
    S.fileName = f.name; S.fileDur = Math.max(maxd, 3);
    for (let i = 0; i < n; i++) {
      if (run !== fileRun) return;
      const s = Math.round(i * HOP * SR), x = fit(y.subarray(s, s + WIN)); const e = await embed(x);
      record(score(e, t0), null, i * HOP, x);
      if (i % 4 === 0) { const el = (performance.now() - tStart) / 1000, rest = el / (i + 1) * (n - i - 1); status(`Analyse : ${fmtT(i * HOP)} / ${fmtT(maxd)} — encore ~${Math.ceil(rest)} s`); timeline(); await new Promise(r => setTimeout(r)); }
    }
    const nf = Object.keys(S.session).length;
    status(`Fichier analysé : ${fmtT(maxd)}${dur > maxd ? ' (les 20 premières minutes)' : ''}. ` + (nf ? 'Touche une espèce pour réécouter l\'extrait reconnu.' : 'Aucune espèce au-dessus du seuil : essaie une sensibilité plus haute.'));
    timeline(); saveLog(f.name);
  } catch (err) { status('Impossible de lire ce fichier : ' + err.message); }
  $('#btn-stopfile').hidden = true;
}

/* ---------------- résultats ---------------- */
function record(sc, date, tFile, clip) {
  const T = thr();
  for (const r of sc) {
    if (r.p < T) break;
    const o = S.session[r.id] || (S.session[r.id] = { id: r.id, max: 0, n: 0, last: null, times: [] });
    if (r.p > o.max && clip) S.clips[r.id] = { x: clip.slice(), t: tFile, d: date, p: r.p };
    o.max = Math.max(o.max, r.p); o.n++; o.last = date || o.last; if (tFile != null) o.times.push([tFile, r.p]);
  }
  renderResults();
}
function showNow(sc) {
  const top = sc.filter(r => r.p >= thr()).slice(0, 4);
  $('#now').innerHTML = top.length ? top.map(r => `<span><i>${esc(BYID[r.id].nom)}</i> ${Math.round(r.p * 100)} %</span>`).join('') : '<span class="quiet">rien de reconnu dans les 3 dernières secondes</span>';
}
function confCls(p) { return p >= 0.7 ? '' : p >= 0.45 ? 'mid' : 'low'; }
function photoTag(s, cls = '') { return s.photo ? `<img class="${cls}" loading="lazy" crossorigin="anonymous" src="${esc(s.photo.u)}" alt="">` : `<div class="thumb ${cls}"></div>`; }
function fiab(s) { return s.fiab === 'bonne' ? '' : s.fiab === 'moyenne' ? '<span class="badge mid">fiabilité moyenne</span>' : '<span class="badge">peu fiable</span>'; }
let rrT = 0;
function renderResults() {
  if (rrT) return; rrT = requestAnimationFrame(() => {
    rrT = 0; const L = Object.values(S.session).sort((a, b) => b.max - a.max);
    $('#n-res').textContent = L.length ? `(${L.length})` : '';
    $('#results').innerHTML = L.length ? L.map(o => {
      const s = BYID[o.id];
      return `<div class="res" data-id="${o.id}">${photoTag(s)}<div class="t"><div class="lat">${esc(s.nom)}${fiab(s)}</div>
      <div class="vern">${esc(s.vern || '')} · ${o.n} fenêtre${o.n > 1 ? 's' : ''}${o.last ? ' · ' + hhmm(o.last) : ''}</div><div class="conf ${confCls(o.max)}"><i style="width:${o.max * 100}%"></i></div></div>
      <div class="pct">${Math.round(o.max * 100)} %</div>${S.clips[o.id] ? `<button class="play clip" data-clip="${o.id}" title="Réécouter l'extrait reconnu">↺</button>` : ''}</div>`;
    }).join('') : '<p class="empty">Rien pour l\'instant. Lance une écoute ou analyse un enregistrement.</p>';
  });
}
function timeline() {
  const dur = S.fileDur || 1, ids = Object.keys(S.session).filter(id => S.session[id].times.length).sort((a, b) => S.session[b].max - S.session[a].max).slice(0, 15);
  $('#timeline-card').hidden = !ids.length; $('#tl-name').textContent = S.fileName || '';
  $('#timeline').innerHTML = ids.map(id => `<div class="tl" data-id="${id}"><i>${esc(BYID[id].nom)}</i><div class="bars">${S.session[id].times.map(([t, p]) => `<i style="left:${t / dur * 100}%;width:${Math.max(0.6, 3 / dur * 100)}%;opacity:${0.35 + 0.65 * p}"></i>`).join('')}</div></div>`).join('')
    + `<div class="tl"><span></span><small class="muted">0:00 ←→ ${fmtT(dur)}</small></div>`;
}
let player = null, playBtn = null;
function stopPlay() { if (player) { player.pause?.(); player.stop?.(); } if (playBtn) playBtn.textContent = playBtn.dataset.clip ? '↺' : '▶'; player = null; playBtn = null; }
function play(url, btn) {
  const same = playBtn === btn; stopPlay(); if (same) return;
  player = new Audio(url); playBtn = btn; player.play().catch(() => status('Chant de référence indisponible hors connexion tant qu\'il n\'a pas été écouté une fois en ligne.'));
  btn.textContent = '❚❚'; player.onended = stopPlay;
}
function playClip(id, btn) {
  const same = playBtn === btn; stopPlay(); if (same) return;
  const c = S.clips[id]; if (!c) return;
  const ac = new (window.AudioContext || window.webkitAudioContext)(); const ab = ac.createBuffer(1, c.x.length, SR); ab.copyToChannel(c.x, 0);
  const src = ac.createBufferSource(); src.buffer = ab; src.connect(ac.destination); src.start();
  player = { stop() { try { src.stop(); ac.close(); } catch (e) { } } }; playBtn = btn; btn.textContent = '❚❚'; src.onended = stopPlay;
}
document.addEventListener('click', ev => {
  const cb = ev.target.closest('[data-clip]'); if (cb) { ev.stopPropagation(); playClip(cb.dataset.clip, cb); return; }
  const pb = ev.target.closest('[data-son]'); if (pb) { ev.stopPropagation(); play(pb.dataset.son, pb); return; }
  const r = ev.target.closest('[data-id]'); if (r) { ev.preventDefault(); sheet(r.dataset.id); }
});

/* ---------------- fiche espèce ---------------- */
function sheet(id) {
  const s = BYID[id]; if (!s) return;
  const m = new Date().getMonth(), pf = priorFactor(s), c = S.clips[id];
  const ph = s.ph && s.ph.length === 12 ? `<div class="pheno">${MOIS_C.map((x, i) => `<span class="l${s.ph[i]}${i === m ? ' now' : ''}" title="${MOIS[i]}">${x}</span>`).join('')}</div>` : '—';
  const conf = (s.conf || []).filter(x => BYID[x]).map(x => `<a href="#" data-id="${x}"><i>${esc(BYID[x].nom)}</i></a>`).join(', ');
  $('#sheet-c').innerHTML = `<h2>${esc(s.nom)}</h2><div class="muted">${esc(s.vern || '')} · ${esc(s.famille)}</div>
    ${s.photo ? `<img class="ph" crossorigin="anonymous" src="${esc(s.photo.u)}" alt=""><div class="cred">Photo ${esc(s.photo.by)} (${esc(s.photo.lic)}), iNaturalist</div>` : ''}
    ${c ? `<div class="cmp"><div class="hd"><b>Extrait reconnu</b><span><small class="muted">${Math.round(c.p * 100)} %${c.t != null ? ' · à ' + fmtT(c.t) : c.d ? ' · ' + hhmm(c.d) : ''}</small> <button class="play" data-clip="${id}">↺</button></span></div><canvas class="mini" id="mini-clip"></canvas></div>` : ''}
    ${s.son ? `<div class="cmp"><div class="hd"><b>Chant de référence</b><span><small class="muted">${esc(s.son_by || '')}</small> <button class="play" data-son="${esc(s.son)}">▶</button></span></div></div>` : ''}
    <div class="kv"><b>Milieu</b><span>${esc(s.habitat || '—')}</span>
      <b>Activité</b><span>${(s.act || []).map(a => a === 'nuit' ? 'nocturne' : 'diurne').join(', ') || '—'}</span>
      <b>Période</b><span>${ph}</span>
      <b>Observations</b><span>${s.nobs} sur iNaturalist en Guyane</span>
      <b>Apprentissage</b><span>${s.nrec} enregistrement${s.nrec > 1 ? 's' : ''} (${esc(s.sources || '—')})</span>
      <b>Fiabilité</b><span>${s.score != null ? `reconnue en tête ${Math.round(s.score * 100)} % du temps, dans les 3 premières ${Math.round(s.score3 * 100)} %, sur ${s.ntest} enregistrement${s.ntest > 1 ? 's' : ''} non vus à l'entraînement. ` : 'pas assez d\'enregistrements pour la tester. '}${fiab(s)}</span>
      ${conf ? `<b>Confondue avec</b><span>${conf}</span>` : ''}
      ${pf.why.length ? `<b>Ici, maintenant</b><span>${esc(pf.why.join(' · '))}</span>` : ''}</div>`;
  $('#sheet').hidden = false;
  if (c) requestAnimationFrame(() => specImage($('#mini-clip'), c.x, 12000, 110));
}
$('#sheet-x').onclick = () => { $('#sheet').hidden = true; stopPlay(); };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') { $('#sheet').hidden = true; stopPlay(); } };

/* ---------------- carnet (historique) ---------------- */
function saveLog(source) {
  const L = Object.values(S.session).sort((a, b) => b.max - a.max); if (!L.length) return;
  const entry = { d: new Date().toISOString(), source, loc: S.loc, sp: L.map(o => [o.id, Math.round(o.max * 100), o.n]) };
  S.log = [entry, ...S.log].slice(0, 200); store.set('log', S.log); renderLog();
}
function renderLog() {
  $('#log').innerHTML = S.log.length ? S.log.map(e => `<div class="logi"><div class="hd"><b>${new Date(e.d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}</b><small class="muted">${esc(e.source)}${e.loc ? ` · ${e.loc.lat.toFixed(2)}, ${e.loc.lon.toFixed(2)}` : ''}</small></div>
    <div class="tags">${e.sp.map(([id, p]) => BYID[id] ? `<a href="#" data-id="${id}" class="tag"><i>${esc(BYID[id].nom)}</i> ${p} %</a>` : '').join(' ')}</div></div>`).join('') : '<p class="empty">Tes écoutes s\'enregistrent ici, sur ton appareil.</p>';
}
function exportCSV() {
  const rows = [['date', 'source', 'latitude', 'longitude', 'espece', 'nom_vernaculaire', 'confiance_max_pct', 'fenetres']];
  for (const e of S.log) for (const [id, p, n] of e.sp) rows.push([e.d, e.source, e.loc?.lat ?? '', e.loc?.lon ?? '', BYID[id]?.nom ?? id, BYID[id]?.vern ?? '', p, n]);
  download(new Blob(['\ufeff' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv' }), 'batracanto_carnet.csv');
}

/* ---------------- liste des espèces ---------------- */
function renderSpecies() {
  if (!CLF) return;
  const q = ($('#q').value || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''), only = $('#here').checked;
  const known = new Set(CLF.species);
  let L = SP.filter(s => !q || (s.nom + ' ' + (s.vern || '') + ' ' + s.famille).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').includes(q));
  if (only) L = L.filter(s => priorFactor(s).f >= 0.99);
  const fams = [...new Set(L.map(s => s.famille))].sort();
  $('#sp-count').textContent = `${CLF.species.length} espèces reconnues · ${SP.length - CLF.species.length} sans enregistrement pour l'instant${only ? ` · ${L.length} affichées` : ''}`;
  $('#splist').innerHTML = fams.map(f => `<div class="fam">${esc(f)}</div>` + L.filter(s => s.famille === f).sort((a, b) => a.nom.localeCompare(b.nom)).map(s =>
    `<div class="res" data-id="${s.id}">${photoTag(s)}<div class="t"><div class="lat">${esc(s.nom)}${known.has(s.id) ? fiab(s) : '<span class="badge off">non reconnue</span>'}</div><div class="vern">${esc(s.vern || '')}</div></div>${s.son ? `<button class="play" data-son="${esc(s.son)}">▶</button>` : ''}</div>`).join('')).join('') || '<p class="empty">Aucune espèce.</p>';
}
$('#q').addEventListener('input', renderSpecies);
$('#here').addEventListener('change', renderSpecies);

/* ---------------- contexte : lieu, milieu, sensibilité ---------------- */
function ctxUI() {
  const upd = () => {
    $('#loc-txt').textContent = S.loc ? `${S.loc.lat.toFixed(3)}, ${S.loc.lon.toFixed(3)}` : 'Guyane entière';
    const d = new Date(); $('#when-txt').textContent = `${MOIS[d.getMonth()]} · ${d.getHours() >= 18 || d.getHours() < 6 ? 'nuit' : 'jour'}`;
    $('#habs').innerHTML = Object.entries(HABS).map(([k, v]) => `<button class="chip${S.habs.has(k) ? ' on' : ''}" data-hab="${k}">${v}</button>`).join('');
    $('#use-prior').checked = S.prior; $('#sens').value = S.sens; $('#sens-v').textContent = `seuil ${Math.round(thr() * 100)} %`;
  };
  upd(); setInterval(upd, 60000);
  $('#btn-gps').onclick = () => {
    if (S.loc) { S.loc = null; store.set('loc', null); upd(); renderSpecies(); return; }
    if (!navigator.geolocation) { status('Localisation indisponible sur cet appareil.'); return; }
    status('Recherche de la position (le GPS marche sans réseau)…');
    navigator.geolocation.getCurrentPosition(p => { S.loc = { lat: p.coords.latitude, lon: p.coords.longitude }; store.set('loc', S.loc); upd(); renderSpecies(); status('Position enregistrée. Touche-la à nouveau pour revenir à « Guyane entière ».'); },
      e => status('Position refusée : ' + e.message), { enableHighAccuracy: false, timeout: 30000, maximumAge: 3600e3 });
  };
  $('#habs').onclick = e => { const b = e.target.closest('[data-hab]'); if (!b) return; const k = b.dataset.hab; S.habs.has(k) ? S.habs.delete(k) : S.habs.add(k); store.set('habs', [...S.habs]); upd(); renderSpecies(); };
  $('#use-prior').onchange = e => { S.prior = e.target.checked; store.set('prior', S.prior); renderSpecies(); };
  $('#sens').oninput = e => { S.sens = +e.target.value; store.set('sens', S.sens); upd(); };
}
function tabs() {
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + b.dataset.tab));
    scrollTo(0, 0);
  });
}
function status(t) { $('#status').textContent = t; }
$('#btn-rec').onclick = () => S.running ? stopRec() : startRec();
$('#btn-save').onclick = saveLast;
$('#btn-stopfile').onclick = () => { fileRun++; $('#btn-stopfile').hidden = true; status('Analyse interrompue.'); saveLog(S.fileName || 'fichier'); };
$('#file').onchange = e => { const f = e.target.files[0]; if (f) analyseFile(f); e.target.value = ''; };
$('#btn-clear').onclick = () => { S.session = {}; S.clips = {}; renderResults(); $('#timeline-card').hidden = true; };
$('#btn-csv').onclick = exportCSV;
$('#btn-media').onclick = async () => {   // photos et chants de référence pour le terrain (environ 40 Mo)
  const b = $('#btn-media'), urls = []; SP.forEach(s => { if (s.photo) urls.push([s.photo.u, true]); if (s.son) urls.push([new URL(s.son, location.href).href, false]); });
  b.disabled = true; let ok = 0;
  try {
    const c = await caches.open('batramedia');
    for (let i = 0; i < urls.length; i++) {
      const [u, x] = urls[i];
      try { if (!(await c.match(u))) { const r = await fetch(u, x ? { mode: 'cors' } : {}); if (r.ok) await c.put(u, r); else continue; } ok++; } catch (e) { }
      if (i % 5 === 0) b.textContent = `Téléchargement… ${Math.round(i / urls.length * 100)} %`;
    }
    b.textContent = `✓ ${ok} photos et chants prêts hors connexion`; store.set('media', Date.now());
  } catch (e) { b.textContent = 'Échec : ' + e.message; b.disabled = false; }
};
if (store.get('media', 0)) $('#btn-media').textContent = '✓ Photos et chants déjà téléchargés (relancer)';
$('#btn-clearlog').onclick = () => { if (confirm('Effacer tout le carnet d\'écoutes de cet appareil ?')) { S.log = []; store.set('log', []); renderLog(); } };
for (const ev of ['dragover', 'drop']) document.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' && e.dataTransfer.files[0]) analyseFile(e.dataTransfer.files[0]); });

function renderAbout() {
  const m = CLF.meta || {};
  $('#apropos').innerHTML = `<h3>Batracanto</h3>
  <p>Batracanto écoute les grenouilles et crapauds de Guyane et propose les espèces qui chantent. Tout tourne sur ton appareil : une fois chargée, l'appli marche sans réseau, en pleine forêt. Ouvre-la une fois en ligne avant de partir sur le terrain, et ajoute-la à l'écran d'accueil.</p>
  <h3>Comment ça marche</h3>
  <ol><li>Le son est découpé en fenêtres de 3 secondes (une toutes les 1,5 s).</li>
  <li>Le modèle BirdNET 2.4 (Cornell Lab of Ornithology et TU Chemnitz), pré-entraîné sur des milliers d'espèces, en tire une « empreinte » de 1024 valeurs.</li>
  <li>Un classifieur entraîné pour la Guyane reconnaît ${CLF.K} espèces d'anoures à partir de cette empreinte.</li>
  <li>Le score est ajusté selon le lieu (observations iNaturalist), le mois (phénologie du guide), l'heure et le milieu choisi. Tu peux couper cet ajustement.</li></ol>
  <h3>Données d'apprentissage</h3><p>${esc(m.donnees || '')}</p>
  <h3>Fiabilité</h3><p>${esc(m.fiabilite || '')}</p>
  <p><span class="badge mid">fiabilité moyenne</span> et <span class="badge">peu fiable</span> signalent les espèces avec peu d'enregistrements ou souvent confondues : vérifie à l'oreille, réécoute l'extrait reconnu (↺) et compare au chant de référence. Batracanto est un prototype : il se trompe, surtout dans les chœurs denses, et ne connaît pas les espèces sans enregistrement.</p>
  <h3>Crédits</h3><p>Sonothèque Cerato ; Atlas des amphibiens de Guyane (C. Marty, P. Gaucher, A. Fouquet, M. Blanc, J.-P. Vacher et al.) ; ${esc(m.n_xc || '')} enregistrements xeno-canto (auteurs et licences dans le dépôt) ; observations et photos iNaturalist ; Guide des amphibiens de Guyane (Remérand & Uriot 2023) pour l'écologie ; modèle BirdNET (CC BY-NC-SA 4.0) ; moteur LiteRT.js (Apache 2.0). Usage non commercial.</p>
  <p class="muted">Version ${APP_VERSION} · Nicolas Burnel</p>`;
}
boot().catch(e => { $('#loading span').textContent = 'Erreur de chargement : ' + e.message; console.error(e); });
