// Zona de păr. O găsește o rețea antrenată anume (retea.js); dacă aceea nu se încarcă,
// rămâne estimarea după culoare de mai jos. Utilizatorul o corectează cu pensula.
import { OVAL } from './masti.js?v=12';
import { incarcaModel, ruleaza } from './retea.js?v=12';
import { inPunct } from './corp.js?v=12';
import { PAR as CPAR, FATA as CFATA } from './parti.js?v=12';

const N = 512, pauza = () => new Promise((r) => setTimeout(r, 0)), stiute = new WeakMap(), lin01 = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));

// Rețeaua vede capul drept, în mijloc, la două mărimi; de aproape prinde firele, de departe forma
async function vedeParul(sursa, W, H, f, marimi) {
  if (stiute.get(f)?.length >= marimi.length) return stiute.get(f);
  const M = await incarcaModel(), P = (i) => ({ x: f[i].x * W, y: f[i].y * H }), a = P(10), b = P(152), h = Math.hypot(b.x - a.x, b.y - a.y), u = Math.atan2(a.x - b.x, b.y - a.y), cs = Math.cos(u), sn = Math.sin(u);
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), rez = [];
  for (const m of marimi) {
    const lat = h * m, k = N / lat, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#808080'; x.fillRect(0, 0, N, N); x.imageSmoothingQuality = 'high';
    x.setTransform(k * cs, -k * sn, k * sn, k * cs, N / 2 - k * (cs * cx + sn * cy), N / 2 - k * (-sn * cx + cs * cy)); x.drawImage(sursa, 0, 0, W, H);
    const d = x.getImageData(0, 0, N, N).data, i4 = new Float32Array(N * N * 4); for (let i = 0; i < i4.length; i += 4) { i4[i] = d[i] / 255; i4[i + 1] = d[i + 1] / 255; i4[i + 2] = d[i + 2] / 255; }
    const o = await ruleaza(M, i4, pauza), p = new Float32Array(N * N); for (let i = 0; i < p.length; i++) p[i] = 1 / (1 + Math.exp(o[i * 2] - o[i * 2 + 1]));
    rez.push({ p, k, cs, sn, cx, cy, lat });
  }
  stiute.set(f, rez); return rez;
}
// valoarea într-un punct al pozei; -1 dacă punctul nu a fost văzut
function din(q, X, Y) {
  const dx = X - q.cx, dy = Y - q.cy, x = (q.cs * dx + q.sn * dy) * q.k + N / 2 - 0.5, y = (-q.sn * dx + q.cs * dy) * q.k + N / 2 - 0.5; if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return -1;
  const i = x | 0, j = y | 0, a = x - i, b = y - j, p = q.p, o = j * N + i; return (p[o] * (1 - a) + p[o + 1] * a) * (1 - b) + (p[o + N] * (1 - a) + p[o + N + 1] * a) * b;
}

