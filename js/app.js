import { Motor, hexRgb } from './motor.js?v=15';
import { DESEN, piele, faraOchi, OCHI } from './masti.js?v=15';
import { UNELTE, UNEALTA, LOOKURI, valoriPornire } from './unelte.js?v=15';
import { pregatesteFata, gasesteFete, decupeaza, cautaIn, cutieFata } from './detectare.js?v=15';
import { vedeCorp, hartiFata, eFata, decupeazaOameni } from './corp.js?v=15';
import { inFataBuzelor } from './buze.js?v=15';
import { gasestePar, unesteParul } from './par.js?v=15';
import { masoara, curata, propune } from './curatare.js?v=15';
import { fataMedie, indoaie, locuri, PRINSE, pozitie, LAT0 } from './fete.js?v=15';
import { analizeaza, compune } from './surpriza.js?v=15';
import { deschideCamera } from './camera.js?v=15';

const $ = (i) => document.getElementById(i);
const el = (tag, atr = {}, ...copii) => { const e = document.createElement(tag); for (const k in atr) { if (k === 'cls') e.className = atr[k]; else if (k.startsWith('on')) e[k] = atr[k]; else if (k === 'c') e.style.setProperty('--c', atr[k]); else if (atr[k] !== undefined) e.setAttribute(k, atr[k]); } e.append(...copii); return e; };
const PREV = 1440, MAXIM = 4096;

let motor = null, P = null, V = valoriPornire(), urme = [], unealta = 'lookuri';
let istoric = [], poz = -1, pens = null, marime = 28, taie = 0.5, compara = false, lucreaza = 0;
// Fiecare față are machiajul ei. V ține valorile pentru fața la care se lucrează acum,
// plus cele ale pozei întregi (reparare, fundal, lumină).
const PE_FATA = ['piele', 'ten', 'contur', 'iluminator', 'blush', 'fard', 'tus', 'gene', 'sprancene', 'buze', 'lentile', 'par'];
const MACH = ['ten', 'contur', 'iluminator', 'blush', 'fard', 'tus', 'gene', 'sprancene', 'buze', 'lentile', 'par', 'general'];
const copie = (x) => JSON.parse(JSON.stringify(x)), doarMach = (v) => Object.fromEntries(MACH.map((t) => [t, copie(v[t])]));
let vechi = doarMach(V), urmId = 1;
const omNou = () => ({ id: urmId++, stil: doarMach(valoriPornire()), inf: null, mur: new Set(PE_FATA), expl: null });
const alesi = () => P.om.filter((_, i) => P.activ[i]);
const areMachiaj = (o) => { const s = o.stil; return s.ten.intens + s.ten.nuanta + s.ten.cearcan + s.fard.pliu + s.buze.creion + s.buze.luciu + ['contur', 'iluminator', 'blush', 'fard', 'tus', 'gene', 'sprancene', 'buze', 'lentile', 'par'].reduce((a, t) => a + s[t].intens, 0) > 0; };
// ce s-a schimbat în panou trece la fețele alese; restul rămâne al fiecăreia
function sincron(tot = false) {
  if (!P) return; const cine = alesi();
  for (const t of MACH) for (const k in V[t]) if (tot || vechi[t][k] !== V[t][k]) for (const o of cine) o.stil[t][k] = V[t][k];
  vechi = doarMach(V);
}
function incarca(o) { Object.assign(V, copie(o ? o.stil : doarMach(valoriPornire()))); vechi = doarMach(V); }

const vedere = { k: 1, x: 0, y: 0, baza: 1 };

/* ---------- poza ---------- */
async function citeste(fis) {
  // <img> întoarce singur poza cum trebuie în toate browserele; varianta a doua e de rezervă
  const u = URL.createObjectURL(fis);
  try { const i = new Image(); i.src = u; await i.decode(); return i; } catch { return await createImageBitmap(fis, { imageOrientation: 'from-image' }); } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
}

function panza(sursa, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(sursa, 0, 0, w, h); return c; }

