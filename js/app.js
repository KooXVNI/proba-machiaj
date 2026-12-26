import { Motor, hexRgb } from './motor.js?v=4';
import { DESEN, piele, faraOchi, latimeFata } from './masti.js?v=4';
import { UNELTE, UNEALTA, LOOKURI, valoriPornire } from './unelte.js?v=4';
import { pregatesteFata, gasesteFete, decupeaza } from './detectare.js?v=4';
import { estimeazaPar, unesteParul } from './par.js?v=4';
import { masoara, curata, propune } from './curatare.js?v=4';
import { deschideCamera } from './camera.js?v=4';

const $ = (i) => document.getElementById(i);
const el = (tag, atr = {}, ...copii) => { const e = document.createElement(tag); for (const k in atr) { if (k === 'cls') e.className = atr[k]; else if (k.startsWith('on')) e[k] = atr[k]; else if (k === 'c') e.style.setProperty('--c', atr[k]); else if (atr[k] !== undefined) e.setAttribute(k, atr[k]); } e.append(...copii); return e; };
const PREV = 1440, MAXIM = 4096;

let motor = null, P = null, V = valoriPornire(), urme = [], unealta = 'lookuri';
let istoric = [], poz = -1, pens = null, marime = 28, taie = 0.5, compara = false, lucreaza = 0;
const vedere = { k: 1, x: 0, y: 0, baza: 1 };

/* ---------- poza ---------- */
async function citeste(fis) {
  try { return await createImageBitmap(fis, { imageOrientation: 'from-image' }); } catch { /* unele browsere au nevoie de <img> */ }
  const u = URL.createObjectURL(fis);
  try { const i = new Image(); i.src = u; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
}

function panza(sursa, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(sursa, 0, 0, w, h); return c; }

async function deschide(sursa, pastreaza = false) {
  const lw = sursa.naturalWidth || sursa.width, lh = sursa.naturalHeight || sursa.height;
  if (!lw || !lh) throw new Error('poza goală');
  const k = Math.min(1, MAXIM / Math.max(lw, lh)), W = Math.round(lw * k), H = Math.round(lh * k);
  const src = panza(sursa, W, H), q = Math.min(1, PREV / Math.max(W, H));
  const nou = { src, W, H, w: Math.round(W * q), h: Math.round(H * q), fete: [], activ: [], pers: null, par: null };
  nou.mic = panza(src, nou.w, nou.h); nou.date = nou.mic.getContext('2d', { willReadFrequently: true });
  $('start').hidden = true; $('editor').hidden = false;
  if (!motor) motor = new Motor($('ecran'));
  P = nou; urme = []; motor.poza(P.mic, P.w, P.h); panzePensula.clear();
  for (const t in motor.tex) if (/^(m_|p_)/.test(t)) { motor.gl.deleteTexture(motor.tex[t].id); delete motor.tex[t]; }
  if (!pastreaza) { V = valoriPornire(); unealta = 'lookuri'; oprestePensula(); }
  else if (V.fundal.mod !== 'original' || V.par.intens || V.repara.curat) setTimeout(() => nevoie(), 0);
  istoric = []; poz = -1; memoreaza(); incadreaza(); arata(); panou(); paleta(); feteUI();
  anunta('Caut fața în poză…', 0);
  const asta = P;
  try { const f = await gasesteFete(src, W, H); if (P !== asta) return; P.fete = f; P.activ = f.map(() => true); }
  catch (e) { console.error(e); if (P === asta) anunta('Detectarea feței nu a pornit. Verifică internetul la prima folosire și reîncarcă pagina.', 9000); return; }
  if (!P.fete.length) anunta('Nu am găsit o față. Încearcă o poză din față, mai luminoasă. Fundalul și reglajele pozei merg oricum.', 9000);
  else anunta(null);
  feteUI(); toateMastile(); arata(); panou();
  if (P.fete.length && !pastreaza) setTimeout(() => { if (P === asta && !V.repara.curat && propune(masurat())) anunta('Poza are granulație. Încearcă „Repară”.', 5000); }, 400);
}
const masurat = () => (P.masura ??= masoara(P.src));

async function reparaAutomat() {
  if (!P) return; anunta('Măsor zgomotul…', 0); await new Promise((r) => setTimeout(r, 40));
  const v = propune(masurat());
  if (!v) { anunta('Poza e deja curată. Poți ridica puțin claritatea.', 4500); return; }
  Object.assign(V.repara, v); memoreaza(); panou(); paleta(); await nevoie(); dupaBaza(); arata();
}
// măștile care se sprijină pe poză se refac după ce se schimbă baza
const dupaBaza = () => ['baza', 'piele', 'ten', 'contur', 'iluminator', 'blush', 'buze', 'fundal', 'par'].forEach((t) => murdar.add(t));

/* ---------- măști ---------- */
const MOALE = { ten: 0.09, contur: 0.1, iluminator: 0.065, blush: 0.07, fard: 0.05, tus: 0.009, sprancene: 0.008, buze: 0.014, lentile: 0.01 };
const panzePensula = new Map();   // corecturile făcute cu pensula, pe unealtă

const feteActive = () => P.fete.filter((_, i) => P.activ[i]);
function culoareMedie(puncte) {
  let r = 0, g = 0, b = 0, n = 0; const R = Math.max(1, P.w / 400 | 0);
  for (const f of feteActive()) for (const i of puncte) {
    const p1 = f[i[0] ?? i], p2 = f[i[1] ?? i], x = Math.round((p1.x + p2.x) / 2 * P.w) - R, y = Math.round((p1.y + p2.y) / 2 * P.h) - R; if (x < 0 || y < 0 || x + 2 * R >= P.w || y + 2 * R >= P.h) continue;
    const d = P.date.getImageData(x, y, 2 * R + 1, 2 * R + 1).data; for (let j = 0; j < d.length; j += 4) { r += d[j]; g += d[j + 1]; b += d[j + 2]; n++; }
  }
  return n ? [r / n / 255, g / n / 255, b / n / 255] : [0.8, 0.62, 0.52];
}
const lum = (c) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;

function deseneazaUrme(ctx, w, h, id, de = 0) {
  for (let n = de; n < urme.length; n++) { const u = urme[n]; if (u.id === id) urma(ctx, w, h, u, 0); }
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
  if (!urme.some((u) => u.id === id)) return null;
  let c = cache?.get(id);
  if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); deseneazaUrme(x, w, h, id); cache?.set(id, c); }
  return m.urca('p_' + id, c);
}

