// Ce e în poză în jurul fiecărei fețe: piele, păr, haine, ochelari, fundal. Rețeaua din
// parti.js se uită o dată de aproape, pentru margini, și o dată mai larg, pentru umeri și haine.
import { incarcaParti, imparte, FUNDAL, PAR, PIELE, FATA, HAINE, ALTELE, N } from './parti.js?v=13';

const stiute = new WeakMap(), lin01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let rand = Promise.resolve();                                                                   // o singură rulare la un moment dat
export async function priveste(sursa, W, H, cx, cy, lat, u, og = false) {
  const M = await incarcaParti(), k = N / lat, cs = Math.cos(u), sn = Math.sin(u), d = new Uint8ClampedArray(N * N * 4).fill(128);
  // micșorare în doi pași, ca pozele mari să nu iasă cu zimți. Al doilea îl calculez eu: fiecare browser
  // netezește altfel, iar rețeaua ar vedea altceva pe iPhone decât pe Android
  const s2 = Math.min(1, 2 * k), m = document.createElement('canvas'), r = lat * 0.75, sx = (sursa.width || W) / W, x0 = Math.max(0, Math.floor(cx - r)), y0 = Math.max(0, Math.floor(cy - r)), x1 = Math.min(W, Math.ceil(cx + r)), y1 = Math.min(H, Math.ceil(cy + r)); if (x1 <= x0 || y1 <= y0) return null;
  m.width = Math.max(1, Math.round((x1 - x0) * s2)); m.height = Math.max(1, Math.round((y1 - y0) * s2)); const mx = m.getContext('2d', { willReadFrequently: true }); mx.imageSmoothingQuality = 'high'; mx.drawImage(sursa, x0 * sx, y0 * sx, (x1 - x0) * sx, (y1 - y0) * sx, 0, 0, m.width, m.height);
  const w = m.width, h = m.height, D = mx.getImageData(0, 0, w, h).data, fx = w / (x1 - x0), fy = h / (y1 - y0), t = og ? -1 : 1, pasi = k / s2 < 0.8 ? [-0.25, 0.25] : [0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let R = 0, G = 0, B = 0;
    for (const a of pasi) for (const b of pasi) {
      const e = t * (x + 0.5 + a - N / 2) / k, g = (y + 0.5 + b - N / 2) / k, X = (cx + cs * e - sn * g - x0) * fx - 0.5, Y = (cy + sn * e + cs * g - y0) * fy - 0.5;
      if (X < -0.5 || Y < -0.5 || X > w - 0.5 || Y > h - 0.5) { R += 128; G += 128; B += 128; continue; }
      const X0 = Math.min(w - 1, Math.max(0, X)), Y0 = Math.min(h - 1, Math.max(0, Y)), i = X0 | 0, j = Y0 | 0, p = X0 - i, q = Y0 - j, i1 = i + 1 < w ? 4 : 0, j1 = j + 1 < h ? w * 4 : 0, o = (j * w + i) * 4, w0 = (1 - p) * (1 - q), w1 = p * (1 - q), w2 = (1 - p) * q, w3 = p * q;
      R += D[o] * w0 + D[o + i1] * w1 + D[o + j1] * w2 + D[o + i1 + j1] * w3; G += D[o + 1] * w0 + D[o + 1 + i1] * w1 + D[o + 1 + j1] * w2 + D[o + 1 + i1 + j1] * w3; B += D[o + 2] * w0 + D[o + 2 + i1] * w1 + D[o + 2 + j1] * w2 + D[o + 2 + i1 + j1] * w3;
    }
    const o = (y * N + x) * 4, n = pasi.length ** 2; d[o] = R / n; d[o + 1] = G / n; d[o + 2] = B / n; d[o + 3] = 255;
  }
  let p = await (rand = rand.catch(() => {}).then(() => imparte(M, d)));
  if (og) { const q = new Float32Array(N * N * 6); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (let z = 0, a = (j * N + i) * 6, b = (j * N + N - 1 - i) * 6; z < 6; z++) q[a + z] = p[b + z]; p = q; }
  return { p, k, cs, sn, cx, cy };
}
export async function vedeCorp(sursa, W, H, f) {
  if (stiute.has(f)) return stiute.get(f);
  const lucru = (async () => {
    const a = f[10], b = f[152], ax = a.x * W, ay = a.y * H, bx = b.x * W, by = b.y * H, L = Math.hypot(bx - ax, by - ay), u = Math.atan2(ax - bx, by - ay), cx = (ax + bx) / 2, cy = (ay + by) / 2, jx = (bx - ax) / L, jy = (by - ay) / L, v = [];
    for (const [m, jos] of [[1.75, -0.04], [3.1, 0.4]]) { const q = await priveste(sursa, W, H, cx + jx * jos * L, cy + jy * jos * L, L * m, u); if (q) v.push(q); }
    return v;
  })();
  stiute.set(f, lucru); lucru.catch(() => stiute.delete(f)); return lucru;
}
const toate = new WeakMap();
export function vedeTot(sursa, W, H) { if (!toate.has(sursa)) { const l = priveste(sursa, W, H, W / 2, H / 2, Math.max(W, H), 0).then((q) => [q]); toate.set(sursa, l); l.catch(() => toate.delete(sursa)); } return toate.get(sursa); }

