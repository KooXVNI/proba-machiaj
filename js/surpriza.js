// „Surprinde-mă”: citește din poză ochii, tenul, părul și hainele, apoi alege nuanțe
// potrivite. Pune doar sliderele; totul se poate schimba după aceea.
import { conturOchi, OCHI } from './masti.js?v=12';
import { inPunct } from './corp.js?v=12';
import { HAINE } from './parti.js?v=12';

const lin = (x) => Math.max(0, x) ** 2.2, DEG = 180 / Math.PI;
const lum = (c) => c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114;
// Lab din valori liniare
function lab([r, g, b]) {
  const f = (t) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.9505), y = f(r * 0.2126 + g * 0.7152 + b * 0.0722), z = f((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.089);
  const L = 116 * y - 16, a = 500 * (x - y), B = 200 * (y - z); return { L, a, b: B, C: Math.hypot(a, B), h: (Math.atan2(B, a) * DEG + 360) % 360 };
}
const hexLab = (h) => lab([1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)));
// scoate tenta și tăria luminii, după albul ochilor (dacă se vede)
const curat = (c, alb) => { const l = c.map(lin); if (!alb) return l; const w = alb.map(lin), m = lum(w); return l.map((x, i) => x / m * 0.62 / (w[i] / m) ** 0.8); };

const inPoli = (p, x, y) => { let d = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i].y > y) !== (p[j].y > y) && x < (p[j].x - p[i].x) * (y - p[i].y) / (p[j].y - p[i].y) + p[i].x) d = !d; return d; };

function culoareOchi(src, f, alb, psf) {
  const ctx = src.getContext('2d', { willReadFrequently: true }), W = src.width, H = src.height, rez = [];
  for (const o of OCHI) {
    const px = (i) => ({ x: f[i].x * W, y: f[i].y * H }), c = px(o.iris[0]), R = o.iris.slice(1).reduce((s, i) => { const q = px(i); return s + Math.hypot(q.x - c.x, q.y - c.y); }, 0) / 4;
    if (R < 7 || psf > R * 0.4) continue;                                                                       // prea mic sau prea neclar ca să fie sigur
    const x0 = Math.max(0, Math.floor(c.x - R)), y0 = Math.max(0, Math.floor(c.y - R)), n = Math.ceil(R * 2); if (x0 + n >= W || y0 + n >= H) continue;
    // reflexii albăstrui în jurul ochiului: ochelari sau ecran, culoarea nu e de încredere
    const m0 = Math.ceil(R * 2.6), bx = Math.max(0, c.x - m0 | 0), by = Math.max(0, c.y - m0 | 0), e = ctx.getImageData(bx, by, m0 * 2, m0 * 2).data; let refl = 0, tot = 0;
    for (let i = 0; i < e.length; i += 16) { const x = bx + (i / 4) % (m0 * 2), y = by + (i / 4 / (m0 * 2) | 0); if (Math.hypot(x - c.x, y - c.y) < R * 1.15) continue; tot++; const q = lab(curat([e[i] / 255, e[i + 1] / 255, e[i + 2] / 255], alb)); if (q.b < -11 && q.L > 30) refl++; }
    if (refl > tot * 0.025) return null;
    const s0 = px(o.ext === 33 ? 159 : 386), j0 = px(o.ext === 33 ? 145 : 374); if (Math.hypot(s0.x - j0.x, s0.y - j0.y) < R * 1.05) continue;      // pleoape lăsate: nu se vede destul iris
    const pas = Math.max(1, R / 24 | 0), d = ctx.getImageData(x0, y0, n, n).data, cont = conturOchi(f, o).map((q) => ({ x: q.x * W, y: q.y * H })), v = [];
    for (let y = 0; y < n; y += pas) for (let x = 0; x < n; x += pas) {
      const X = x0 + x, Y = y0 + y, r = Math.hypot(X - c.x, Y - c.y) / R; if (r < 0.48 || r > 0.84 || !inPoli(cont, X, Y)) continue;
      const i = (y * n + x) * 4, q = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; v.push([lum(q), q]);
    }
    if (v.length < 24) continue; v.sort((a, b) => a[0] - b[0]);
    const m = v.slice(v.length * 0.3 | 0, v.length * 0.75 | 0), q = [0, 1, 2].map((k) => m.reduce((s, t) => s + t[1][k], 0) / m.length); rez.push(lab(curat(q, alb)));
  }
  if (!rez.length) return null;
  if (rez.length === 2 && Math.hypot(rez[0].a - rez[1].a, rez[0].b - rez[1].b, (rez[0].L - rez[1].L) * 0.5) > 17) return null;   // reflexii în ochelari sau un ochi umbrit
  const m = (k) => rez.reduce((s, q) => s + q[k], 0) / rez.length, L = m('L'), a = m('a'), b = m('b'), C = Math.hypot(a, b), h = (Math.atan2(b, a) * DEG + 360) % 360;
  if (b < -6 || (b < -3.5 && C > 7)) return 'albastri';
  if (L < 20) return 'inchisi';
  if (h > 95 && h < 200 && C > 4.5) return 'verzi';
  if (C < 6) return L > 34 ? 'gri' : 'inchisi';
  if (L > 38 && h > 72) return 'alun';
  return L < 30 ? 'inchisi' : 'caprui';
}