async function deschide(sursa, pastreaza = null) {
  const lw = sursa.naturalWidth || sursa.width, lh = sursa.naturalHeight || sursa.height;
  if (!lw || !lh) throw new Error('poza goală');
  const k = Math.min(1, MAXIM / Math.max(lw, lh)), W = Math.round(lw * k), H = Math.round(lh * k);
  const src = panza(sursa, W, H), q = Math.min(1, PREV / Math.max(W, H));
  for (const o of pastreaza?.om || []) { o.inf = null; o.mur = new Set(PE_FATA); }
  const nou = { src, W, H, w: Math.round(W * q), h: Math.round(H * q), fete: [], activ: [], om: [], gata: false, pers: null, par: null };
  nou.mic = panza(src, nou.w, nou.h); nou.date = nou.mic.getContext('2d', { willReadFrequently: true });
  $('start').hidden = true; $('editor').hidden = false;
  if (!motor) motor = new Motor($('ecran'));
  P = nou; urme = []; motor.poza(P.mic, P.w, P.h); panzePensula.clear();
  for (const t in motor.tex) if (/^(m_|p_|pf#|pl#|pb#|piele#|pozaDif#|zona#)/.test(t)) { motor.gl.deleteTexture(motor.tex[t].id); delete motor.tex[t]; }
  if (!pastreaza) { V = valoriPornire(); vechi = doarMach(V); unealta = 'lookuri'; oprestePensula(); }
  else if (V.fundal.mod !== 'original' || pastreaza.om.some((o) => o.stil.par.intens) || V.repara.curat) setTimeout(() => nevoie(), 0);
  edit = null; asteapta = false; $('fete').replaceChildren(); $('fete').hidden = true; istoric = []; poz = -1; memoreaza(); incadreaza(); arata(); panou(); paleta(); feteUI();
  const asta = P;
  if (pastreaza) { P.fete = pastreaza.fete; P.activ = pastreaza.activ; P.om = pastreaza.om; }
  else { anunta('Caut fața în poză…', 0); try { const f = await gasesteFete(src, W, H); if (P !== asta) return; P.fete = f; P.activ = f.map(() => f.length === 1); P.om = f.map(omNou); }
  catch (e) { console.error(e); if (P === asta) anunta('Detectarea feței nu a pornit. Verifică internetul la prima folosire și reîncarcă pagina.', 9000); return; }
    anunta(null); if (P.fete.length !== 1 && unealta === 'lookuri') { unealta = 'fete'; paleta(); } }
  feteUI(); toateMastile(); arata(); panou();
  if (P.fete.length === 1 && !pastreaza) setTimeout(() => { if (P === asta && !V.repara.curat && propune(masurat())) anunta('Poza are granulație. Încearcă „Repară”.', 5000); }, 400);
}
const masurat = () => (P.masura ??= masoara(P.src));

let repara = false;
async function reparaAutomat() {
  if (!P || repara) return; repara = true; const asta = P;
  try {
    anunta('Măsor zgomotul…', 0); await new Promise((r) => setTimeout(r, 40));
    const v = propune(masurat());
    if (P !== asta) return;
    if (!v) { anunta('Poza e deja curată. Poți ridica puțin claritatea.', 4500); return; }
    const gata = !!P.curat && Object.keys(v).every((k) => V.repara[k] === v[k]);
    Object.assign(V.repara, v); memoreaza(); panou(); paleta(); await nevoie(); if (P !== asta) return;
    if (P.curat) anunta(gata ? 'Poza e deja reparată. Reglează din slidere dacă vrei altfel.' : 'Gata. Compară cu butonul de lângă „Salvează”.', 4000);
    dupaBaza(); arata();
  } catch (e) { console.error(e); if (P === asta) anunta('Nu am putut repara poza. Încearcă din nou.', 5000); }
  finally { repara = false; }
}
// măștile care se sprijină pe poză se refac după ce se schimbă baza
const dupaBaza = () => ['baza', 'piele', 'ten', 'contur', 'iluminator', 'blush', 'buze', 'fundal', 'par'].forEach((t) => murdar.toti(t));

/* ---------- măști ---------- */
const MOALE = { ten: 0.09, contur: 0.1, iluminator: 0.065, blush: 0.07, fard: 0.05, tus: 0.009, sprancene: 0.008, buze: 0.014, lentile: 0.01 };
const panzePensula = new Map();   // corecturile făcute cu pensula, pe unealtă

// ten: când se dă, sare peste reflexiile albastre și peste rama ochelarilor
const PUNCTE_BUZE = [[181, 178], [84, 87], [17, 14], [314, 317], [405, 402], [39, 81], [37, 82], [267, 312], [269, 311]];
// nuanța buzelor doar de unde se văd: degetul de deasupra ar schimba culoarea rujului
function buzeLibere(f, liber) { const l = PUNCTE_BUZE.filter(([a, b]) => liber((f[a].x + f[b].x) / 2 * P.W, (f[a].y + f[b].y) / 2 * P.H) > 0.9); return l.length > 1 ? culoareMedie(l, f) : null; }
function culoareMedie(puncte, f, ten = null) {
  let r = 0, g = 0, b = 0, n = 0; const R = Math.max(1, P.w / 400 | 0);
  for (const i of puncte) {
    const p1 = f[i[0] ?? i], p2 = f[i[1] ?? i], x = Math.round((p1.x + p2.x) / 2 * P.w) - R, y = Math.round((p1.y + p2.y) / 2 * P.h) - R; if (x < 0 || y < 0 || x + 2 * R >= P.w || y + 2 * R >= P.h) continue;
    const d = P.date.getImageData(x, y, 2 * R + 1, 2 * R + 1).data; for (let j = 0; j < d.length; j += 4) { if (ten && (d[j + 2] > Math.max(d[j], d[j + 1]) * 1.04 || lum([d[j], d[j + 1], d[j + 2]]) < lum(ten) * 255 * 0.36)) continue; r += d[j]; g += d[j + 1]; b += d[j + 2]; n++; }
  }
  if (!n && ten) return ten;
  return n ? [r / n / 255, g / n / 255, b / n / 255] : [0.8, 0.62, 0.52];
}
const lum = (c) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;

const cheiaUrmei = (u) => u.f == null ? u.id : u.id + '#' + u.f;
function deseneazaUrme(ctx, w, h, id, de = 0) {
  for (let n = de; n < urme.length; n++) { const u = urme[n]; if (cheiaUrmei(u) === id) urma(ctx, w, h, u, 0); }
}
function urma(ctx, w, h, u, de) {
  const r = u.r * w, cul = u.mod === 'pensula' ? '255,0,0' : '0,255,0';
  for (let i = de; i < u.p.length; i += 2) {
    const x = u.p[i] * w, y = u.p[i + 1] * h, g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${cul},.55)`); g.addColorStop(0.55, `rgba(${cul},.38)`); g.addColorStop(1, `rgba(${cul},0)`);
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}
function pensulaT(m, id, w, h, cache) {
  if (!urme.some((u) => cheiaUrmei(u) === id)) return null;
  let c = cache?.get(id);
  if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); deseneazaUrme(x, w, h, id); cache?.set(id, c); }
  return m.urca('p_' + id, c);
}

const SUBSTRAT = { ten: ['cearcan'], fard: ['pliu'], buze: ['creion', 'luciu'] };
// glob = ce ține de toată poza; pe = pentru fiecare față, ce trebuie refăcut (null = tot)
function faMasti(m, glob, cache, tot = false) {
  if (glob.has('baza')) { if (P.curat && !m.curatT) m.curat(P.curat); const r = V.repara; m.baza(r.curat / 100, (r.clar / 100) ** 1.2, r.graunte / 100); }
  P.om.forEach((o, i) => {
    if (!o.inf || !(P.activ[i] || areMachiaj(o))) return;            // o față fără machiaj nu costă nimic
    const ids = tot ? new Set(PE_FATA) : o.mur; if (!ids.size) return; if (!tot) o.mur = new Set();
    mastiFata(m, P.fete[i], o, ids, cache);
  });
  if (glob.has('fundal') && P.pers) { m.mascaDate('fundal', P.pers, { pensula: pensulaT(m, 'fundal', m.mW, m.mH, cache) }); glob.add('raza'); }
  if (glob.has('raza') && P.pers && V.fundal.mod === 'estompat') m.fundalDifuz(m.W * (0.002 + 0.028 * V.fundal.raza / 100));
}
function mastiFata(m, f, o, ids, cache) {
  const S = '#' + o.id, V1 = o.stil, inf = o.inf, lat = inf.p.lat * m.W / P.w, psf = inf.psf * m.W / P.w;
  const cu = (fn, val) => (c, w, h) => { const g = f.map((t) => ({ x: t.x * w, y: t.y * h })), k = w / P.w; g.p = { ...inf.p, lat: inf.p.lat * k, s: inf.p.s * k, A: inf.p.A.map((r) => r.map((x) => x * k)) }; g.viz = inf.viz; g.moaleGene = inf.moaleGene; fn(c, g, val); };
  if (ids.has('piele')) {
    const hr = P.corp?.[o.id]; if (hr) m.parti(S, hr); else for (const n of ['pf', 'pl', 'pb']) if (m.tex[n + S]) { m.gl.deleteTexture(m.tex[n + S].id); delete m.tex[n + S]; }
    m.pieleT(cu(piele), inf.ten, lat * 0.012, S);
    m.masca('faraOchi' + S, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); cu(faraOchi)(c, w, h); }, lat * 0.003);
    m.pozaDifuza(lat * 0.022, S); m.zona(inf.ten, S);
  }
  const pl = m.tex['piele' + S], fo = m.tex['m_faraOchi' + S], zo = m.tex['zona' + S], li = m.tex['pl' + S] || null, lb = m.tex['pb' + S] || null;
  for (const id of ['ten', 'contur', 'iluminator', 'blush', 'fard', 'tus', 'gene', 'sprancene', 'buze', 'lentile']) {
    if (!ids.has(id)) continue;
    const v = V1[id], pn = pensulaT(m, id + S, m.mW, m.mH, cache), moale = id === 'gene' ? Math.max(psf * 0.72, lat * 0.0010) : Math.hypot(psf * 0.8, lat * MOALE[id] * (0.08 + 0.92 * v.fin / 100));
    if (id === 'gene') inf.moaleGene = moale / lat;
    m.masca(id + S, cu(DESEN[id], v), moale, { clip: { ten: pl, contur: pl, iluminator: pl, blush: pl, fard: zo, buze: lb }[id] || li, pensula: pn, tarie: id === 'gene' ? -Math.min(4.8, 3.3 * Math.max(1, moale / (lat * 0.0024)) ** 0.5) : id === 'tus' ? 1.45 : 1 });
    if (id === 'ten') m.masca('cearcan' + S, cu(DESEN.cearcan), lat * 0.022, { clip: fo, pensula: pn, adauga: 0 });
    if (id === 'fard') m.masca('pliu' + S, cu(DESEN.pliu, v), lat * MOALE.fard * (0.15 + 0.6 * v.fin / 100), { clip: zo, pensula: pn, adauga: 0 });
    if (id === 'buze') {
      m.prindeBuze('buze' + S, lum(inf.ref.buze), Math.max(lat * 0.004, psf * 0.8)); m.taie('buze' + S, lb, pn);
      m.masca('creion' + S, cu(DESEN.creion), lat * (0.0015 + 0.005 * v.fin / 100), { clip: m.tex['m_buze' + S], pensula: pn, adauga: 0 });
      m.masca('luciu' + S, cu(DESEN.luciu), lat * 0.007, { clip: lb, pensula: pn, adauga: 0 });
    }
  }
  if (ids.has('par')) { const d = P.par?.[o.id], t = m.tex['m_par' + S]; if (d) m.mascaDate('par' + S, d, { pensula: pensulaT(m, 'par' + S, m.mW, m.mH, cache) }); else if (t) { m.gl.deleteTexture(t.id); delete m.tex['m_par' + S]; } }
}
// Lumina din poză, citită din albul ochilor: un ruj în lumină slabă și caldă trebuie
// să fie și el mai închis și mai cald. Tot aici: cel mai închis ton din zona ochilor.
// Culoarea luminii se vede și în ten: o față galbenă sub bec cere un ruj la fel de încălzit.
const TEN0 = [0.66, 0.375, 0.28];                                                    // ten obișnuit la lumină neutră, valori liniare
function masoaraLumina(f, ten) {
  const alb = [], tonuri = [];                                         // tonuri: cel mai închis ton de la fiecare ochi; un reflex în ochelari îl strică doar la unul
  for (const [a, b, j, s] of [[33, 133, 145, 159], [263, 362, 374, 386]]) {
    const x0 = Math.min(f[a].x, f[b].x) * P.w | 0, x1 = Math.max(f[a].x, f[b].x) * P.w | 0, y0 = f[s].y * P.h | 0, y1 = f[j].y * P.h | 0; if (x1 - x0 < 4 || y1 - y0 < 2 || x0 < 0 || y0 < 0 || x1 >= P.w || y1 >= P.h) continue;
    const d = P.date.getImageData(x0, y0, x1 - x0, y1 - y0).data, tot = [];
    for (let i = 0; i < d.length; i += 4) { const c = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], l = lum(c), sat = (Math.max(...c) - Math.min(...c)) / Math.max(0.05, ...c); tot.push(l); if (sat < 0.35) alb.push([l, c]); }
    tot.sort((a, b) => a - b); tonuri.push(linie(tot[tot.length * 0.03 | 0]));
  }
  const negru = tonuri.length ? Math.min(...tonuri, 0.05) : 0.004;
  alb.sort((a, b) => b[0] - a[0]); const q = alb.slice(alb.length * 0.05 | 0, alb.length * 0.3 | 0);
  const m = q.length < 12 ? null : [0, 1, 2].map((i) => q.reduce((s, x) => s + x[1][i], 0) / q.length), l = m ? lum(m) : lum(ten) * 1.08;
  const nuanta = (v) => { const y = lum(v) || 1; return v.map((x) => Math.max(0.05, x / y)); }, pi = nuanta(ten.map((x, i) => linie(x) / TEN0[i])), oc = m ? nuanta(m.map(linie)) : null;
  const tarie = Math.min(1.1, Math.max(0.62, l / 0.74));                 // corecție parțială, ca să nu exagereze
  // cum ar arăta o foaie albă lângă față, după ochi și ten împreună
  const foaie = [0, 1, 2].map((i) => (Math.min(1.6, Math.max(0.3, oc ? oc[i] ** 0.45 * pi[i] ** 0.45 : pi[i] ** 0.8)) * linie(l)) ** (1 / 2.2));
  return { negru, alb: m, foaie, lumina: [0, 1, 2].map((i) => linie(tarie) ** 0.8 * Math.min(1.45, Math.max(0.32, oc ? oc[i] ** 0.4 * pi[i] ** 0.5 : pi[i] ** 0.8))) };
}
const linie = (x) => Math.max(0, x) ** 2.2;
function masoaraClaritatea(f) {
  const v = [];
  {
    const x0 = Math.max(0, Math.min(f[33].x, f[61].x) * P.w | 0), x1 = Math.min(P.w, Math.max(f[263].x, f[291].x) * P.w | 0), y0 = Math.max(0, Math.min(f[105].y, f[334].y) * P.h | 0), y1 = Math.min(P.h, f[17].y * P.h | 0), w = x1 - x0, h = y1 - y0;
    if (w < 12 || h < 12) return 1.2;
    const d = P.date.getImageData(x0, y0, w, h).data, L = new Float32Array(w * h), g = [];
    for (let i = 0; i < L.length; i++) L[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    // panta cea mai abruptă față de diferența de lumină din jurul ei arată lățimea unei margini
    for (let y = 4; y < h - 4; y += 2) for (let x = 4; x < w - 4; x += 2) { const i = y * w + x, gx = (L[i + 1] - L[i - 1]) / 2, gy = (L[i + w] - L[i - w]) / 2, m = Math.hypot(gx, gy); if (m < 4) continue; const a = gx / m, b = gy / m, u = L[Math.round(y + b * 4) * w + Math.round(x + a * 4)], z = L[Math.round(y - b * 4) * w + Math.round(x - a * 4)]; if (u - z > 25) g.push((u - z) / m / 2.5); }
    g.sort((a, b) => a - b); v.push(g.length > 8 ? g[g.length * 0.2 | 0] : 1.2);
  }
  return v.length ? Math.min(3.5, Math.max(0.5, v.reduce((a, b) => a + b, 0) / v.length)) : 0.8;
}
// Cât se vede din fiecare pleoapă (0..1, de la colțul exterior la cel interior) și cât loc
// are codița: după întoarcerea capului și după ce e chiar în poză acolo, piele sau păr.
function masoaraVederea(f, inf, V2 = null) {
  const fata = V2 && eFata(V2);
  const { A, lat, spre } = inf.p, l0 = lum(inf.ten), cr = (c) => { const l = lum(c); return [(c[0] - l) / Math.max(l, 0.08), (c[2] - l) / Math.max(l, 0.08)]; }, t0 = cr(inf.ten), R = Math.max(1, Math.round(lat * 0.012));
  const piele = (x, y) => { if (fata) return fata(x * P.W / P.w, y * P.H / P.h); x = Math.round(x) - R; y = Math.round(y) - R; if (x < 0 || y < 0 || x + 2 * R >= P.w || y + 2 * R >= P.h) return 0; const d = P.date.getImageData(x, y, 2 * R + 1, 2 * R + 1).data; let n = 0; for (let i = 0; i < d.length; i += 4) { const c = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], q = cr(c); if (Math.hypot(q[0] - t0[0], q[1] - t0[1]) < 0.62 && lum(c) > l0 * 0.24) n++; } return n / (d.length / 4); };
  const pr = (x, y, z) => ({ x: (A[0][0] * x + A[0][1] * y + A[0][2] * z) * LAT0, y: (A[1][0] * x + A[1][1] * y + A[1][2] * z) * LAT0 }), s01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ochi = [], coada = [];
  for (const o of OCHI) {
    const lt = o.ext === 33 ? -1 : 1, l = [o.ext, ...o.sus, o.int].map((i) => ({ x: f[i].x * P.w, y: f[i].y * P.h }));
    const spreO = [], v = l.map((q, i) => { // deasupra pleoapei trebuie să fie piele; genele naturale pot ascunde primul punct
      const t = i / 8, u = (0.8 - 0.9 * t), n = Math.sin(u) * lt * spre[0] + Math.cos(u) * spre[2], a = [0.035, 0.055, 0.075].map((k) => { const e = pr(0, -k, 0); return piele(q.x + e.x, q.y + e.y); });
      spreO.push(n);
      // pleoapa întoarsă spre aparat nu poate fi ascunsă de obraz: reflexia din ochelari nu o taie
      return s01(-0.02, 0.34, n) * Math.max(s01(0.2, 0.6, Math.max(...a)), fata ? 0 : s01(0.22, 0.42, n));
    });
    ochi.push(v.map((x, i) => (x * 2 + (v[i - 1] ?? x) + (v[i + 1] ?? x)) / 4));
    let k = 0; const e = pr(lt * 0.74, -0.5, -0.42), le = Math.hypot(e.x, e.y) || 1; for (let i = 2; i <= 12; i++) { const r = i / 12 * 0.085 * lat; if (piele(l[0].x + e.x / le * r, l[0].y + e.y / le * r) < 0.3 && i > 4 && (V2 || spreO[0] < 0.4)) break; k = i / 12; } coada.push(k * s01(0.05, 0.4, v[0] + v[1]));
  }
  return { ochi, coada };
}

const murdar = {
  glob: new Set(),
  add(id) { if (!PE_FATA.includes(id)) this.glob.add(id); else for (const o of alesi()) o.mur.add(id); },     // doar la fețele alese
  toti(id) { if (!PE_FATA.includes(id)) this.glob.add(id); else for (const o of P.om) o.mur.add(id); },
};
const TOATE = ['baza', ...PE_FATA, 'fundal'];
function toateMastile() {
  P.om.forEach((o, i) => {
    if (o.inf) return; const f = P.fete[i], c = (l) => culoareMedie(l, f), ten = c([50, 280, 205, 425, 101, 330, 151, 9]);
    o.inf = { ten, ref: { ten, buze: c(PUNCTE_BUZE), fard: culoareMedie([[223, 159], [443, 386], [222, 158], [442, 385], [224, 160], [444, 387]], f, ten), blush: culoareMedie([205, 425, 50, 280], f, ten), iris: c([469, 470, 471, 474, 475, 476]) }, ...masoaraLumina(f, ten), psf: masoaraClaritatea(f), p: pozitie(inPx(f)) }; o.inf.viz = masoaraVederea(f, o.inf);
    PE_FATA.forEach((t) => o.mur.add(t));
  });
  P.gata = true; murdar.glob.add('baza'); murdar.glob.add('fundal');
}

/* ---------- desenare ---------- */
let cerut = 0;
function arata() { sincron(); if (!cerut) cerut = requestAnimationFrame(() => { cerut = 0; if (!P || !motor) return; try { const g = murdar.glob; murdar.glob = new Set(); faMasti(motor, g, panzePensula); motor.deseneaza(straturi(), finale(), compara ? taie : -1); } catch (e) { console.error(e); anunta('Telefonul nu are destulă memorie pentru poza asta. Încearcă una mai mică.', 8000); } }); }

const straturi = () => P.om.flatMap((o) => o.inf && areMachiaj(o) ? straturiFata(o).map((s) => ({ ...s, masca: s.masca + '#' + o.id, dif: 'pozaDif#' + o.id, negru: o.inf.negru })) : []);
function straturiFata(o) {
  const v = o.stil, r = o.inf.ref, L = o.inf.lumina, tot = v.general.tot / 100;
  const brut = (h) => hexRgb(h).map(linie), c = (h) => brut(h).map((x, i) => x * L[i]), ref = (x) => (x || [0.6, 0.5, 0.45]).map(linie);
  // un pigment transparent nu poate lumina mult pielea; altfel arată ca o pată de vopsea
  const sub = (h, x, lim) => { const k = c(h), a = lum(k), b = lum(ref(x)) * lim; return a > b ? k.map((t) => t * b / a) : k; };
  const q = (x) => { const k = (x / 100) ** 1.3; return tot <= 1 ? k * tot : 1 - (1 - k) ** tot; }, e = (x) => x / 100;      // prima jumătate a sliderului e fină
  return [
    { masca: 'ten', mod: 3, k: q(v.ten.intens), a: q(v.ten.nuanta) * 0.8, col: c(v.ten.cul), ref: ref(r.ten) },
    { masca: 'cearcan', mod: 4, k: q(v.ten.cearcan), ref: ref(r.ten) },
    { masca: 'contur', mod: 1, k: q(v.contur.intens) * 0.5, col: brut(v.contur.cul) },
    { masca: 'blush', mod: 0, k: q(v.blush.intens) * 0.85, a: 0.6, col: sub(v.blush.cul, r.blush, 0.96), ref: ref(r.blush) },
    { masca: 'iluminator', mod: 2, k: q(v.iluminator.intens), b: e(v.iluminator.sclipici), col: c(v.iluminator.cul), ref: ref(r.ten) },
    { masca: 'sprancene', mod: 6, k: q(v.sprancene.intens), col: c(v.sprancene.cul), ref: ref(r.ten) },
    { masca: 'fard', mod: 0, k: q(v.fard.intens), a: 0.5, b: e(v.fard.sclipici) * q(v.fard.intens), c: 0.15, col: sub(v.fard.cul, r.fard, 1.35), ref: ref(r.fard) },
    { masca: 'pliu', mod: 0, k: q(v.fard.pliu) * 0.9, a: 0.3, col: c(v.fard.cul2), ref: ref(r.fard) },
    { masca: 'tus', mod: 5, k: q(v.tus.intens) * 0.94, col: c(v.tus.cul) },
    { masca: 'gene', mod: 5, k: q(v.gene.intens) * 0.94, col: c(v.gene.cul) },
    { masca: 'buze', mod: 0, k: q(v.buze.intens), a: 1 - 0.8 * e(v.buze.mat), c: 0.75 * e(v.buze.mat), col: sub(v.buze.cul, r.buze, 1.3), ref: ref(r.buze) },
    { masca: 'creion', mod: 0, k: q(v.buze.creion) * 0.85, a: 0.4, col: c(v.buze.cul2), ref: ref(r.buze) },
    { masca: 'luciu', mod: 9, k: q(v.buze.luciu), ref: ref(r.buze) },
    { masca: 'lentile', mod: 7, k: q(v.lentile.intens), col: c(v.lentile.cul), ref: ref(r.iris) },
    { masca: 'par', mod: 8, k: e(v.par.intens) * 0.95, a: e(v.par.deschide), b: e(v.par.luciu), col: brut(v.par.cul), ref: ref(P.par?.[o.id]?.cul) },
  ];
}
function finale() {
  const z = V.poza, f = V.fundal, h = hexRgb(f.cul);
  return { lum: z.lum / 100, con: z.con / 200, umb: z.umb / 100, cald: z.cald / 100, sat: z.sat / 100, tipF: { original: 0, estompat: 1, culoare: 2 }[f.mod], f1: h.map((x) => Math.min(1, x * 1.05)), f2: h.map((x) => x * 0.88) };
}

// Fețele al căror păr trebuie găsit acum; la fundal, și ceilalți, ca părul să nu fie tăiat
const cerPar = (p, cuParul) => p.fete.filter((f, i) => !(p.par?.[p.om[i].id]) && (p.om[i].stil.par.intens > 0 || (p.activ[i] && (cuParul || unealta === 'par')) || (V.fundal.mod !== 'original' && p.fete.length <= 3)));
// Părul fiecăreia; unde două zone se ating, pixelul rămâne la fața cea mai apropiată
async function parPeFete(p, cerute) {
  const par = { ...p.par }; for (const f of cerute) { const i = p.fete.indexOf(f); if (i < 0) continue; const v = await vedeCorp(p.src, p.W, p.H, f).catch(() => null);
    if (!v) p.brut ??= await decupeaza(p.mic, p.w, p.h, p.fete);                        // fără rețea, rămâne metoda veche
    par[p.om[i].id] = await gasestePar(p.src, p.W, p.H, p.brut, f, p.fete, v); }
  return par;
}

// Pregătește decuparea sau părul doar când e nevoie de ele
async function nevoie(cuParul = false) {
  const a0 = P;
  if (a0 && V.repara.curat > 0 && !a0.curat) {
    a0.repar ??= (async () => {
      anunta('Repar poza…', 0); await new Promise((r) => setTimeout(r, 30));
      try { a0.curat = await curata(a0.src, a0.masura ??= masoara(a0.src)); if (P === a0) { anunta(null); dupaBaza(); arata(); } }
      catch (e) { console.error(e); if (P === a0) anunta(e.message === 'fara-precizie' ? 'Telefonul ăsta nu poate scoate zgomotul. Merg claritatea și grăuntele fin.' : 'Nu am putut repara poza. Încearcă una mai mică.', 6000); }
      finally { a0.repar = null; }
    })();
    await a0.repar; if (P !== a0) return;
  }
  const asta = P, vreaF = V.fundal.mod !== 'original', cerute = asta ? cerPar(asta, cuParul) : [], vreaP = !!asta && (cuParul || asta.om.some((o) => o.stil.par.intens > 0) || (unealta === 'par' && asta.activ.some(Boolean)));
  if (!asta || (!(vreaF || vreaP)) || ((asta.pers || !vreaF) && !cerute.length)) return;
  if (asta.lucru) { await asta.lucru; return P === asta && cerPar(asta, cuParul).length ? nevoie(cuParul) : undefined; }
  asta.lucru = (async () => {
    anunta(cuParul ? 'Mă uit la ochi, ten și haine…' : vreaP ? 'Caut zona de păr…' : 'Decupez persoana…', 0);
    try {
      if (!asta.pers) asta.pers = vreaF || !asta.fete.length ? await decupeazaOameni(asta.src, asta.W, asta.H, asta.fete).catch((e) => { console.warn(e); return decupeaza(asta.mic, asta.w, asta.h, asta.fete); }) : null;
      asta.brut ??= asta.pers;
      if (cerute.length) asta.par = await parPeFete(asta, cerute);
      if (asta.brut) { asta.pers = asta.brut; for (const o of asta.om) if (asta.par?.[o.id]?.gasit) asta.pers = unesteParul(asta.pers, asta.par[o.id]); }
      if (P !== asta) return;
      if (vreaP && !cuParul && alesi().some((o) => !asta.par?.[o.id]?.gasit)) anunta('Nu am găsit sigur părul. Desenează-l cu pensula.', 5000); else anunta(null);
      murdar.toti('fundal'); murdar.toti('par'); arata();
    } catch (e) { console.error(e); if (P === asta) anunta('Decuparea nu a pornit. Reîncarcă pagina și încearcă din nou.', 6000); }
    finally { asta.lucru = null; }
  })();
  return asta.lucru;
}

/* ---------- istoric ---------- */
function memoreaza() {
  sincron(); const s = { v: JSON.stringify([V, P.om.map((o) => [o.id, o.stil, o.expl])]), u: urme }; if (poz >= 0 && istoric[poz].v === s.v && istoric[poz].u === s.u) return;
  istoric = istoric.slice(0, poz + 1); istoric.push(s); if (istoric.length > 60) istoric.shift(); poz = istoric.length - 1; butoaneIstoric();
}
function mergiLa(n) { if (n < 0 || n >= istoric.length) return; poz = n; const [v, om] = JSON.parse(istoric[n].v); V = v; urme = istoric[n].u; for (const o of P.om) { const q = om.find((x) => x[0] === o.id); o.stil = q ? q[1] : doarMach(valoriPornire()); o.expl = q?.[2] || null; } incarca(alesi()[0]); panzePensula.clear(); TOATE.forEach((t) => t !== 'piele' && murdar.toti(t)); nevoie(); arata(); panou(); paleta(); butoaneIstoric(); }
function butoaneIstoric() { $('bInapoi').disabled = poz <= 0; $('bInainte').disabled = poz >= istoric.length - 1; }
$('bInapoi').onclick = () => mergiLa(poz - 1); $('bInainte').onclick = () => mergiLa(poz + 1);

/* ---------- paletă și panou ---------- */
const SEMN = { fete: '<path d="M12 4c4 0 6 3 6 7s-2.500 9-6 9-6-5-6-9 2-7 6-7zM9.500 11h.1M14.500 11h.1M10 15.500c1.200 1 2.800 1 4 0"/>', repara: '<path d="M5 19L15 9M13 5l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.400 1.400.7-1.400.7L19 15.200l-.7-1.400-1.400-.7 1.400-.7z"/>', lookuri: '<path d="M12 4l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2z"/>', fundal: '<path d="M4 18l5-6 4 4 3-3 4 5M4 5h16v14H4z"/>', poza: '<path d="M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4"/>' };
const folosit = (id) => { if (id === 'lookuri' || id === 'fete') return false; const v = V[id], p = valoriPornire()[id]; if (id === 'fundal') return v.mod !== 'original'; if (id === 'poza' || id === 'repara') return JSON.stringify(v) !== JSON.stringify(p); return ['intens', 'nuanta', 'cearcan', 'pliu', 'creion', 'luciu'].some((k) => v[k] > 0); };
function alegeUnealta(id) { unealta = id; edit = null; asteapta = false; oprestePensula(); paleta(); panou(); feteUI(); nevoie(); $('panou').scrollTop = 0; }
function paleta() {
  const n = $('paleta');
  if (!n.children.length) for (const u of [{ id: 'fete', nume: 'Fețe' }, { id: 'lookuri', nume: 'Look-uri' }, ...UNELTE]) {
    const i = el('i'); if (SEMN[u.id]) i.innerHTML = `<svg viewBox="0 0 24 24">${SEMN[u.id]}</svg>`;
    n.append(el('button', { cls: 'god', 'data-id': u.id, onclick: () => alegeUnealta(u.id) }, i, u.nume));
  }
  for (const b of n.children) {
    const id = b.dataset.id, act = id === unealta; b.style.setProperty('--c', SEMN[id] ? '#565656' : V[id].cul); b.classList.toggle('pus', folosit(id) || !!SEMN[id]); b.setAttribute('aria-current', act);
    if (act && b.dataset.v !== '1') b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); b.dataset.v = act ? '1' : '';
  }
}

function mostre(u, cheie, lista) {
  const r = el('div', { cls: 'mostre' }), v = V[u.id];
  const alege = (h, final = true) => {
    v[cheie] = h; const k = cheie === 'cul2' ? (u.id === 'fard' ? 'pliu' : 'creion') : (u.cheieCul || 'intens');
    if (v[k] === 0) v[k] = 50;
    if (final) { memoreaza(); panou(); } paleta(); nevoie(); arata();
  };
  for (const h of lista) r.append(el('button', { cls: 'mostra', c: h, 'aria-label': 'Culoare ' + h, 'aria-pressed': v[cheie] === h, onclick: () => alege(h) }));
  const alta = !lista.includes(v[cheie]), i = el('input', { type: 'color', 'aria-label': 'Altă culoare', oninput: () => alege(i.value, false), onchange: () => alege(i.value) }); i.value = v[cheie];
  r.append(el('span', { cls: 'mostra alta', 'aria-pressed': alta }, i)); return r;
}

// Intensitatea de la Look-uri înmulțește fiecare produs. Sliderele lui arată cât se vede de fapt, iar când
// miști unul, înmulțirea se topește în toate: poza nu se schimbă, dar 100 înseamnă iar 100.
const CU_TOTUL = { ten: ['intens', 'nuanta', 'cearcan'], contur: ['intens'], iluminator: ['intens'], blush: ['intens'], fard: ['intens', 'pliu'], tus: ['intens'], gene: ['intens'], sprancene: ['intens'], buze: ['intens', 'creion', 'luciu'], lentile: ['intens'] };
const catSeVede = (x, tot) => { const k = (x / 100) ** 1.3, t = tot / 100; return Math.round(100 * Math.min(1, t <= 1 ? k * t : 1 - (1 - k) ** t) ** (1 / 1.3)); };
function topeste(st) { if (st.general.tot === 100) return st; for (const t in CU_TOTUL) for (const k of CU_TOTUL[t]) if (st[t]) st[t][k] = catSeVede(st[t][k], st.general.tot); st.general.tot = 100; return st; }
function topesteTot() { if (!P || (V.general.tot === 100 && alesi().every((o) => o.stil.general.tot === 100))) return; sincron(); for (const o of alesi()) topeste(o.stil); topeste(V); vechi = doarMach(V); }

function slider(u, c) {
  const v = V[u.id], id = `s-${u.id}-${c.cheie}`, o = el('output', { for: id }), i = el('input', { type: 'range', id, min: c.min, max: c.max, step: 1 });
  const pune = () => { const x = +i.value, a = (x - c.min) / (c.max - c.min) * 100, z = (0 - c.min) / (c.max - c.min) * 100, st = Math.min(a, z), l = Math.abs(a - z); i.style.setProperty('--l', l + '%'); i.style.setProperty('--a', l >= 100 ? '0' : st / (100 - l) * 100 + '%'); o.value = x; };
  i.value = CU_TOTUL[u.id]?.includes(c.cheie) ? catSeVede(v[c.cheie], V.general.tot) : v[c.cheie]; pune();
  i.oninput = () => { if (CU_TOTUL[u.id]) topesteTot(); v[c.cheie] = +i.value; pune(); if (c.tip === 'm') murdar.add(u.id); if (c.tip === 'f') murdar.add('raza'); if (c.tip === 'b') { murdar.add('baza'); if (c.cheie === 'curat') nevoie(); } if (u.id === 'par') nevoie(); arata(); };
  i.onchange = () => { if (c.tip === 'b') { dupaBaza(); arata(); } memoreaza(); paleta(); };
  return el('div', { cls: 'rand' }, el('label', { for: id }, c.nume), i, o);
}

const aleMele = () => { try { return JSON.parse(localStorage.getItem('lookuri') || '[]'); } catch { return []; } };
const pastreazaLook = (l) => { try { localStorage.setItem('lookuri', JSON.stringify(l)); return true; } catch { return false; } };
let asteptat = false;                // un look ales înainte să fie aleasă fața

// fiecare față aleasă primește alt machiaj, după ce se vede în poză la ea
async function surprinde() {
  if (!P || surprind) return; const asta = P;
  if (!alesi().length) { anunta(P.fete.length ? 'Alege întâi pe cine surprind' : 'Adaugă întâi o față', 3000); alegeUnealta('fete'); return; }
  surprind = true;
  try {
    anunta('Mă uit la ochi, ten și haine…', 0); await new Promise((r) => setTimeout(r, 40));
    await oameni(); await nevoie(true); if (P !== asta) return;
    P.fete.forEach((f, i) => {
      if (!P.activ[i]) return; const o = P.om[i], par = P.par?.[o.id];
      const an = analizeaza({ src: P.src, mic: P.mic, w: P.w, h: P.h, f, inf: o.inf, pers: P.brut || P.pers, par, altele: P.fete.filter((g) => g !== f), corp: P.vazut?.[o.id] ? { V: P.vazut[o.id], W: P.W } : null }), s = compune(an, o.expl?.alese), b = doarMach(valoriPornire());
      for (const t in s.v) Object.assign(b[t], s.v[t]); o.stil = b; o.expl = { titlu: s.titlu, text: s.text, culori: s.culori, alese: s.alese };
      PE_FATA.forEach((t) => t !== 'piele' && o.mur.add(t));
    });
    const k = new Set(alesi().map((o) => o.id)); urme = urme.filter((u) => !k.has(u.f)); panzePensula.clear();
    anunta(null); incarca(alesi()[0]); memoreaza(); arata(); paleta(); panou(); $('panou').scrollTop = 0;
  } catch (e) { console.error(e); if (P === asta) anunta('Nu am reușit de data asta. Încearcă din nou.', 4000); }
  finally { surprind = false; }
}
let surprind = false;

function aplicaLook(v) { for (const o of alesi()) o.expl = null; const b = valoriPornire(); for (const k in b) if (k !== 'poza' && k !== 'fundal' && k !== 'general' && k !== 'repara') V[k] = { ...b[k], ...(v[k] || {}) }; asteptat = !alesi().length; sincron(true); PE_FATA.forEach((t) => t !== 'piele' && murdar.add(t)); memoreaza(); nevoie(); arata(); paleta(); panou(); }

function scoateMachiajul() { const k = new Set(alesi().map((o) => o.id)); urme = urme.filter((u) => !k.has(u.f)); panzePensula.clear(); aplicaLook({}); feteUI(); }
function explicatii() {
  const cu = P.om.map((o, i) => [o, i]).filter(([o, i]) => P.activ[i] && o.expl);
  return cu.map(([o, i]) => el('div', { cls: 'expl' }, el('div', { cls: 'expl-cap' }, el('b', {}, (P.fete.length > 1 ? `Fața ${i + 1}: ` : '') + o.expl.titlu), el('span', { cls: 'pic' }, ...o.expl.culori.map((c) => el('i', { c })))), ...o.expl.text.map((t) => el('p', {}, t))));
}

function panou() {
  const n = $('panou'); if (!P) return;
  const lung = n.scrollTop; n.replaceChildren();
  if (unealta === 'fete') { panouFete(n); return; }
  if (!P.activ.some(Boolean) && !['repara', 'fundal', 'poza'].includes(unealta)) n.append(el('div', { cls: 'alege' }, el('span', {}, P.fete.length ? 'Nicio față aleasă' : 'Nicio față găsită'), el('button', { cls: 'plin mic-b', onclick: () => alegeUnealta('fete') }, P.fete.length ? 'Alege fața' : 'Adaugă fața')));
  if (unealta === 'lookuri') {
    const r = el('div', { cls: 'chipuri' });
    for (const l of LOOKURI) r.append(el('button', { cls: 'chip', onclick: () => aplicaLook(l.v) }, el('i', { c: l.cul }), l.nume));
    const mele = aleMele();
    n.append(el('div', { cls: 'cap' }, el('h2', {}, 'Look-uri'), el('button', { onclick: scoateMachiajul }, 'Scoate machiajul')),
      el('button', { cls: 'plin lat', onclick: surprinde }, 'Surprinde-mă!'),
      el('div', { cls: 'intens' }, slider({ id: 'general' }, { cheie: 'tot', nume: 'Intensitate', min: 0, max: 200, tip: '' }), el('div', { cls: 'capete', 'aria-hidden': 'true' }, el('span', {}, 'Discret'), el('span', {}, 'Strident'))), ...explicatii(), r,
      el('p', { cls: 'nota' }, 'Un look pune sliderele într-o poziție de pornire. De acolo reglezi tu fiecare produs.'),
    );
    n.style.setProperty('--cul', '#e8e8e8');
    if (mele.length) {
      const m = el('div', { cls: 'chipuri' });
      mele.forEach((l, i) => m.append(el('button', { cls: 'chip', onclick: () => aplicaLook(l.v) }, el('i', { c: l.v.buze?.cul || '#888' }), l.nume), el('button', { cls: 'chip', 'aria-label': 'Șterge look-ul ' + l.nume, onclick: () => { const a = aleMele(); a.splice(i, 1); pastreazaLook(a); panou(); } }, '×')));
      n.append(el('p', { cls: 'et-cul' }, 'Ale tale'), m);
    }
    n.append(el('div', { cls: 'pens' }, el('button', { cls: 'chip', onclick: () => { $('lNume').value = 'Look ' + (mele.length + 1); $('dLook').showModal(); $('lNume').select(); } }, 'Păstrează look-ul de acum')));
    return;
  }
  const u = UNEALTA[unealta], v = V[u.id];
  n.style.setProperty('--cul', u.culori && u.id !== 'fundal' ? v.cul : '#e8e8e8');
  n.append(el('div', { cls: 'cap' }, el('h2', {}, u.nume), el('button', { onclick: () => { V[u.id] = valoriPornire()[u.id]; stergeUrme(u.id); murdar.add(u.id); if (u.id === 'repara') dupaBaza(); memoreaza(); arata(); paleta(); panou(); } }, 'Resetează')));
  if (u.id === 'repara') n.append(el('button', { cls: 'plin lat', onclick: reparaAutomat }, 'Repară automat'));
  if (u.moduri) { const r = el('div', { cls: 'chipuri' }); for (const [k, t] of u.moduri) r.append(el('button', { cls: 'chip', 'aria-pressed': v.mod === k, onclick: () => { v.mod = k; murdar.add('raza'); memoreaza(); nevoie(); arata(); paleta(); panou(); } }, t)); n.append(r); }
  if (u.culori && (!u.moduri || v.mod === 'culoare')) n.append(el('p', { cls: 'et-cul' }, u.titluCul), mostre(u, 'cul', u.culori));
  if (u.culori2) n.append(el('p', { cls: 'et-cul' }, u.titluCul2), mostre(u, 'cul2', u.culori2));
  for (const c of u.ctrl) if (!(u.id === 'fundal' && v.mod !== 'estompat')) n.append(slider(u, c));
  if (u.id === 'poza') n.append(el('div', { cls: 'pens' }, el('button', { cls: 'chip', onclick: roteste }, 'Rotește 90°')));
  if (u.pensula && !(u.id === 'fundal' && v.mod === 'original')) {
    const b = (m, t) => el('button', { cls: 'chip', 'aria-pressed': pens === m, onclick: () => { if (pens === m) oprestePensula(); else { pens = m; if (u.id !== 'fundal' && !v.intens && !v.nuanta) { v.intens = 50; memoreaza(); paleta(); nevoie(); arata(); } } panou(); } }, t);
    const r = el('div', { cls: 'pens' }, b('pensula', 'Pensulă'), b('radiera', 'Radieră'));
    if (urme.some((x) => aUneltei(x, u.id))) r.append(el('button', { cls: 'chip', onclick: () => { stergeUrme(u.id); murdar.add(u.id); memoreaza(); arata(); panou(); } }, 'Șterge corecturile'));
    n.append(r);
    if (pens) {
      const i = el('input', { type: 'range', id: 's-marime', min: 4, max: 90 }), o = el('output', {}); i.value = marime;
      const pune = () => { marime = +i.value; i.style.setProperty('--l', (marime - 4) / 86 * 100 + '%'); o.value = marime; }; pune(); i.oninput = pune;
      n.append(el('div', { cls: 'rand' }, el('label', { for: 's-marime' }, 'Mărime'), i, o), el('p', { cls: 'nota' }, 'Un deget desenează, două degete măresc și mută poza.'));
    }
  }
  if (u.nota && !(u.id === 'fundal' && v.mod === 'original')) n.append(el('p', { cls: 'nota' }, u.nota));
  n.scrollTop = lung;
}
const aUneltei = (x, id) => x.id === id && (x.f == null || alesi().some((o) => o.id === x.f));
function stergeUrme(id) { if (urme.some((x) => aUneltei(x, id))) { urme = urme.filter((x) => !aUneltei(x, id)); panzePensula.clear(); } }
function oprestePensula() { pens = null; $('cerc').hidden = true; }

/* ---------- alegerea și așezarea fețelor ---------- */
let edit = null, asteapta = false, pusaLa = -1e4;
const inPx = (f) => f.map((q) => ({ x: q.x * P.w, y: q.y * P.h })), din01 = (f) => f.map((q) => ({ x: q.x / P.w, y: q.y / P.h }));
const LINII = [[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109,10], [33,160,158,133,153,144,33], [263,387,385,362,380,373,263], [61,40,37,0,267,270,291,321,314,17,84,91,61], [70,63,105,66,107], [300,293,334,296,336]];

function feteSchimbate() { P.par = null; P.corp = null; P.vazut = null; toateMastile(); incarca(alesi()[0]); nevoie(); arata(); feteUI(); if (unealta === 'fete') panou(); paleta(); }
// atingi o față: lucrezi la ea; o mai atingi o dată: n-o mai alegi. Machiajul ei rămâne.
function alegeFete(care) {
  sincron(); const pus = asteptat ? doarMach(V) : null; P.activ = P.fete.map((_, i) => care(i));
  if (pus && alesi().length) { for (const o of alesi()) if (!areMachiaj(o)) { o.stil = copie(pus); PE_FATA.forEach((t) => o.mur.add(t)); } asteptat = false; }
  incarca(alesi()[0]); if (pus && !asteptat) memoreaza(); arata(); feteUI(); panou(); paleta();
}
const comutaFata = (i) => { const era = P.activ[i] && alesi().length === 1; alegeFete((k) => k === i && !era); };

// Pentru fiecare față machiată, rețeaua spune ce e piele, păr, ramă sau mână. Rulează în
// fundal: machiajul apare imediat, iar când vine răspunsul se așază mai exact.
function oameni() {
  const p = P; if (!p || p.faraRetea) return; const sem = document.documentElement.dataset; p.lucruCorp ??= (async () => {
    sem.corp = 1;
    for (;;) {
      const i = p.fete.findIndex((f, j) => p.om[j]?.inf && (p.activ[j] || areMachiaj(p.om[j])) && p.corp?.[p.om[j].id]?.f !== f); if (i < 0 || P !== p) break;
      const f = p.fete[i], o = p.om[i];
      try {
        const v = await vedeCorp(p.src, p.W, p.H, f); if (P !== p || p.fete[i] !== f) continue; if (!v.length) throw new Error('față în afara pozei');
        const g = await inFataBuzelor(p.src, p.W, p.H, f, v).catch((e) => { console.warn('buze', e); return null; }); if (P !== p || p.fete[i] !== f) continue;
        p.corp = { ...p.corp, [o.id]: { ...hartiFata(g?.Z ? [v[0], g.Z, ...v.slice(1)] : v, p.W, p.H, f, g?.liber), f } }; p.vazut = { ...p.vazut, [o.id]: v }; const cb = g?.liber && buzeLibere(f, g.liber); if (cb) o.inf.ref.buze = cb; o.inf.viz = masoaraVederea(f, o.inf, v); PE_FATA.forEach((t) => t !== 'par' && o.mur.add(t)); arata();
      } catch (e) { console.warn('parti', e); p.faraRetea = true; break; }
    }
  })().finally(() => { p.lucruCorp = null; delete sem.corp; });
  return p.lucruCorp;
}
function feteUI() {
  oameni();
  const n = $('fete'); n.replaceChildren(); n.hidden = !P || unealta !== 'fete'; if (n.hidden) return;
  if (edit) {
    n.append(el('div', { cls: 'linii' }));
    edit.lista.forEach(([, nume, sus], i) => {
      const b = el('div', { cls: 'prins' + (sus ? ' sus' : ''), role: 'button', tabindex: '0', 'aria-label': `${nume}, mută cu săgețile` }, el('i'), el('b'));
      const muta = (x, y) => { edit.la[i] = { x: Math.min(P.w, Math.max(0, x)), y: Math.min(P.h, Math.max(0, y)) }; edit.f = indoaie(edit.baza, edit.de, edit.la); asazaFete(); };
      let d = null;
      b.onpointerdown = (e) => { e.stopPropagation(); b.setPointerCapture(e.pointerId); const q = inPoza(local(e)); d = { x: edit.la[i].x - q.x * P.w, y: edit.la[i].y - q.y * P.h }; };
      b.onpointermove = (e) => { if (!d) return; const q = inPoza(local(e)); muta(q.x * P.w + d.x, q.y * P.h + d.y); };
      b.onpointerup = b.onpointercancel = () => { d = null; };
      b.onkeydown = (e) => { const s = P.w / 300, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (m) { e.preventDefault(); muta(edit.la[i].x + m[0], edit.la[i].y + m[1]); } };
      n.append(b);
    });
  } else P.fete.forEach((_, i) => n.append(el('button', { cls: 'inel' + (asteapta ? ' stins' : ''), 'aria-pressed': P.activ[i], 'aria-label': `Fața ${i + 1}`, onclick: () => { if (performance.now() - pusaLa > 700) comutaFata(i); } }, el('span', areMachiaj(P.om[i]) && !P.activ[i] ? { style: `background:${P.om[i].stil.buze.intens ? P.om[i].stil.buze.cul : '#c98476'}` } : {}, P.activ[i] ? '✓' : ''))));
  asazaFete();
}

function asazaFete() {
  const n = $('fete'); if (n.hidden || !P) return;
  const k = vedere.baza * vedere.k;
  if (edit) {
    if (n.children.length !== edit.lista.length + 1) return;
    const [l, ...pr] = n.children, r = scena.getBoundingClientRect();
    l.innerHTML = `<svg width="${r.width}" height="${r.height}">${LINII.map((t) => `<polyline points="${t.map((i) => `${(vedere.x + edit.f[i].x * k).toFixed(1)},${(vedere.y + edit.f[i].y * k).toFixed(1)}`).join(' ')}"/>`).join('')}</svg>`;
    pr.forEach((b, i) => { b.style.left = vedere.x + edit.la[i].x * k + 'px'; b.style.top = vedere.y + edit.la[i].y * k + 'px'; });
  } else if (n.children.length === P.fete.length) [...n.children].forEach((b, i) => {
    const c = cutieFata(P.fete[i]), w = Math.max(48, c.w * P.w * k * 1.25), h = Math.max(48, c.h * P.h * k * 1.3);
    b.style.cssText = `left:${vedere.x + (c.x + c.w / 2) * P.w * k - w / 2}px;top:${vedere.y + (c.y + c.h * 0.46) * P.h * k - h / 2}px;width:${w}px;height:${h}px`;
  });
}

function incepeEdit(f, fel, tinta) { edit = { baza: f, f, lista: PRINSE[fel], de: locuri(f, PRINSE[fel]), la: locuri(f, PRINSE[fel]), tinta }; asteapta = false; anunta(null);
  if (fel === 'fin') { const xs = f.map((q) => q.x), ys = f.map((q) => q.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys), r = scena.getBoundingClientRect(), k = Math.min(r.width * 0.95 / (b - a), r.height * 0.82 / (d - c)) / vedere.baza; vedere.k = Math.min(8, Math.max(1, k)); vedere.x = r.width / 2 - (a + b) / 2 * vedere.baza * vedere.k; vedere.y = r.height * 0.45 - (c + d) / 2 * vedere.baza * vedere.k; aseaza(); }
  feteUI(); panou(); }

// Atingi mijlocul feței: caută întâi singur acolo, la mai multe mărimi și înclinări
async function adaugaLa(q) {
  const asta = P, px = q.x * P.W, py = q.y * P.H, m = Math.min(P.W, P.H); if (q.x < 0 || q.y < 0 || q.x > 1 || q.y > 1) return;
  asteapta = false; anunta('Caut fața acolo…', 0); feteUI(); panou(); let f = null;
  await new Promise((r) => setTimeout(r, 80));
  try { f = await cautaIn(P.src, P.W, P.H, px, py, [m * 0.45, m * 0.25, m * 0.8], [0, -0.55, 0.55, Math.PI / 2, -Math.PI / 2]); } catch (e) { console.error(e); }
  if (P !== asta || unealta !== 'fete') { if (P === asta) anunta(null); return; }
  if (f) { puneFata(f, -1); anunta('Am găsit fața și am ales-o', 3000); return; }
  incepeEdit(fataMedie(q.x * P.w, q.y * P.h, Math.min(P.w, P.h) * 0.36 / Math.max(1, vedere.k * 0.8)), 'nou', -1);
}

function puneFata(f, tinta) {
  if (tinta < 0) { // dacă e aceeași față, doar o alege
    const c = cutieFata(f), i = P.fete.findIndex((g) => { const b = cutieFata(g); return Math.hypot((b.x + b.w / 2 - c.x - c.w / 2) * P.w, (b.y + b.h / 2 - c.y - c.h / 2) * P.h) < Math.max(b.h, c.h) * P.h * 0.35; });
    if (i >= 0) { P.fete[i] = f; tinta = i; } else { P.fete.push(f); P.om.push(omNou()); tinta = P.fete.length - 1; }
  } else P.fete[tinta] = f;
  sincron(); P.om[tinta].inf = null; P.om[tinta].expl = null; P.activ = P.fete.map((_, k) => k === tinta);
  pusaLa = performance.now(); P.pers = null; P.brut = null; edit = null; feteSchimbate(); panou();
}

async function gataEdit() {
  const e = edit, asta = P; if (!e) return;
  let f = din01(e.f);
  if (e.tinta < 0) { // punctele spun unde sunt ochii: mai încearcă o dată, cu capul îndreptat
    const [a, b] = e.la, g = { x: (e.la[2].x + e.la[3].x) / 2, y: (e.la[2].y + e.la[3].y) / 2 }, s = P.W / P.w, d = Math.hypot(b.x - a.x, b.y - a.y), cx = (a.x + b.x + g.x) / 3, cy = (a.y + b.y + g.y) / 3;
    anunta('Potrivesc fața…', 0); let r = null;
    try { r = await cautaIn(P.src, P.W, P.H, cx * s, cy * s, [d * s * 4, d * s * 5.5], [Math.atan2(b.y - a.y, b.x - a.x)]); } catch (x) { console.error(x); }
    if (P !== asta || edit !== e) return;
    if (r) { const p = locuri(inPx(r), PRINSE.nou), er = Math.max(...p.map((q, i) => Math.hypot(q.x - e.la[i].x, q.y - e.la[i].y))); if (er < d * 0.35) f = r; }
    anunta(null);
  }
  puneFata(f, e.tinta);
}

function panouFete(n) {
  const alese = P.activ.filter(Boolean).length, buton = (t, f, cls = 'chip') => el('button', { cls, onclick: f }, t);
  if (edit) {
    n.append(el('div', { cls: 'cap' }, el('h2', {}, 'Potrivește fața')), el('p', { cls: 'nota' }, edit.tinta < 0 ? 'Nu am găsit singur fața. Trage punctele pe ochi, pe colțurile gurii și pe bărbie. Liniile arată unde va sta machiajul.' : 'Trage punctele unde liniile nu se așază bine. Mărește cu două degete.'),
      el('div', { cls: 'pens' }, buton('Gata', gataEdit, 'plin mic-b'), buton('Renunță', () => { edit = null; feteUI(); panou(); })));
    return;
  }
  const text = asteapta ? 'Atinge în poză mijlocul feței pe care vrei s-o adaugi.' : !P.fete.length ? 'Nu am găsit nicio față. Adaug-o tu: atingi unde e, iar dacă tot n-o văd, așezi câteva puncte.' : P.fete.length === 1 ? 'Fața găsită e aleasă. Dacă lipsește cineva, adaugă fața.' : alese ? 'Lucrezi la fața bifată. Fiecare are machiajul ei, care rămâne când treci la alta.' : 'Atinge în poză fața pe care vrei s-o machiezi.';
  n.append(el('div', { cls: 'cap' }, el('h2', {}, 'Fețe')), el('p', { cls: 'nota' }, text));
  if (P.fete.length) { const r = el('div', { cls: 'chipuri' }); P.fete.forEach((_, i) => r.append(el('button', { cls: 'chip', 'aria-pressed': P.activ[i], onclick: () => comutaFata(i) }, 'Fața ' + (i + 1)))); if (P.fete.length > 1) r.append(el('button', { cls: 'chip', 'aria-pressed': alese === P.fete.length, onclick: () => alegeFete(() => alese !== P.fete.length) }, 'Toate')); n.append(r); }
  const r = el('div', { cls: 'pens' }, asteapta ? buton('Renunță', () => { asteapta = false; feteUI(); panou(); }) : buton('Adaugă o față', () => { asteapta = true; feteUI(); panou(); }));
  if (!asteapta && alesi().some(areMachiaj)) r.append(buton('Scoate machiajul', scoateMachiajul));
  if (alese === 1 && !asteapta) {
    const i = P.activ.indexOf(true);
    r.append(buton('Potrivește punctele', () => incepeEdit(inPx(P.fete[i]), 'fin', i)), buton('Șterge fața', () => { const [o] = P.om.splice(i, 1); P.fete.splice(i, 1); P.activ.splice(i, 1); urme = urme.filter((u) => u.f !== o.id); motor.uita('#' + o.id); P.pers = P.brut = null; feteSchimbate(); }));
  }
  n.append(r);
}

let ceas = 0;
function anunta(t, ms = 3500) { const n = $('anunt'); clearTimeout(ceas); n.hidden = !t; if (t) { n.textContent = t; if (ms) ceas = setTimeout(() => { n.hidden = true; }, ms); } }

async function roteste() { const c = document.createElement('canvas'); c.width = P.H; c.height = P.W; const x = c.getContext('2d'); x.translate(P.H, 0); x.rotate(Math.PI / 2); x.drawImage(P.src, 0, 0); const f = P.fete.map((l) => l.map((q) => ({ x: 1 - q.y, y: q.x }))); await deschide(c, { fete: f, activ: [...P.activ], om: P.om }); }

/* ---------- vedere: mărire, mutare, pensulă ---------- */
const scena = $('scena'), foaie = $('foaie'), maner = $('maner');
function aseaza() {
  const r = scena.getBoundingClientRect(), w = P.w * vedere.baza * vedere.k, h = P.h * vedere.baza * vedere.k;
  vedere.x = w <= r.width ? (r.width - w) / 2 : Math.min(0, Math.max(r.width - w, vedere.x));
  vedere.y = h <= r.height ? (r.height - h) / 2 : Math.min(0, Math.max(r.height - h, vedere.y));
  foaie.style.width = P.w * vedere.baza + 'px'; foaie.style.height = P.h * vedere.baza + 'px';
  foaie.style.transform = `translate(${vedere.x}px,${vedere.y}px) scale(${vedere.k})`;
  asazaFete();
  maner.hidden = !compara; if (compara) { maner.style.left = Math.min(r.width, Math.max(0, vedere.x + taie * w)) + 'px'; maner.setAttribute('aria-valuenow', Math.round(taie * 100)); }
}
function incadreaza() { const r = scena.getBoundingClientRect(); if (!P || !r.width) return; vedere.baza = Math.min(r.width / P.w, r.height / P.h); vedere.k = 1; aseaza(); }
new ResizeObserver(() => { if (!P) return; const r = scena.getBoundingClientRect(); if (!r.width) return; vedere.baza = Math.min(r.width / P.w, r.height / P.h); aseaza(); }).observe(scena);

const deget = new Map(); let gest = null, urmaA = null, ultAtins = 0, atins = null;
const local = (e) => { const r = scena.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const inPoza = (q) => ({ x: (q.x - vedere.x) / (P.w * vedere.baza * vedere.k), y: (q.y - vedere.y) / (P.h * vedere.baza * vedere.k) });
function maresteLa(q, k) { const n = Math.min(8, Math.max(1, k)), f = n / vedere.k; vedere.x = q.x - (q.x - vedere.x) * f; vedere.y = q.y - (q.y - vedere.y) * f; vedere.k = n; aseaza(); }

function picteaza(q) {
  const n = inPoza(q), u = urmaA, L = u.p.length, pas = u.r * 0.22, de = L;
  if (!L) u.p.push(n.x, n.y);
  else { const x0 = u.p[L - 2], y0 = u.p[L - 1], a = P.h / P.w, d = Math.hypot(n.x - x0, (n.y - y0) * a), m = Math.floor(d / pas); for (let i = 1; i <= m; i++) u.p.push(x0 + (n.x - x0) * i * pas / d, y0 + (n.y - y0) * i * pas / d); }
  if (u.p.length === de) return;
  const c = panzePensula.get(cheiaUrmei(u)); if (c) urma(c.getContext('2d'), c.width, c.height, u, de);
  murdar.add(u.id); arata();
}
function anuleazaUrma() { if (!urmaA) return; urme = urme.filter((x) => x !== urmaA); panzePensula.delete(cheiaUrmei(urmaA)); murdar.add(urmaA.id); urmaA = null; arata(); }

scena.addEventListener('pointerdown', (e) => {
  if (!P || e.target.closest('.inel:not(.stins),.prins,.maner') || (e.pointerType === 'mouse' && e.button)) return;
  scena.setPointerCapture(e.pointerId); const q = local(e); deget.set(e.pointerId, q);
  if (deget.size === 2) { atins = null; anuleazaUrma(); const [a, b] = [...deget.values()]; gest = { d: Math.hypot(a.x - b.x, a.y - b.y), k: vedere.k, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; return; }
  if (deget.size > 2) return;
  if (pens) {
    const id = UNEALTA[unealta].pensula, n = inPoza(q); let cine = null;
    if (id !== 'fundal') { // corectura ține de fața aleasă cea mai apropiată
      let m = 1e9; P.fete.forEach((f, i) => { if (!P.activ[i]) return; const c = cutieFata(f), d = Math.hypot((c.x + c.w / 2 - n.x) * P.w, (c.y + c.h / 2 - n.y) * P.h); if (d < m) { m = d; cine = P.om[i].id; } });
      if (cine == null) { anunta('Alege întâi fața, la „Fețe”'); return; }
    }
    urmaA = { id, f: cine, mod: pens, r: marime / 2 / (P.w * vedere.baza * vedere.k), p: [] };
    const ch = cheiaUrmei(urmaA); pensulaT(motor, ch, motor.mW, motor.mH, panzePensula); urme = [...urme, urmaA]; if (!panzePensula.has(ch)) pensulaT(motor, ch, motor.mW, motor.mH, panzePensula);
    picteaza(q); return;
  }
  if (asteapta) { atins = q; return; }
  const t = performance.now(); if (t - ultAtins < 300) { if (vedere.k > 1.05) incadreaza(); else maresteLa(q, 2.5); ultAtins = 0; } else ultAtins = t;
});
scena.addEventListener('pointermove', (e) => {
  if (!P) return; const q = local(e);
  if (pens && e.pointerType !== 'touch' || urmaA) { const c = $('cerc'); c.hidden = false; c.style.cssText = `left:${q.x}px;top:${q.y}px;width:${marime}px;height:${marime}px`; }
  const v = deget.get(e.pointerId); if (!v) return; deget.set(e.pointerId, q);
  if (deget.size === 2 && gest) { const [a, b] = [...deget.values()], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; vedere.x += m.x - gest.m.x; vedere.y += m.y - gest.m.y; gest.m = m; maresteLa(m, gest.k * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, gest.d)); return; }
  if (urmaA) { for (const c of (e.getCoalescedEvents?.() || [e])) picteaza(local(c)); return; }
  if (deget.size === 1 && !pens) { vedere.x += q.x - v.x; vedere.y += q.y - v.y; aseaza(); }
});
const gataDeget = (e) => { const q0 = local(e); deget.delete(e.pointerId); if (atins && !deget.size) { const a = atins; atins = null; if (asteapta && e.type === 'pointerup' && Math.hypot(a.x - q0.x, a.y - q0.y) < 10) adaugaLa(inPoza(q0)); } if (deget.size < 2) gest = null; if (urmaA && !deget.size) { urmaA = null; memoreaza(); panou(); } if (e.pointerType === 'touch') $('cerc').hidden = true; };
scena.addEventListener('pointerup', gataDeget); scena.addEventListener('pointercancel', gataDeget);
scena.addEventListener('pointerleave', () => { $('cerc').hidden = true; });
scena.addEventListener('wheel', (e) => { if (!P) return; e.preventDefault(); maresteLa(local(e), vedere.k * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

const mutaTaie = (x) => { taie = Math.min(1, Math.max(0, x)); aseaza(); arata(); };
maner.addEventListener('pointerdown', (e) => { maner.setPointerCapture(e.pointerId); e.stopPropagation(); });
maner.addEventListener('pointermove', (e) => { if (maner.hasPointerCapture(e.pointerId)) mutaTaie(inPoza(local(e)).x); });
maner.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key]; if (d) { e.preventDefault(); mutaTaie(taie + d); } });
$('bCompara').onclick = () => { compara = !compara; $('bCompara').setAttribute('aria-pressed', compara); aseaza(); arata(); };

/* ---------- salvare ---------- */
async function exporta(limita = MAXIM) {
  await P.repar; await P.lucru; await oameni();
  const c = document.createElement('canvas'), m = new Motor(c, { fin: false });
  try {
    const mx = Math.min(limita, m.gl.getParameter(m.gl.MAX_TEXTURE_SIZE)), k = Math.min(1, mx / Math.max(P.W, P.H)), w = Math.round(P.W * k), h = Math.round(P.H * k);
    m.poza(P.src, w, h); faMasti(m, new Set(['baza', 'fundal']), null, true); m.deseneaza(straturi(), finale(), -1);
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95)); if (!b) throw new Error('memorie');
    return { b, w, h };
  } finally { m.inchide(); }
}
let ultUrl = null;
$('bSalveaza').onclick = async () => {
  if (!P || lucreaza) return; lucreaza = 1; $('bSalveaza').disabled = true; anunta('Pregătesc poza…', 0); await new Promise((r) => setTimeout(r, 30));
  let r = null; for (const l of [MAXIM, 2560, PREV]) { try { r = await exporta(l); break; } catch (e) { console.warn(e); } }
  lucreaza = 0; $('bSalveaza').disabled = false;
  if (!r) return anunta('Nu am putut salva poza. Închide alte aplicații și încearcă din nou.', 6000);
  anunta(null); if (ultUrl) URL.revokeObjectURL(ultUrl); ultUrl = URL.createObjectURL(r.b);
  const nume = `machiaj-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.jpg`, f = new File([r.b], nume, { type: 'image/jpeg' });
  $('dImg').src = ultUrl; $('dInfo').textContent = `${r.w} × ${r.h} pixeli, ${(r.b.size / 1048576).toFixed(1).replace('.', ',')} MB`;
  $('dDescarca').href = ultUrl; $('dDescarca').download = nume;
  // pe iPhone, descărcarea ajunge în Fișiere; în Poze se ajunge doar prin meniul de trimitere
  const trimite = !!navigator.canShare?.({ files: [f] }), iph = trimite && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
  $('dTrimite').textContent = iph ? 'Salvează în Poze' : 'Trimite'; $('dTrimite').className = iph ? 'plin' : 'gol'; $('dDescarca').className = iph ? 'gol' : 'plin'; if (iph) { $('dDescarca').before($('dTrimite')); $('dInfo').textContent += '. În meniul care se deschide, alege salvarea imaginii.'; }
  $('dTrimite').hidden = !trimite; $('dTrimite').onclick = () => navigator.share({ files: [f] }).catch(() => {});
  $('dSalvare').showModal();
};
$('dInchide').onclick = () => $('dSalvare').close();
$('dLook').addEventListener('close', () => {
  if ($('dLook').returnValue !== 'da') return; const v = topeste(copie(V)); delete v.poza; delete v.fundal; delete v.general; delete v.repara;
  const ok = pastreazaLook([...aleMele(), { nume: $('lNume').value.trim() || 'Look', v }]); anunta(ok ? 'Look păstrat pe telefon' : 'Browserul nu permite păstrarea look-urilor'); panou();
});

/* ---------- pornire ---------- */
async function dinFisier(fis) {
  if (!fis) return; $('stare').textContent = 'Deschid poza…';
  try { await deschide(await citeste(fis)); $('stare').textContent = ''; }
  catch (e) { console.error(e); $('editor').hidden = true; $('start').hidden = false; P = null; $('stare').textContent = e.message === 'fara-webgl' ? 'Browserul ăsta nu poate afișa editorul. Încearcă în Chrome, la zi.' : 'Nu am putut deschide poza. Încearcă un fișier JPG sau PNG.'; }
}
$('bAlege').onclick = () => $('fisier').click();
$('fisier').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; dinFisier(f); };
$('bCamera').onclick = async () => { const c = await deschideCamera(); if (c) deschide(c).catch((e) => { console.error(e); $('editor').hidden = true; $('start').hidden = false; $('stare').textContent = 'Nu am putut deschide poza din cameră.'; }); };
$('bNoua').onclick = () => { if (poz > 0 && !confirm('Alegi altă poză? Machiajul nesalvat se pierde.')) return; edit = null; asteapta = false; $('fete').replaceChildren(); $('fete').hidden = true; oprestePensula(); compara = false; $('bCompara').setAttribute('aria-pressed', false); P = null; anunta(null); $('editor').hidden = true; $('start').hidden = false; };
window.addEventListener('beforeunload', (e) => { if (P && poz > 0) e.preventDefault(); });
$('ecran').addEventListener('webglcontextlost', (e) => { e.preventDefault(); anunta('Telefonul a eliberat memoria grafică. Reîncarcă pagina.', 0); });

const G = ['#c98476', '#c2182f', '#e3c1a5', '#a86f55', '#4a4348', '#e98f8c', '#ffe6c4', '#6f7d5a', '#c79a4b', '#5c7f95', '#7a1530', '#d9a67f'];
G.forEach((c, i) => $('godeuri').append(el('i', { c, cls: i === 1 || i === 6 || i === 8 ? 'lat' : '' })));
paleta();
pregatesteFata().catch((e) => { console.error(e); $('stare').textContent = e.message === 'fara-webgl' ? 'Browserul ăsta nu are accelerare grafică. Deschide pagina în Chrome, pe telefon.' : 'Detectarea feței nu s-a încărcat. Verifică internetul și reîncarcă pagina.'; });
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