function faMasti(m, ids, cache) {
  const f = feteActive(), kS = m.W;
  m.negru = P.negru;
  if (ids.has('baza')) { if (P.curat && !m.curatT) m.curat(P.curat); const r = V.repara; m.baza(r.curat / 100, (r.clar / 100) ** 1.2, r.graunte / 100); }
  const lat = f.length ? f.reduce((s, q) => s + Math.hypot((q[454].x - q[234].x) * m.W, (q[454].y - q[234].y) * m.H), 0) / f.length : 0;
  const cu = (fn, val) => (c, w, h) => { for (const q of f) fn(c, q.map((t) => ({ x: t.x * w, y: t.y * h })), val); };
  const P_ = (id) => pensulaT(m, id, m.mW, m.mH, cache);
  if (ids.has('piele') && f.length) {
    m.pieleT(cu(piele), P.ten, lat * 0.012);
    m.masca('faraOchi', (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); cu(faraOchi)(c, w, h); }, lat * 0.003);
    m.pozaDifuza(lat * 0.022);
  }
  for (const id of ['ten', 'contur', 'iluminator', 'blush', 'fard', 'tus', 'gene', 'sprancene', 'buze', 'lentile']) {
    if (!ids.has(id)) continue;
    const v = V[id], pn = P_(id), moale = id === 'gene' ? Math.max(0.6 * m.W / P.w, lat * 0.0013) : lat * MOALE[id] * (0.08 + 0.92 * v.fin / 100);
    if (!f.length && !pn) { if (m.tex['m_' + id]) m.masca(id, () => {}, 0); continue; }
    const clip = f.length ? ({ ten: m.piele, contur: m.piele, iluminator: m.piele, blush: m.piele, fard: m.tex.m_faraOchi }[id] || null) : null;
    m.masca(id, cu(DESEN[id], v), moale, { clip, pensula: pn, tarie: { tus: 1.45, gene: 1.7 }[id] || 1 });
    if (id === 'ten') m.masca('cearcan', cu(DESEN.cearcan), lat * 0.022, { clip: m.tex.m_faraOchi, pensula: pn, adauga: 0 });
    if (id === 'fard') m.masca('pliu', cu(DESEN.pliu, v), lat * MOALE.fard * (0.15 + 0.6 * v.fin / 100), { clip: m.tex.m_faraOchi, pensula: pn, adauga: 0 });
    if (id === 'buze') {
      if (f.length) m.prindeBuze('buze', lum(P.ref.buze), lat * 0.004);
      m.masca('creion', cu(DESEN.creion), lat * (0.0015 + 0.005 * v.fin / 100), { clip: m.tex.m_buze, pensula: pn, adauga: 0 });
      m.masca('luciu', cu(DESEN.luciu), lat * 0.007, { pensula: pn, adauga: 0 });
    }
  }
  if (ids.has('fundal') && P.pers) { m.mascaDate('fundal', P.pers, { pensula: P_('fundal') }); ids.add('raza'); }
  if (ids.has('raza') && P.pers && V.fundal.mod === 'estompat') m.fundalDifuz(kS * (0.002 + 0.028 * V.fundal.raza / 100));
  if (ids.has('par') && P.par) m.mascaDate('par', P.par, { pensula: P_('par') });
}
// Lumina din poză, citită din albul ochilor: un ruj în lumină slabă și caldă trebuie
// să fie și el mai închis și mai cald. Tot aici: cel mai închis ton din zona ochilor.
function masoaraLumina() {
  const alb = [], tot = [];
  for (const f of feteActive()) for (const [a, b, j, s] of [[33, 133, 145, 159], [263, 362, 374, 386]]) {
    const x0 = Math.min(f[a].x, f[b].x) * P.w | 0, x1 = Math.max(f[a].x, f[b].x) * P.w | 0, y0 = f[s].y * P.h | 0, y1 = f[j].y * P.h | 0; if (x1 - x0 < 4 || y1 - y0 < 2 || x0 < 0 || y0 < 0 || x1 >= P.w || y1 >= P.h) continue;
    const d = P.date.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    for (let i = 0; i < d.length; i += 4) { const c = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], l = lum(c), sat = (Math.max(...c) - Math.min(...c)) / Math.max(0.05, ...c); tot.push(l); if (sat < 0.35) alb.push([l, c]); }
  }
  tot.sort((a, b) => a - b); P.negru = tot.length ? Math.min(0.05, linie(tot[tot.length * 0.03 | 0])) : 0.004;
  alb.sort((a, b) => b[0] - a[0]); const q = alb.slice(alb.length * 0.05 | 0, alb.length * 0.3 | 0);
  if (q.length < 12) { P.lumina = [1, 1, 1]; return; }
  const m = [0, 1, 2].map((i) => q.reduce((s, x) => s + x[1][i], 0) / q.length), l = lum(m);
  const tarie = Math.min(1.1, Math.max(0.62, l / 0.74)), blind = 0.6;                 // corecție parțială, ca să nu exagereze
  P.lumina = m.map((x) => linie(tarie) ** 0.8 * Math.min(1.25, Math.max(0.75, linie(x / l))) ** blind);
}
const linie = (x) => Math.max(0, x) ** 2.2;
const TOATE = ['baza', 'piele', 'ten', 'contur', 'iluminator', 'blush', 'fard', 'tus', 'gene', 'sprancene', 'buze', 'lentile', 'fundal', 'par'];
let murdar = new Set();
function toateMastile() {
  P.ten = culoareMedie([50, 280, 205, 425, 101, 330, 151, 9]);
  P.ref = { ten: P.ten, buze: culoareMedie([[181, 178], [84, 87], [17, 14], [314, 317], [405, 402], [39, 81], [37, 82], [267, 312], [269, 311]]), fard: culoareMedie([[223, 159], [443, 386], [222, 158], [442, 385], [224, 160], [444, 387]]), blush: culoareMedie([205, 425, 50, 280]), iris: culoareMedie([469, 470, 471, 474, 475, 476]) };
  masoaraLumina();
  TOATE.forEach((t) => murdar.add(t));
}