// Culoarea hainelor: grupează pixelii de sub bărbie și ia grupul cel mai mare. Contează
// mijlocul pieptului; marginile, fundalul și ceilalți oameni din poză nu au voie să decidă.
function culoareHaine(mic, w, h, f, pers, par, ten, alb, altele, corp) {
  const o6 = new Float32Array(6), s6 = corp ? corp.W / w : 1;
  const lang = altele.map((g) => { const p1 = g[10], p2 = g[152], l = Math.hypot((p2.x - p1.x) * w, (p2.y - p1.y) * h); return { x: (p1.x + p2.x) / 2 * w, y: (p1.y + p2.y) / 2 * h, l, jx: (p2.x - p1.x) * w / l, jy: (p2.y - p1.y) * h / l, w: Math.hypot((g[454].x - g[234].x) * w, (g[454].y - g[234].y) * h) }; });
  // corpul altcuiva: capul și tot ce e sub el. Cine are capul mai jos e în față sau în brațe și acoperă;
  // cine e mai sus e în spate și nu contează în mijlocul pieptului.
  const alAltuia = (x, y, u, q) => { const e = Math.abs(x - q.x) / q.w, t = (y - q.y) / q.l; if (t > 0.5 && e < 2 && e < u * 0.9) return true; if (t < -0.9 || e > (t < 0.6 ? 0.75 : 1.4)) return false; return q.y + q.l * 0.5 > b.y - H * 0.35 || u > 0.4; };
  const A = f[10], B = f[152], S = f[234], D = f[454], px = (q) => ({ x: q.x * w, y: q.y * h }), a = px(A), b = px(B), s = px(S), d = px(D);
  const H = Math.hypot(b.x - a.x, b.y - a.y), ax = (b.x - a.x) / H * 0.35, ay = 0.65 + (b.y - a.y) / H * 0.35, al = Math.hypot(ax, ay), jos = { x: ax / al, y: ay / al },   // trunchiul atârnă în jos chiar dacă e capul aplecat
    lf = Math.hypot(d.x - s.x, d.y - s.y), dr = { x: -jos.y, y: jos.x };
  const dt = mic.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, din = (m, x, y) => m ? m.data[Math.min(m.height - 1, y / h * m.height | 0) * m.width + Math.min(m.width - 1, x / w * m.width | 0)] / 255 : 0;
  const pt = curat(ten, alb), tl = lab(pt), v = [];
  for (let i = 0; i <= 44; i++) for (let j = -22; j <= 22; j++) {
    const t = 0.42 + i / 44 * 1.3, u = j / 22 * 0.7, x = Math.round(b.x + jos.x * t * H + dr.x * u * lf), y = Math.round(b.y + jos.y * t * H + dr.y * u * lf); if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const p0 = corp ? (inPunct(corp.V, (x + 0.5) * s6, (y + 0.5) * s6, o6) ? o6[HAINE] : 0) : din(pers, x, y); if (p0 < (corp ? 0.55 : 0.8) || lang.some((z) => alAltuia(x, y, Math.abs(u), z)) || (!corp && din(par, x, y) > 0.35 && !(t > 0.85 && Math.abs(u) < 0.6))) continue;
    const k = (y * w + x) * 4, lr = curat([dt[k] / 255, dt[k + 1] / 255, dt[k + 2] / 255], alb), q = lab(lr); q.lr = lr;
    if (!corp && Math.hypot(q.a - tl.a, q.b - tl.b) < 9 && Math.abs(q.L - tl.L) < 22) continue;                       // gât, umeri, brațe
    q.g = p0 * Math.exp(-((u / 0.4) ** 2)); v.push(q);
  }
  // față în umbră și haine la lumină: aduce expunerea la hainele înseși
  if (v.length) { const y = v.map((q) => lum(q.lr)).sort((m, n) => m - n)[v.length * 0.9 | 0]; if (y > 0.85) for (const q of v) Object.assign(q, lab(q.lr.map((z) => z * 0.85 / y))); }
  // culori care se găsesc din belșug în fundal, nu și în mijlocul pieptului: au scăpat prin decupare
  const caroi = (q) => `${Math.round(q.L / 12)},${Math.round(q.a / 9)},${Math.round(q.b / 9)}`, fund = new Map(), miez = new Map(); let nf = 0, nm = 0;
  if (!corp) for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) if (din(pers, x, y) < 0.05) { const k = (y * w + x) * 4, e = caroi(lab(curat([dt[k] / 255, dt[k + 1] / 255, dt[k + 2] / 255], alb))); fund.set(e, (fund.get(e) || 0) + 1); nf++; }
  for (const q of v) if (q.g > 0.6) { const e = caroi(q); miez.set(e, (miez.get(e) || 0) + 1); nm++; }
  if (nm < 40 && !corp) return null;
  for (let i = v.length - 1; i >= 0; i--) { const e = caroi(v[i]); if ((fund.get(e) || 0) / (nf || 1) > 0.03 && (miez.get(e) || 0) / nm < 0.04) v.splice(i, 1); }
  if (v.length < (corp ? 70 : 160)) return null;
  let c = [v[0], v[v.length >> 1], v[v.length - 1]].map((q) => ({ ...q })), g = [];
  for (let n = 0; n < 10; n++) { g = c.map(() => []); for (const q of v) { let k = 0, m = 1e9; c.forEach((z, i) => { const e = (q.a - z.a) ** 2 + (q.b - z.b) ** 2 + ((q.L - z.L) * 0.6) ** 2; if (e < m) { m = e; k = i; } }); g[k].push(q); } c = c.map((z, i) => g[i].length ? { L: g[i].reduce((s, q) => s + q.L, 0) / g[i].length, a: g[i].reduce((s, q) => s + q.a, 0) / g[i].length, b: g[i].reduce((s, q) => s + q.b, 0) / g[i].length } : z); }
  // ce seamănă cu pielea (braț, mână, decolteu în altă lumină) nu e haină
  const pielos = (q) => { const C = Math.hypot(q.a, q.b), h = (Math.atan2(q.b, q.a) * DEG + 360) % 360; return q.L > 28 && (C > 12 && C < 45 ? h > 18 && h < 88 : C >= 45 && C < 78 && h > 42 && h < 82); };
  const tot = v.reduce((z, q) => z + q.g, 0), ord = c.map((q, k) => [q, g[k].reduce((z, t) => z + t.g, 0) / tot]).filter(([q, p]) => p > 0.22 && (corp || !pielos(q))).sort((a, b) => b[1] - a[1]); if (!ord.length) return null;
  const q = ord[0][0], C = Math.hypot(q.a, q.b), hu = (Math.atan2(q.b, q.a) * DEG + 360) % 360;
  return { L: q.L, C, h: hu, neutru: C < pragNeutru(q.L, hu), nume: numeCuloare(q.L, C, hu) };
}
const pragNeutru = (L, h) => { const um = h > 225 && h < 295; return L < 32 ? 11 + (32 - L) * 0.6 + (um ? 4 : 0) : L > 68 ? (um ? 25 : 16) : 11; };                 // la umbră, albul și negrul bat în albastru
export function numeCuloare(L, C, h) {
  // aproape negru și aproape alb prind ușor nuanța luminii din jur
  if (C < pragNeutru(L, h)) return L < 30 ? 'negru' : L > 77 ? 'alb' : 'gri';
  if (h < 25 || h >= 345) return L > 56 || (L > 46 && C < 42) ? 'roz' : L < 30 ? 'vișiniu' : 'roșu';
  if (h < 48) return L > 72 ? 'piersică' : C > 42 ? 'roșu' : L < 42 ? 'maro' : 'cărămiziu';
  if (h < 72) return L < 48 ? 'maro' : C < 30 ? 'bej' : 'portocaliu';
  if (h < 108) return L < 50 ? (C < 30 ? 'maro' : 'măsliniu') : C < 40 ? 'bej' : 'galben';
  if (h < 168) return 'verde';
  if (h < 222) return 'turcoaz';
  if (h < 295) return L < 30 ? 'bleumarin' : 'albastru';
  return L > 66 ? 'lila' : 'mov';
}