// altele: celelalte fețe din poză, ca părul lor să rămână al lor
// corp: ce a văzut rețeaua mare; ea deosebește părul negru de o bluză neagră, cea mică prinde firele
export async function gasestePar(sursa, W, H, pers, f, altele = [], corp = null) {
  if (corp && !corp.length) corp = null; const o6 = new Float32Array(6);
  let R; try { R = await vedeParul(sursa, W, H, f, corp ? [2.7] : [2.7, 3.7]); } catch (e) { console.warn(e); return estimeazaPar(sursa, W, H, pers, [f]); }
  const k = Math.min(1, 768 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), m = new Float32Array(w * h), sem = [];
  const P = (px, py) => pers.data[Math.min(pers.height - 1, (py / h * pers.height) | 0) * pers.width + Math.min(pers.width - 1, (px / w * pers.width) | 0)] / 255;
  const a = f[10], b = f[152], A = { x: a.x * W, y: a.y * H }, B = { x: b.x * W, y: b.y * H }, L = Math.hypot(B.x - A.x, B.y - A.y), jos = { x: (B.x - A.x) / L, y: (B.y - A.y) / L };
  // sub sprâncene, în oval, e sigur față; deasupra, bretonul poate acoperi fruntea
  const oc = document.createElement('canvas'); oc.width = w; oc.height = h; const o = oc.getContext('2d', { willReadFrequently: true }); o.fillStyle = '#fff'; o.beginPath(); OVAL.forEach((i, n) => o[n ? 'lineTo' : 'moveTo'](f[i].x * w, f[i].y * h)); o.fill(); const ov = o.getImageData(0, 0, w, h).data;
  const spr = (f[105].x * W * jos.x + f[105].y * H * jos.y + f[334].x * W * jos.x + f[334].y * H * jos.y) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = (x + 0.5) / k, Y = (y + 0.5) / k, v1 = din(R[0], X, Y), v2 = corp ? (inPunct(corp, X, Y, o6) ? o6[CPAR] : -1) : din(R[1], X, Y); if (v2 < 0) continue;
    const t = X * jos.x + Y * jos.y, i = y * w + x; if (ov[i * 4 + 3] > 127 && t > spr - L * 0.02 && !(corp && v2 > 0.6)) continue;
    const s = (t - A.x * jos.x - A.y * jos.y) / L, g = s < 1 ? 0.75 : 0.5; let v = v1 < 0 ? v2 : corp ? v2 * 0.62 + v1 * 0.38 : v1 * g + v2 * (1 - g); if (corp && v2 < 0.12) v *= 0.4; if (v < 0.2) continue;
    if (!corp) { const p = P(x, y); v *= 0.35 + 0.65 * lin01(0.02, 0.3, p); }                                          // fundal întunecat luat drept păr
    m[i] = v; const l = Math.abs((X - (A.x + B.x) / 2) * -jos.y + (Y - (A.y + B.y) / 2) * jos.x) / L; if (v > 0.6 && s < 0.45 && s > -0.5 && l < 0.75) sem.push(i);
  }
  const mic = document.createElement('canvas'); mic.width = w; mic.height = h; const mx = mic.getContext('2d', { willReadFrequently: true }); mx.drawImage(sursa, 0, 0, w, h); const d = mx.getImageData(0, 0, w, h).data;
  // sub bărbie, părul trebuie să semene cu cel de pe cap: altfel e umăr sau guler
  const sig = sem.filter((i) => m[i] > 0.8), lu = (i) => (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255;
  if (!corp && sig.length > 40) {
    const ls = sig.map(lu).sort((a1, b1) => a1 - b1), l0 = ls[ls.length * 0.05 | 0], l1 = ls[ls.length * 0.95 | 0], cr = [0, 2].map((c) => sig.reduce((q, i) => q + d[i * 4 + c] / 255 - lu(i), 0) / sig.length);
    for (let i = 0; i < m.length; i++) if (m[i]) { const X = (i % w + 0.5) / k, Y = ((i / w | 0) + 0.5) / k, q = (X * jos.x + Y * jos.y - A.x * jos.x - A.y * jos.y) / L; if (q < 0.95) continue; const l = lu(i), e = Math.max(0, l0 - l, l - l1 - 0.03) + Math.hypot(d[i * 4] / 255 - l - cr[0], d[i * 4 + 2] / 255 - l - cr[1]) * 0.6; m[i] *= 1 - lin01(0.05, 0.13, e) * lin01(0.95, 1.1, q); }
  }
  // Capete lipite: fiecare creștet își întinde zona cât timp culoarea nu sare; unde se
  // întâlnesc, rămâne la cel de la care drumul e mai scurt. Ce nu e legat de creștet cade.
  const cost = new Float32Array(w * h).fill(1e9), al = new Int8Array(w * h).fill(-1), galeti = [], pune = (i, c, e) => { if (c < cost[i] - 1e-4) { cost[i] = c; al[i] = e; (galeti[c | 0] ??= []).push(i); } };
  const medii = [], pornire = (g, e) => {
    const cul = [0, 0, 0]; let nr = 0;
    const p1 = g[10], p2 = g[152], l = Math.hypot((p2.x - p1.x) * W, (p2.y - p1.y) * H), jx = (p2.x - p1.x) * W / l, jy = (p2.y - p1.y) * H / l, cx = (p1.x + p2.x) / 2 * W, cy = (p1.y + p2.y) / 2 * H, n = OVAL.length;
    for (let q = 0; q < n; q++) for (let z = 0; z < 4; z++) for (let a1 = 1.03; a1 < 1.34; a1 += 0.02) {
      const u = g[OVAL[q]], v = g[OVAL[(q + 1) % n]], X = cx + ((u.x + (v.x - u.x) * z / 4) * W - cx) * a1, Y = cy + ((u.y + (v.y - u.y) * z / 4) * H - cy) * a1; if ((X - cx) * jx + (Y - cy) * jy > -l * 0.28) continue;
      const x = X * k | 0, y = Y * k | 0; if (x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] > 0.55) { const i = y * w + x; pune(i, (a1 - 1) * l * k * 0.5, e); for (let c = 0; c < 3; c++) cul[c] += d[i * 4 + c]; nr++; }
    }
    medii[e] = cul.map((v) => v / (nr || 1));
  };
  pornire(f, 0); altele.filter((g) => g !== f).forEach((g, i) => pornire(g, i + 1));
  for (let c = 0; c < galeti.length; c++) { const l = galeti[c]; if (!l) continue; for (let q = 0; q < l.length; q++) { const i = l[q]; if ((cost[i] | 0) !== c) continue; const x = i % w; for (const j of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < m.length && m[j] > 0.4) pune(j, cost[i] + 1 + Math.min(60, (Math.abs(d[i * 4] - d[j * 4]) + Math.abs(d[i * 4 + 1] - d[j * 4 + 1]) + Math.abs(d[i * 4 + 2] - d[j * 4 + 2])) * 0.12) + (Math.abs(d[j * 4] - medii[al[i]][0]) + Math.abs(d[j * 4 + 1] - medii[al[i]][1]) + Math.abs(d[j * 4 + 2] - medii[al[i]][2])) * 0.025, al[i]); } }
  const viz = al.map((v) => v === 0 ? 1 : 0);
  const r = new Uint8Array(w * h), sum = [0, 0, 0]; let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = m[i]; if (!v) continue;
    if (al[i] > 0) continue;
    if (!viz[i]) { let l = false; for (let q = -2; q <= 2 && !l; q++) for (let z = -2; z <= 2; z++) { const e = i + q * w + z; if (e >= 0 && e < viz.length && viz[e]) { l = true; break; } } if (!l) continue; }
    v = lin01(0.3, 0.72, v); r[i] = v * 255; if (v > 0.8) { sum[0] += d[i * 4]; sum[1] += d[i * 4 + 1]; sum[2] += d[i * 4 + 2]; n++; }
  }
  return { data: r, width: w, height: h, cul: n ? sum.map((v) => v / n / 255) : [0.3, 0.24, 0.2], gasit: n > (L * k) ** 2 * 0.02 };
}