/* ---------- desenare ---------- */
let cerut = 0;
function arata() { if (!cerut) cerut = requestAnimationFrame(() => { cerut = 0; if (!P || !motor) return; try { if (murdar.size) { const m = murdar; murdar = new Set(); if (P.ref) faMasti(motor, m, panzePensula); else if (m.has('baza')) faMasti(motor, new Set(['baza']), panzePensula); } motor.deseneaza(straturi(), finale(), compara ? taie : -1); } catch (e) { console.error(e); anunta('Telefonul nu are destulă memorie pentru poza asta. Încearcă una mai mică.', 8000); } }); }

function straturi() {
  const v = V, r = P.ref || {}, L = P.lumina || [1, 1, 1], tot = v.general.tot / 100;
  const brut = (h) => hexRgb(h).map(linie), c = (h) => brut(h).map((x, i) => x * L[i]), ref = (x) => (x || [0.6, 0.5, 0.45]).map(linie);
  // un pigment transparent nu poate lumina mult pielea; altfel arată ca o pată de vopsea
  const sub = (h, x, lim) => { const k = c(h), a = lum(k), b = lum(ref(x)) * lim; return a > b ? k.map((t) => t * b / a) : k; };
  const q = (x) => (x / 100) ** 1.3 * tot, e = (x) => x / 100;      // prima jumătate a sliderului e fină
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
    { masca: 'par', mod: 8, k: e(v.par.intens) * 0.95, a: e(v.par.deschide), b: e(v.par.luciu), col: brut(v.par.cul), ref: ref(P.par?.cul) },
  ];
}
function finale() {
  const z = V.poza, f = V.fundal, h = hexRgb(f.cul);
  return { lum: z.lum / 100, con: z.con / 200, umb: z.umb / 100, cald: z.cald / 100, sat: z.sat / 100, tipF: { original: 0, estompat: 1, culoare: 2 }[f.mod], f1: h.map((x) => Math.min(1, x * 1.05)), f2: h.map((x) => x * 0.88) };
}