export function analizeaza({ src, mic, w, h, f, inf, pers, par, altele = [], corp = null }) {
  const t = lab(curat(inf.ten, inf.alb)), ita = Math.atan2(t.L - 50, Math.max(1, t.b)) * DEG;
  const adanc = ita > 38 ? 0 : ita > 20 ? 1 : ita > -8 ? 2 : 3, ton = t.h > 63 ? 'cald' : t.h < 50 ? 'rece' : 'neutru';
  let p = null;
  if (par?.gasit) { const q = lab(curat(par.cul, inf.alb)); p = q.L < 17 ? 'negru' : q.L > 62 && q.C < 13 ? 'grizonat' : q.L > 48 ? 'blond' : q.C > 24 && q.h < 58 ? 'roșcat' : q.L < 34 ? 'șaten închis' : 'șaten'; }
  return { ochi: culoareOchi(src, f, inf.foaie || inf.alb, inf.psf * src.width / w), adanc, ton, par: p, haine: pers || corp ? culoareHaine(mic, w, h, f, pers, par, inf.ten, inf.foaie || inf.alb, altele, corp) : null, lumina: !!inf.alb };
}

// ton: c cald, r rece, n neutru; t = cât de puternic; ad = pentru ce adâncimi de ten
const RUJ = [
  ['#c48a80', 'nude rozaliu', 'n', 1, [0, 1]], ['#d08a70', 'piersică', 'c', 1, [0, 1]], ['#b9687a', 'roz prăfuit', 'r', 1, [0, 1, 2]], ['#a06a56', 'caramel', 'c', 1, [1, 2, 3]], ['#8a5348', 'nude cacao', 'n', 1, [2, 3]],
  ['#9c5f74', 'mov prăfuit', 'r', 2, [0, 1, 2]], ['#d0604e', 'coral', 'c', 2, [0, 1, 2]], ['#a8533a', 'teracotă', 'c', 2, [1, 2, 3]], ['#c04a72', 'roz aprins', 'r', 2, [0, 1, 2, 3]], ['#a2405a', 'zmeură', 'n', 2, [0, 1, 2, 3]],
  ['#bb2a22', 'roșu cald', 'c', 3, [0, 1, 2, 3]], ['#b3182c', 'roșu clasic', 'n', 3, [0, 1, 2, 3]], ['#a3143c', 'roșu rece', 'r', 3, [0, 1, 2, 3]], ['#7a1a30', 'vișină', 'n', 3, [0, 1, 2, 3]], ['#6b2340', 'prună', 'r', 3, [1, 2, 3]],
];
const TOTI = ['albastri', 'verzi', 'gri', 'alun', 'caprui', 'inchisi'];
const FARD = [
  ['#a87648', '#5b3a2a', 'bronz', 'c', ['albastri', 'caprui', 'inchisi', 'gri'], 22], ['#b0623a', '#6b3a26', 'arămiu', 'c', ['albastri', 'verzi', 'gri'], 20], ['#d79a78', '#9c6448', 'piersică', 'c', ['albastri'], 6],
  ['#7d4a66', '#43273a', 'prună', 'r', ['verzi', 'alun', 'caprui'], 8], ['#b98088', '#7a4a54', 'roz prăfuit', 'r', ['verzi', 'gri', 'inchisi'], 6], ['#7a3442', '#3f1d26', 'burgund', 'n', ['verzi', 'inchisi'], 4],
  ['#c29a4e', '#6a4b2a', 'auriu', 'c', ['caprui', 'inchisi', 'alun'], 35], ['#94806f', '#5a4a40', 'taupe', 'n', TOTI, 0], ['#7b7a4c', '#474f3b', 'măsliniu', 'c', ['alun', 'caprui'], 12],
  ['#3f4f74', '#262f45', 'bleumarin', 'r', ['caprui', 'inchisi'], 6], ['#2f6b57', '#1f3d35', 'smarald', 'n', ['inchisi', 'caprui'], 14], ['#77757a', '#3b3a40', 'gri fumuriu', 'r', ['albastri', 'gri'], 6], ['#d8bd9c', '#a07c5c', 'șampanie', 'n', TOTI, 18],
];
const BLUSH = [['#ec9c98', 'roz deschis', 'r', [0, 1]], ['#eb9a80', 'piersică', 'c', [0, 1]], ['#dd7f7a', 'trandafiriu', 'n', [0, 1, 2]], ['#d0675a', 'coral', 'c', [1, 2, 3]], ['#c0566c', 'fructe de pădure', 'r', [1, 2, 3]], ['#a84a40', 'cărămiziu', 'n', [2, 3]]];
const NUME_OCHI = { albastri: 'albaștri', verzi: 'verzi', gri: 'gri', alun: 'alun', caprui: 'căprui', inchisi: 'căprui închis' };
const NUME_TEN = ['deschis', 'mediu', 'mediu spre închis', 'închis'], SPR = { negru: '#2a2020', 'șaten închis': '#33251e', 'șaten': '#4a3529', blond: '#7a5f45', 'roșcat': '#74432e', grizonat: '#6d6660' };