const B = 16;
const cheie = (d, i) => (d[i] * B >> 8) * B * B + (d[i + 1] * B >> 8) * B + (d[i + 2] * B >> 8);

function neteda(h) {
  const o = new Float32Array(h.length); let s = 0;
  for (let r = 0; r < B; r++) for (let g = 0; g < B; g++) for (let b = 0; b < B; b++) {
    let v = 0, w = 0;
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const R = r + x, G = g + y, Z = b + z; if (R < 0 || G < 0 || Z < 0 || R >= B || G >= B || Z >= B) continue;
      const k = 1 / (1 + 2 * (Math.abs(x) + Math.abs(y) + Math.abs(z))); v += h[(R * B + G) * B + Z] * k; w += k;
    }
    o[(r * B + g) * B + b] = v / w; s += v / w;
  }
  for (let i = 0; i < o.length; i++) o[i] /= s || 1;
  return o;
}

export function estimeazaPar(sursa, W, H, pers, fete) {
  const k = Math.min(1, 384 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(sursa, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, rez = new Float32Array(w * h);
  const P = (px, py) => pers.data[Math.min(pers.height - 1, (py / h * pers.height) | 0) * pers.width + Math.min(pers.width - 1, (px / w * pers.width) | 0)] / 255;

  for (const f of fete) {
    const pt = OVAL.map((i) => ({ x: f[i].x * w, y: f[i].y * h }));
    const st = f[234], dr = f[454], sus = f[10], barbie = f[152], lf = Math.hypot((dr.x - st.x) * w, (dr.y - st.y) * h);
    const cx = (st.x + dr.x) / 2 * w, cy = (sus.y + barbie.y) / 2 * h, yOchi = (f[33].y + f[263].y) / 2 * h, ySus = sus.y * h, yBarb = barbie.y * h;
    const inalt = yBarb - ySus;
    // în afara ovalului feței, mărit puțin
    const oc = document.createElement('canvas'); oc.width = w; oc.height = h; const o = oc.getContext('2d', { willReadFrequently: true });
    const masca = (m) => { o.fillStyle = '#000'; o.fillRect(0, 0, w, h); o.fillStyle = '#fff'; o.beginPath(); pt.forEach((q, i) => o[i ? 'lineTo' : 'moveTo'](cx + (q.x - cx) * m, cy + (q.y - cy) * m)); o.fill(); const a = o.getImageData(0, 0, w, h).data, r = new Uint8Array(w * h); for (let i = 0; i < r.length; i++) r[i] = a[i * 4] > 127; return r; };
    const fata = masca(0.98), gros = masca(1.07);
    const hp = new Float32Array(B * B * B), ht = hp.slice(), hr = hp.slice();
    let nSem = 0; const sem = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const i = y * w + X, q = cheie(d, i * 4), pers1 = P(X, y);
      if (pers1 < 0.35) { if (pers1 < 0.06) hr[q]++; continue; }
      if (fata[i]) { ht[q] += 1; continue; }
      const dx = Math.abs(X - cx) / lf;
      if (!gros[i] && pers1 > 0.7 && y < yOchi - inalt * 0.05 && y > ySus - inalt * 0.42 && dx < 0.72) { hp[q]++; sem[i] = 1; nSem++; }
      else if (y > yBarb + inalt * 0.3 && dx < 0.2) hr[q]++;
    }
    if (nSem < 30) continue;
    const a = neteda(hp), b = neteda(ht), r = neteda(hr), prob = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
      const i = y * w + X, p = P(X, y); if (fata[i]) continue;
      const dx = Math.abs(X - cx) / lf; if (dx > (p < 0.02 ? 0.95 : 1.5) || y < ySus - inalt * 0.9 || y > yBarb + inalt * 1.6) continue;
      const q = cheie(d, i * 4); const s = a[q] / (a[q] + b[q] * 0.8 + r[q] * 0.8 + 2e-6);
      prob[i] = s * (0.62 + 0.38 * Math.min(1, p * 1.5)) * (y > yBarb ? 0.85 : 1);
    }
    // păstrează doar ce e legat de zona din jurul frunții
    const viz = new Uint8Array(w * h), st2 = [];
    for (let i = 0; i < sem.length; i++) if (sem[i] && prob[i] > 0.5) { viz[i] = 1; st2.push(i); }
    while (st2.length) { const i = st2.pop(), X = i % w; for (const j of [i - w, i + w, X ? i - 1 : -1, X < w - 1 ? i + 1 : -1]) if (j >= 0 && j < viz.length && !viz[j] && prob[j] > 0.42) { viz[j] = 1; st2.push(j); } }
    for (let i = 0; i < viz.length; i++) if (viz[i]) rez[i] = Math.max(rez[i], Math.min(1, (prob[i] - 0.3) * 2.2));
  }
  // închide golurile mici
  const o = new Uint8Array(w * h); const suma = [0, 0, 0]; let n = 0;
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    let s = 0, m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = X + i, b = y + j; if (a < 0 || b < 0 || a >= w || b >= h) continue; s += rez[b * w + a]; m++; }
    const v = Math.min(1, s / m * 1.25); o[y * w + X] = v * 255;
    if (v > 0.6) { const q = (y * w + X) * 4; suma[0] += d[q]; suma[1] += d[q + 1]; suma[2] += d[q + 2]; n++; }
  }
  return { data: o, width: w, height: h, cul: n ? suma.map((v) => v / n / 255) : [0.3, 0.24, 0.2], gasit: n > w * h * 0.002 };
}

// Părul ține de persoană: completează decuparea acolo unde a rămas nesigură
export function unesteParul(pers, par) {
  const o = new Uint8Array(pers.data), sx = par.width / pers.width, sy = par.height / pers.height;
  for (let y = 0; y < pers.height; y++) for (let x = 0; x < pers.width; x++) { const i = y * pers.width + x; o[i] = Math.max(o[i], par.data[Math.min(par.height - 1, (y + 0.5) * sy | 0) * par.width + Math.min(par.width - 1, (x + 0.5) * sx | 0)]); }
  return { ...pers, data: o };
}