// Pregătește decuparea sau părul doar când e nevoie de ele
async function nevoie() {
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
  const asta = P, vreaF = V.fundal.mod !== 'original', vreaP = V.par.intens > 0 || unealta === 'par';
  if (!asta || (!(vreaF || vreaP)) || (asta.pers && (!vreaP || asta.par || !asta.fete.length))) return;
  if (asta.lucru) return asta.lucru;
  asta.lucru = (async () => {
    anunta(vreaP ? 'Caut zona de păr…' : 'Decupez persoana…', 0);
    try {
      if (!asta.pers) asta.pers = await decupeaza(asta.mic, asta.w, asta.h, asta.fete);
      if (asta.fete.length) {
        const tot = estimeazaPar(asta.mic, asta.w, asta.h, asta.brut ??= asta.pers, asta.fete);
        if (tot.gasit) asta.pers = unesteParul(asta.brut, tot);
        asta.par = asta.activ.every(Boolean) ? tot : estimeazaPar(asta.mic, asta.w, asta.h, asta.brut, asta.fete.filter((_, i) => asta.activ[i]));
      }
      if (P !== asta) return;
      if (vreaP && asta.par && !asta.par.gasit) anunta('Nu am găsit sigur părul. Desenează-l cu pensula.', 5000); else anunta(null);
      if (!P.ref) toateMastile();
      murdar.add('fundal'); murdar.add('par'); arata();
    } catch (e) { console.error(e); if (P === asta) anunta('Decuparea nu a pornit. Reîncarcă pagina și încearcă din nou.', 6000); }
    finally { asta.lucru = null; }
  })();
  return asta.lucru;
}