const difH = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
function alege(lista, scor, nr) { return lista.map((x) => [x, scor(x) + Math.random() * 2.2]).sort((a, b) => b[1] - a[1])[nr || 0][0]; }

// inainte: ce a ieșit data trecută, ca a doua apăsare să aducă altceva
export function compune(an, inainte = {}) {
  const T = { cald: 'c', rece: 'r', neutru: 'n' }[an.ton], tonuri = (t) => t === T ? 1.6 : t === 'n' || T === 'n' ? 0.8 : -1.4, hn = an.haine;
  const accente = an.ochi ? ['ochi', 'buze', 'delicat'] : ['buze', 'delicat'], accent = alege(accente, (a) => (a === inainte.accent ? -3 : 0) + (a === 'delicat' ? -0.4 : 0));
  const ruj = alege(RUJ, ([hex, nume, t, tar, ad]) => {
    let s = tonuri(t) + (ad.includes(an.adanc) ? 1.5 : -4) - (nume === inainte.ruj ? 4 : 0);
    s += accent === 'buze' ? [-4, -0.3, 2.4][tar - 1] : accent === 'ochi' ? [2, 0.3, -4][tar - 1] : [2, 1, -4][tar - 1];
    if (hn && !hn.neutru) { const d = difH(hexLab(hex).h, hn.h); if (d < 14) s += 1.4; else if (d < 48) s -= 1.8; else if (tar === 3 && hn.C > 38) s -= 0.6; } else if (hn && tar === 3) s += 0.8;
    return s;
  });
  const fard = alege(FARD, ([hex, , nume, t, ochi]) => {
    let s = tonuri(t) * 0.7 + (an.ochi ? (ochi.includes(an.ochi) ? (ochi.length === 6 ? 0.3 : 1.8) : -4) : ochi.length === 6 ? 2 : -2) - (nume === inainte.fard ? 4 : 0);
    if (accent !== 'ochi') s += ['bleumarin', 'smarald', 'burgund'].includes(nume) ? -4 : ochi.length === 6 ? 0.9 : 0;
    if (nume === 'smarald' && !(hn && (hn.neutru || (hn.h > 100 && hn.h < 230)))) s -= 3;                    // verdele doar dacă se leagă cu hainele ei
    if (hn && !hn.neutru && hn.C > 25 && difH(hexLab(hex).h, hn.h) < 16 && ['bleumarin', 'smarald', 'prună'].includes(nume)) s -= 1.2;
    return s;
  });
  const bl = alege(BLUSH, ([, nume, t, ad]) => tonuri(t) + (ad.includes(an.adanc) ? 1.5 : -4) - (nume === inainte.blush ? 1.5 : 0));
  const r = (a, b) => Math.round(a + Math.random() * (b - a)), O = accent === 'ochi', B = accent === 'buze', des = an.adanc < 2 && ['albastri', 'verzi', 'gri'].includes(an.ochi) || ['blond', 'roșcat'].includes(an.par);
  const v = {
    ten: { intens: r(32, 44), cearcan: r(35, 48) },
    contur: { intens: O || B ? r(26, 36) : r(16, 24), cul: ['#b58d74', '#a57a60', '#946a52', '#7d5a48'][an.adanc] },
    iluminator: { intens: r(30, 46), cul: an.adanc === 3 ? '#e9c08a' : T === 'r' ? '#ffe9e0' : T === 'c' ? '#ffdfb4' : '#ffe6c4', sclipici: O ? r(0, 12) : 0 },
    blush: { intens: B ? r(24, 34) : r(32, 46), cul: bl[0] },
    fard: { intens: O ? r(68, 82) : B ? r(30, 42) : r(38, 50), pliu: O ? r(56, 70) : B ? r(18, 30) : r(24, 36), cul: fard[0], cul2: fard[1], sclipici: O ? fard[5] : Math.round(fard[5] / 3), inaltime: O ? r(48, 60) : r(36, 46), jos: O ? r(20, 38) : 0 },
    tus: { intens: O ? r(74, 86) : B ? r(70, 84) : r(40, 60), cul: O && fard[2] === 'prună' ? '#3a1f2f' : des ? '#3b261c' : '#14100f', grosime: O ? r(22, 32) : r(14, 24), coada: B ? r(24, 42) : r(8, 24), jos: O ? r(15, 35) : 0, fin: O ? r(30, 48) : 22 },
    gene: { intens: O ? r(82, 92) : r(70, 82), lungime: O ? r(36, 46) : r(26, 36), desime: O ? r(55, 65) : r(44, 54), jos: O ? r(20, 34) : r(0, 10), cul: des && !O ? '#2a1a15' : '#0b0a0a' },
    sprancene: { intens: r(34, 44), cul: SPR[an.par] || ['#5a4030', '#4a3529', '#33251e', '#2a2020'][an.adanc] },
    buze: { intens: ruj[3] === 3 ? r(72, 82) : ruj[3] === 2 ? r(60, 72) : r(48, 60), cul: ruj[0], creion: ruj[3] === 3 ? r(24, 36) : r(10, 22), cul2: inchide(ruj[0]), mat: ruj[3] === 3 ? r(15, 35) : r(0, 12), luciu: ruj[3] === 3 ? 0 : r(12, 30) },
  };
  const de = [];
  de.push(an.ochi ? `Ochi ${NUME_OCHI[an.ochi]}: fard ${fard[2]}${fard[4].length === 6 ? ', discret' : ''}.` : `Culoarea ochilor nu se vede destul de bine, așa că am pus un fard ${fard[2]}, care merge la orice ochi.`);
  de.push(`Ten ${NUME_TEN[an.adanc]}, ton ${an.ton}: blush ${bl[1]}.`);
  de.push(hn ? `Haine în ${hn.nume}: ruj ${ruj[1]}.` : `Hainele nu se văd bine, așa că rujul ${ruj[1]} e ales după ten.`);
  return { v, titlu: { ochi: 'Accent pe ochi', buze: 'Accent pe buze', delicat: 'Discret, de zi' }[accent], text: de, culori: [fard[0], fard[1], bl[0], ruj[0]], alese: { accent, ruj: ruj[1], fard: fard[2], blush: bl[1] } };
}
function inchide(h) { return '#' + [1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, '0')).join(''); }