// probabilitățile într-un punct al pozei; vederea de aproape cântărește mai mult. Întoarce false în afara lor.
export function inPunct(V, X, Y, o) {
  let W = 0; o.fill(0);
  for (let n = 0; n < V.length; n++) {
    const q = V[n], dx = X - q.cx, dy = Y - q.cy, x = (q.cs * dx + q.sn * dy) * q.k + N / 2 - 0.5, y = (-q.sn * dx + q.cs * dy) * q.k + N / 2 - 0.5; if (x < 0 || y < 0 || x >= N - 1 || y >= N - 1) continue;
    const m = Math.min(x, y, N - 1 - x, N - 1 - y) / 26, g = (n === V.length - 1 ? 0.35 : 1) * Math.min(1, m) + 1e-4, i = x | 0, j = y | 0, a = x - i, b = y - j, s = (j * N + i) * 6, w0 = (1 - a) * (1 - b) * g, w1 = a * (1 - b) * g, w2 = (1 - a) * b * g, w3 = a * b * g, p = q.p;
    for (let z = 0; z < 6; z++) o[z] += p[s + z] * w0 + p[s + 6 + z] * w1 + p[s + N * 6 + z] * w2 + p[s + N * 6 + 6 + z] * w3; W += g;
  }
  if (!W) return false; for (let z = 0; z < 6; z++) o[z] /= W; return true;
}

// Hărți la mărimea pozei: unde e pielea feței și unde nu stă nimic în fața ei (păr, ramă, mână)
// gura: ce s-a hotărât pixel cu pixel pentru buze (buze.js)
export function hartiFata(V, W, H, f, gura = null) {
  const L = Math.hypot((f[10].x - f[152].x) * W, (f[10].y - f[152].y) * H), k = Math.min(1, Math.min(2200, Math.max(1200, Math.max(W, H) * 500 / L)) / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), fata = new Uint8Array(w * h), liber = new Uint8Array(w * h).fill(255), buze = new Uint8Array(w * h).fill(255), o = new Float32Array(6);
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (let i = 0; i < 468; i++) { x0 = Math.min(x0, f[i].x); x1 = Math.max(x1, f[i].x); y0 = Math.min(y0, f[i].y); y1 = Math.max(y1, f[i].y); } const mx = (x1 - x0) * 0.35, my = (y1 - y0) * 0.35;
  for (let y = Math.max(0, (y0 - my) * h | 0); y < Math.min(h, (y1 + my) * h); y++) for (let x = Math.max(0, (x0 - mx) * w | 0); x < Math.min(w, (x1 + mx) * w); x++) {
    if (!inPunct(V, (x + 0.5) / k, (y + 0.5) / k, o)) continue; const i = y * w + x;
    fata[i] = 255 * lin01(0.25, 0.65, o[FATA] + 0.3 * o[PIELE]); liber[i] = 255 * (1 - lin01(0.42, 0.72, o[PAR] + o[ALTELE] + 0.8 * o[PIELE] + o[HAINE])); buze[i] = gura ? 255 * gura((x + 0.5) / k, (y + 0.5) / k) : 255;
  }
  return { fata: { data: fata, width: w, height: h }, liber: { data: liber, width: w, height: h }, buze: { data: buze, width: w, height: h } };
}
// cât din punct e față sau ceva purtat pe ea, nu păr ori fundal
export function eFata(V) { const o = new Float32Array(6); return (X, Y) => inPunct(V, X, Y, o) ? o[FATA] + o[ALTELE] + o[PIELE] * 0.5 : 0; }

// Decuparea oamenilor: poza întreagă, plus fiecare persoană văzută de aproape
export async function decupeazaOameni(sursa, W, H, fete) {
  const T = await vedeTot(sursa, W, H), L = []; for (const f of fete) L.push(await vedeCorp(sursa, W, H, f));
  const k = Math.min(1, 900 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k), d = new Uint8Array(w * h), o = new Float32Array(6);
  // cine e mic în poză primește și o privire la scara întregului corp
  const C = []; for (const f of fete) { const ax = f[10].x * W, ay = f[10].y * H, bx = f[152].x * W, by = f[152].y * H, l = Math.hypot(bx - ax, by - ay); if (l * 7.5 < Math.max(W, H) && fete.length < 5) C.push(await priveste(sursa, W, H, (ax + bx) / 2, (ay + by) / 2 + l * 1.7, l * 5.6, 0)); }
  const o2 = new Float32Array(6), cap = fete.map((f) => ({ x: (f[10].x + f[152].x) / 2 * W, y: (f[10].y + f[152].y) / 2 * H, l: Math.hypot((f[10].x - f[152].x) * W, (f[10].y - f[152].y) * H) }));
  for (let y = 0; y < h; y++) { if (y % 60 === 0) await new Promise((r) => setTimeout(r, 0)); for (let x = 0; x < w; x++) {
    const X = (x + 0.5) / k, Y = (y + 0.5) / k; let bun = -1, m = 1.9; cap.forEach((c, i) => { const e = Math.hypot(X - c.x, (Y - c.y - c.l * 0.3)) / c.l; if (e < m) { m = e; bun = i; } });
    let v = inPunct(T, X, Y, o) ? 1 - o[FUNDAL] : 0; for (const c of C) if (c && inPunct([c], X, Y, o2)) { const dx = Math.abs(X - c.cx) * c.k / 128, dy = Math.abs(Y - c.cy) * c.k / 128, g = 0.75 * (1 - lin01(0.8, 1, Math.max(dx, dy))); v = v * (1 - g) + (1 - o2[FUNDAL]) * g; } if (bun >= 0 && inPunct(L[bun], X, Y, o)) { const g = 1 - lin01(1.1, 1.8, m) ; v = v * (1 - g * 0.85) + (1 - o[FUNDAL]) * g * 0.85; } d[y * w + x] = 255 * lin01(0.2, 0.8, v);
  } }
  return { data: d, width: w, height: h };
}