/* ---------- istoric ---------- */
function memoreaza() {
  const s = { v: JSON.stringify(V), u: urme }; if (poz >= 0 && istoric[poz].v === s.v && istoric[poz].u === s.u) return;
  istoric = istoric.slice(0, poz + 1); istoric.push(s); if (istoric.length > 60) istoric.shift(); poz = istoric.length - 1; butoaneIstoric();
}
function mergiLa(n) { if (n < 0 || n >= istoric.length) return; poz = n; V = JSON.parse(istoric[n].v); urme = istoric[n].u; panzePensula.clear(); TOATE.forEach((t) => t !== 'piele' && murdar.add(t)); nevoie(); arata(); panou(); paleta(); butoaneIstoric(); }
function butoaneIstoric() { $('bInapoi').disabled = poz <= 0; $('bInainte').disabled = poz >= istoric.length - 1; }
$('bInapoi').onclick = () => mergiLa(poz - 1); $('bInainte').onclick = () => mergiLa(poz + 1);

/* ---------- paletă și panou ---------- */
const SEMN = { repara: '<path d="M5 19L15 9M13 5l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.400 1.400.7-1.400.7L19 15.200l-.7-1.400-1.400-.7 1.400-.7z"/>', lookuri: '<path d="M12 4l2 5.500 5.500 2-5.500 2-2 5.500-2-5.500-5.500-2 5.500-2z"/>', fundal: '<path d="M4 18l5-6 4 4 3-3 4 5M4 5h16v14H4z"/>', poza: '<path d="M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4"/>' };
const folosit = (id) => { if (id === 'lookuri') return false; const v = V[id], p = valoriPornire()[id]; if (id === 'fundal') return v.mod !== 'original'; if (id === 'poza' || id === 'repara') return JSON.stringify(v) !== JSON.stringify(p); return ['intens', 'nuanta', 'cearcan', 'pliu', 'creion', 'luciu'].some((k) => v[k] > 0); };
function paleta() {
  const n = $('paleta');
  if (!n.children.length) for (const u of [{ id: 'lookuri', nume: 'Look-uri' }, ...UNELTE]) {
    const i = el('i'); if (SEMN[u.id]) i.innerHTML = `<svg viewBox="0 0 24 24">${SEMN[u.id]}</svg>`;
    n.append(el('button', { cls: 'god', 'data-id': u.id, onclick: () => { unealta = u.id; oprestePensula(); paleta(); panou(); nevoie(); $('panou').scrollTop = 0; } }, i, u.nume));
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

function slider(u, c) {
  const v = V[u.id], id = `s-${u.id}-${c.cheie}`, o = el('output', { for: id }), i = el('input', { type: 'range', id, min: c.min, max: c.max, step: 1 });
  const pune = () => { const x = +i.value, a = (x - c.min) / (c.max - c.min) * 100, z = (0 - c.min) / (c.max - c.min) * 100, st = Math.min(a, z), l = Math.abs(a - z); i.style.setProperty('--l', l + '%'); i.style.setProperty('--a', l >= 100 ? '0' : st / (100 - l) * 100 + '%'); o.value = x; };
  i.value = v[c.cheie]; pune();
  i.oninput = () => { v[c.cheie] = +i.value; pune(); if (c.tip === 'm') murdar.add(u.id); if (c.tip === 'f') murdar.add('raza'); if (c.tip === 'b') { murdar.add('baza'); if (c.cheie === 'curat') nevoie(); } if (u.id === 'par') nevoie(); arata(); };
  i.onchange = () => { if (c.tip === 'b') { dupaBaza(); arata(); } memoreaza(); paleta(); };
  return el('div', { cls: 'rand' }, el('label', { for: id }, c.nume), i, o);
}

const aleMele = () => { try { return JSON.parse(localStorage.getItem('lookuri') || '[]'); } catch { return []; } };
const pastreazaLook = (l) => { try { localStorage.setItem('lookuri', JSON.stringify(l)); return true; } catch { return false; } };
function aplicaLook(v) { const b = valoriPornire(); for (const k in b) if (k !== 'poza' && k !== 'fundal' && k !== 'general' && k !== 'repara') V[k] = { ...b[k], ...(v[k] || {}) }; TOATE.forEach((t) => t !== 'piele' && murdar.add(t)); memoreaza(); nevoie(); arata(); paleta(); panou(); }

function panou() {
  const n = $('panou'); if (!P) return;
  const lung = n.scrollTop; n.replaceChildren();
  if (unealta === 'lookuri') {
    const r = el('div', { cls: 'chipuri' });
    for (const l of LOOKURI) r.append(el('button', { cls: 'chip', onclick: () => aplicaLook(l.v) }, el('i', { c: l.cul }), l.nume));
    const mele = aleMele();
    n.append(el('div', { cls: 'cap' }, el('h2', {}, 'Look-uri'), el('button', { onclick: () => { urme = []; panzePensula.clear(); aplicaLook({}); } }, 'Scoate machiajul')), r,
      el('p', { cls: 'nota' }, 'Un look pune sliderele într-o poziție de pornire. De acolo reglezi tu fiecare produs.'),
      slider({ id: 'general' }, { cheie: 'tot', nume: 'Tot machiajul', min: 0, max: 100, tip: '' }));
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
  n.append(el('div', { cls: 'cap' }, el('h2', {}, u.nume), el('button', { onclick: () => { V[u.id] = valoriPornire()[u.id]; if (urme.some((x) => x.id === u.id)) { urme = urme.filter((x) => x.id !== u.id); panzePensula.delete(u.id); } murdar.add(u.id); if (u.id === 'repara') dupaBaza(); memoreaza(); arata(); paleta(); panou(); } }, 'Resetează')));
  if (u.id === 'repara') n.append(el('button', { cls: 'plin lat', onclick: reparaAutomat }, 'Repară automat'));
  if (u.moduri) { const r = el('div', { cls: 'chipuri' }); for (const [k, t] of u.moduri) r.append(el('button', { cls: 'chip', 'aria-pressed': v.mod === k, onclick: () => { v.mod = k; murdar.add('raza'); memoreaza(); nevoie(); arata(); paleta(); panou(); } }, t)); n.append(r); }
  if (u.culori && (!u.moduri || v.mod === 'culoare')) n.append(el('p', { cls: 'et-cul' }, u.titluCul), mostre(u, 'cul', u.culori));
  if (u.culori2) n.append(el('p', { cls: 'et-cul' }, u.titluCul2), mostre(u, 'cul2', u.culori2));
  for (const c of u.ctrl) if (!(u.id === 'fundal' && v.mod !== 'estompat')) n.append(slider(u, c));
  if (u.id === 'poza') n.append(el('div', { cls: 'pens' }, el('button', { cls: 'chip', onclick: roteste }, 'Rotește 90°')));
  if (u.pensula && !(u.id === 'fundal' && v.mod === 'original')) {
    const b = (m, t) => el('button', { cls: 'chip', 'aria-pressed': pens === m, onclick: () => { if (pens === m) oprestePensula(); else { pens = m; if (u.id !== 'fundal' && !v.intens && !v.nuanta) { v.intens = 50; memoreaza(); paleta(); nevoie(); arata(); } } panou(); } }, t);
    const r = el('div', { cls: 'pens' }, b('pensula', 'Pensulă'), b('radiera', 'Radieră'));
    if (urme.some((x) => x.id === u.id)) r.append(el('button', { cls: 'chip', onclick: () => { urme = urme.filter((x) => x.id !== u.id); panzePensula.delete(u.id); murdar.add(u.id); memoreaza(); arata(); panou(); } }, 'Șterge corecturile'));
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
function oprestePensula() { pens = null; $('cerc').hidden = true; }

function feteUI() {
  const n = $('fete'); n.replaceChildren(); n.hidden = !P || P.fete.length < 2; if (n.hidden) return;
  P.fete.forEach((_, i) => n.append(el('button', { 'aria-pressed': P.activ[i], onclick: () => { P.activ[i] = !P.activ[i]; if (!P.activ.some(Boolean)) P.activ[i] = true; P.par = null; feteUI(); toateMastile(); nevoie(); arata(); } }, 'Fața ' + (i + 1))));
}

let ceas = 0;
function anunta(t, ms = 3500) { const n = $('anunt'); clearTimeout(ceas); n.hidden = !t; if (t) { n.textContent = t; if (ms) ceas = setTimeout(() => { n.hidden = true; }, ms); } }

async function roteste() { const c = document.createElement('canvas'); c.width = P.H; c.height = P.W; const x = c.getContext('2d'); x.translate(P.H, 0); x.rotate(Math.PI / 2); x.drawImage(P.src, 0, 0); await deschide(c, true); }

/* ---------- vedere: mărire, mutare, pensulă ---------- */
const scena = $('scena'), foaie = $('foaie'), maner = $('maner');
function aseaza() {
  const r = scena.getBoundingClientRect(), w = P.w * vedere.baza * vedere.k, h = P.h * vedere.baza * vedere.k;
  vedere.x = w <= r.width ? (r.width - w) / 2 : Math.min(0, Math.max(r.width - w, vedere.x));
  vedere.y = h <= r.height ? (r.height - h) / 2 : Math.min(0, Math.max(r.height - h, vedere.y));
  foaie.style.width = P.w * vedere.baza + 'px'; foaie.style.height = P.h * vedere.baza + 'px';
  foaie.style.transform = `translate(${vedere.x}px,${vedere.y}px) scale(${vedere.k})`;
  maner.hidden = !compara; if (compara) { maner.style.left = Math.min(r.width, Math.max(0, vedere.x + taie * w)) + 'px'; maner.setAttribute('aria-valuenow', Math.round(taie * 100)); }
}
function incadreaza() { const r = scena.getBoundingClientRect(); if (!P || !r.width) return; vedere.baza = Math.min(r.width / P.w, r.height / P.h); vedere.k = 1; aseaza(); }
new ResizeObserver(() => { if (!P) return; const r = scena.getBoundingClientRect(); if (!r.width) return; vedere.baza = Math.min(r.width / P.w, r.height / P.h); aseaza(); }).observe(scena);

const deget = new Map(); let gest = null, urmaA = null, ultAtins = 0;
const local = (e) => { const r = scena.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
const inPoza = (q) => ({ x: (q.x - vedere.x) / (P.w * vedere.baza * vedere.k), y: (q.y - vedere.y) / (P.h * vedere.baza * vedere.k) });
function maresteLa(q, k) { const n = Math.min(8, Math.max(1, k)), f = n / vedere.k; vedere.x = q.x - (q.x - vedere.x) * f; vedere.y = q.y - (q.y - vedere.y) * f; vedere.k = n; aseaza(); }

function picteaza(q) {
  const n = inPoza(q), u = urmaA, L = u.p.length, pas = u.r * 0.22, de = L;
  if (!L) u.p.push(n.x, n.y);
  else { const x0 = u.p[L - 2], y0 = u.p[L - 1], a = P.h / P.w, d = Math.hypot(n.x - x0, (n.y - y0) * a), m = Math.floor(d / pas); for (let i = 1; i <= m; i++) u.p.push(x0 + (n.x - x0) * i * pas / d, y0 + (n.y - y0) * i * pas / d); }
  if (u.p.length === de) return;
  const c = panzePensula.get(u.id); if (c) urma(c.getContext('2d'), c.width, c.height, u, de);
  murdar.add(u.id); arata();
}
function anuleazaUrma() { if (!urmaA) return; urme = urme.filter((x) => x !== urmaA); panzePensula.delete(urmaA.id); murdar.add(urmaA.id); urmaA = null; arata(); }

scena.addEventListener('pointerdown', (e) => {
  if (!P || e.target.closest('.fete,.maner') || (e.pointerType === 'mouse' && e.button)) return;
  scena.setPointerCapture(e.pointerId); const q = local(e); deget.set(e.pointerId, q);
  if (deget.size === 2) { anuleazaUrma(); const [a, b] = [...deget.values()]; gest = { d: Math.hypot(a.x - b.x, a.y - b.y), k: vedere.k, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; return; }
  if (deget.size > 2) return;
  if (pens) {
    urmaA = { id: UNEALTA[unealta].pensula, mod: pens, r: marime / 2 / (P.w * vedere.baza * vedere.k), p: [] };
    pensulaT(motor, urmaA.id, motor.mW, motor.mH, panzePensula); urme = [...urme, urmaA]; if (!panzePensula.has(urmaA.id)) pensulaT(motor, urmaA.id, motor.mW, motor.mH, panzePensula);
    picteaza(q); return;
  }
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
const gataDeget = (e) => { deget.delete(e.pointerId); if (deget.size < 2) gest = null; if (urmaA && !deget.size) { urmaA = null; memoreaza(); panou(); } if (e.pointerType === 'touch') $('cerc').hidden = true; };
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
  await P.repar; await P.lucru;
  const c = document.createElement('canvas'), m = new Motor(c, { fin: false });
  try {
    const mx = Math.min(limita, m.gl.getParameter(m.gl.MAX_TEXTURE_SIZE)), k = Math.min(1, mx / Math.max(P.W, P.H)), w = Math.round(P.W * k), h = Math.round(P.H * k);
    m.poza(P.src, w, h); faMasti(m, new Set(P.ref ? TOATE : ['baza']), null); m.deseneaza(straturi(), finale(), -1);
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
  $('dTrimite').hidden = !navigator.canShare?.({ files: [f] }); $('dTrimite').onclick = () => navigator.share({ files: [f] }).catch(() => {});
  $('dSalvare').showModal();
};
$('dInchide').onclick = () => $('dSalvare').close();
$('dLook').addEventListener('close', () => {
  if ($('dLook').returnValue !== 'da') return; const v = JSON.parse(JSON.stringify(V)); delete v.poza; delete v.fundal; delete v.general; delete v.repara;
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
$('bNoua').onclick = () => { if (poz > 0 && !confirm('Alegi altă poză? Machiajul nesalvat se pierde.')) return; oprestePensula(); compara = false; $('bCompara').setAttribute('aria-pressed', false); P = null; anunta(null); $('editor').hidden = true; $('start').hidden = false; };
window.addEventListener('beforeunload', (e) => { if (P && poz > 0) e.preventDefault(); });
$('ecran').addEventListener('webglcontextlost', (e) => { e.preventDefault(); anunta('Telefonul a eliberat memoria grafică. Reîncarcă pagina.', 0); });

const G = ['#c98476', '#c2182f', '#e3c1a5', '#a86f55', '#4a4348', '#e98f8c', '#ffe6c4', '#6f7d5a', '#c79a4b', '#5c7f95', '#7a1530', '#d9a67f'];
G.forEach((c, i) => $('godeuri').append(el('i', { c, cls: i === 1 || i === 6 || i === 8 ? 'lat' : '' })));
paleta();
pregatesteFata().catch((e) => { console.error(e); $('stare').textContent = e.message === 'fara-webgl' ? 'Browserul ăsta nu are accelerare grafică. Deschide pagina în Chrome, pe telefon.' : 'Detectarea feței nu s-a încărcat. Verifică internetul și reîncarcă pagina.'; });
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
