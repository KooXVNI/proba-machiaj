// Ce stă în fața buzelor: deget, mână, pahar. Pornește de la ce crede rețeaua, învață din
// poză nuanța buzelor și a pielii care le acoperă, apoi hotărăște fiecare pixel în parte.
import { inPunct, priveste } from './corp.js?v=13';
import { PAR, PIELE, HAINE, ALTELE } from './parti.js?v=13';
import { BUZE_EXT, BUZE_INT } from './masti.js?v=13';
import { indreaptaGura } from './oglinda.js?v=13';

const N = 200, P = { net: 1.1, col: 0.65, cap: 2, leg: 1.6, sig: 15, pasi: 10, sigBuze: 0.45, sigMana: 0.53, minim: 0.045 };
const lin = (x) => (x / 255) ** 2.2 + 0.004, logit = (p) => { const q = Math.min(0.999, Math.max(0.001, p)); return Math.log(q / (1 - q)); }, sig = (x) => 1 / (1 + Math.exp(-x));
const acopera = (o) => o[PAR] + o[ALTELE] + 0.8 * o[PIELE] + o[HAINE];
const neted = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Două grupuri de culoare (la lumină și la umbră), fiecare cu media și împrăștierea ei
function invata(X, w) {
  const id = []; let tot = 0; for (let i = 0; i < w.length; i++) if (w[i] > 0.02) { id.push(i); tot += w[i]; }
  id.sort((a, b) => X[a * 3 + 2] - X[b * 3 + 2]); const n = id.length, r = new Float64Array(n); let c = 0; for (let k = 0; k < n; k++) { c += w[id[k]]; r[k] = c <= tot / 2 ? 0.95 : 0.05; }
  let G = [];
  for (let t = 0; t < 7; t++) {
    G = [0, 1].map((g) => {
      let s = 1e-6; const m = [0, 0, 0], S = [0, 0, 0, 0, 0, 0]; for (let k = 0; k < n; k++) { const q = w[id[k]] * (g ? 1 - r[k] : r[k]), i = id[k] * 3; s += q; m[0] += q * X[i]; m[1] += q * X[i + 1]; m[2] += q * X[i + 2]; } m[0] /= s; m[1] /= s; m[2] /= s;
      for (let k = 0; k < n; k++) { const q = w[id[k]] * (g ? 1 - r[k] : r[k]), i = id[k] * 3, a = X[i] - m[0], b = X[i + 1] - m[1], d = X[i + 2] - m[2]; S[0] += q * a * a; S[1] += q * a * b; S[2] += q * a * d; S[3] += q * b * b; S[4] += q * b * d; S[5] += q * d * d; }
      const e = 0.0035, a = S[0] / s + e, b = S[1] / s, d = S[2] / s, f = S[3] / s + e, h = S[4] / s, j = S[5] / s + e, A = f * j - h * h, B = d * h - b * j, C = b * h - d * f, det = a * A + b * B + d * C;
      return { m, I: [A / det, B / det, C / det, (a * j - d * d) / det, (b * d - a * h) / det, (a * f - b * b) / det], z: Math.log(s / tot) - 0.5 * Math.log(det) };
    });
    if (t < 6) for (let k = 0; k < n; k++) r[k] = sig(cat(G[0], X, id[k]) - cat(G[1], X, id[k]));
  }
  return G;
}
function cat({ m, I, z }, X, k) { const i = k * 3, a = X[i] - m[0], b = X[i + 1] - m[1], d = X[i + 2] - m[2]; return z - 0.5 * (I[0] * a * a + 2 * I[1] * a * b + 2 * I[2] * a * d + I[3] * b * b + 2 * I[4] * b * d + I[5] * d * d); }
const seamana = (G, X, k) => { const a = cat(G[0], X, k), b = cat(G[1], X, k), m = Math.max(a, b); return m + Math.log(Math.exp(a - m) + Math.exp(b - m)); };

const VEC = []; for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) if ((x || y) && x * x + y * y <= 10) VEC.push([x, y, Math.exp(-(x * x + y * y) / 9)]);
// vecinii de aceeași culoare hotărăsc împreună; peste o margine nu trece nimeni
function impreuna(im, U, x0, y0, x1, y1) {
  const w = x1 - x0, h = y1 - y0, n = w * h, nv = VEC.length, W = new Float32Array(n * nv), J = new Int32Array(nv), k = 1 / (2 * P.sig * P.sig * 3); let q = new Float32Array(n), r = new Float32Array(n);
  VEC.forEach(([dx, dy, g], v) => { J[v] = dy * w + dx; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const a = ((y + y0) * N + x + x0) * 4, b = ((Y + y0) * N + X + x0) * 4, e = im[a] - im[b], f = im[a + 1] - im[b + 1], c = im[a + 2] - im[b + 2]; W[(y * w + x) * nv + v] = g * Math.exp(-(e * e + f * f + c * c) * k); } });
  const u = (i) => U[((i / w | 0) + y0) * N + i % w + x0]; for (let i = 0; i < n; i++) q[i] = sig(u(i));
  for (let t = 0; t < P.pasi; t++) { for (let i = 0; i < n; i++) { let m = 0; for (let v = 0, a = i * nv; v < nv; v++, a++) if (W[a]) m += W[a] * (2 * q[i + J[v]] - 1); r[i] = sig(u(i) + P.leg * m / 3); } [q, r] = [r, q]; }
  const o = new Float32Array(N * N); for (let y = 0; y < h; y++) o.set(q.subarray(y * w, y * w + w), (y + y0) * N + x0); return o;
}

// O pată de ruj cât o unghie în mijlocul degetului, ori invers, e mereu o greșeală
function curataInsule(q, buze, aria) {
  const vaz = new Uint8Array(N * N), st = [], g = [];
  for (let s = 0; s < q.length; s++) {
    if (vaz[s] || buze[s] < 100) continue; const ac = q[s] > 0.5; g.length = 0; st.push(s); vaz[s] = 1;
    while (st.length) { const i = st.pop(); g.push(i); for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < q.length && !vaz[j] && buze[j] >= 100 && (q[j] > 0.5) === ac) { vaz[j] = 1; st.push(j); } }
    if (g.length < aria * (ac ? 0.008 : 0.03)) for (const i of g) q[i] = ac ? 0 : 1;
  }
}

// Întoarce null când nu e nimic în față; altfel o funcție: cât de liber e punctul (0..1)
export async function inFataBuzelor(sursa, W, H, f, V, iar = false) {
  const px = (i) => ({ x: f[i].x * W, y: f[i].y * H }), a = px(10), b = px(152), L = Math.hypot(a.x - b.x, a.y - b.y), g1 = px(13), g2 = px(14), s = px(61), d = px(291), lb = Math.hypot(s.x - d.x, s.y - d.y), gx = (g1.x + g2.x) / 2, gy = (g1.y + g2.y) / 2, R = Math.max(lb * 1.25, L * 0.42), k = N / (2 * R);
  const u = Math.atan2(a.x - b.x, b.y - a.y), Z = await priveste(sursa, W, H, gx, gy, L * 1.05, u); if (!Z) return { Z, liber: null };
  const o = new Float32Array(6), Lp = new Float32Array(N * N), po = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = gx - R + (x + 0.5) / k, Y = gy - R + (y + 0.5) / k, i = y * N + x; const p = inPunct(V, X, Y, o) ? logit(acopera(o)) : 0, z = inPunct([Z], X, Y, o) ? logit(acopera(o)) : p; Lp[i] = 0.45 * p + 0.55 * z; po[i] = sig(Lp[i]); }
  // zona buzelor, așa cum o știu punctele feței
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), cale = (I) => { x.beginPath(); I.forEach((i, n) => { const q = px(i); x[n ? 'lineTo' : 'moveTo']((q.x - gx + R) * k, (q.y - gy + R) * k); }); x.closePath(); };
  const zona = (gros, fel) => { x.globalCompositeOperation = 'source-over'; x.fillStyle = x.strokeStyle = '#fff'; x.clearRect(0, 0, N, N); x.lineJoin = 'round'; cale(BUZE_EXT); x.fill(); if (gros) { x.lineWidth = gros * 2; x.stroke(); } if (fel) { x.globalCompositeOperation = 'destination-out'; cale(BUZE_INT); x.fill(); } const q = x.getImageData(0, 0, N, N).data, r = new Uint8Array(N * N); for (let i = 0; i < r.length; i++) r[i] = q[i * 4 + 3]; return r; };
  const buze = zona(0, true), larg = zona(3, false), jur = zona(lb * k * 0.32, false); let n = 0, m = 0; for (let i = 0; i < buze.length; i++) if (larg[i] > 128) { n++; if (po[i] > 0.12) m++; }
  if (m < n * 0.004) return { Z, liber: null };
  if (!iar) { await indreaptaGura(sursa, W, H, f); return inFataBuzelor(sursa, W, H, f, V, true); }
  // chiar e ceva acolo: mai privește de trei ori, și ca în oglindă, și face media. O singură privire se mai înșală
  const G = [Z]; for (const [m, og] of [[1.05, true], [1.45, true], [1.9, false]]) G.push(await priveste(sursa, W, H, gx, gy, L * m, u, og));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = gx - R + (x + 0.5) / k, Y = gy - R + (y + 0.5) / k, i = y * N + x; let e = 0, c = 0; for (const q of G) if (q && inPunct([q], X, Y, o)) { e += logit(acopera(o)); c++; } if (c) { Lp[i] = e / c; po[i] = sig(Lp[i]); } }
  // culorile, la mărimea de lucru
  x.globalCompositeOperation = 'source-over'; const s2 = Math.min(1, 2 * k), mic = document.createElement('canvas'), X0 = Math.max(0, gx - R), Y0 = Math.max(0, gy - R), X1 = Math.min(W, gx + R), Y1 = Math.min(H, gy + R), sx = (sursa.width || W) / W; mic.width = Math.max(1, Math.round((X1 - X0) * s2)); mic.height = Math.max(1, Math.round((Y1 - Y0) * s2)); const mx = mic.getContext('2d'); mx.imageSmoothingQuality = 'high'; mx.drawImage(sursa, X0 * sx, Y0 * sx, (X1 - X0) * sx, (Y1 - Y0) * sx, 0, 0, mic.width, mic.height);
  x.fillStyle = '#808080'; x.fillRect(0, 0, N, N); x.imageSmoothingQuality = 'high'; x.drawImage(mic, (X0 - gx + R) * k, (Y0 - gy + R) * k, (X1 - X0) * k, (Y1 - Y0) * k); const im = x.getImageData(0, 0, N, N).data;
  const T = new Float32Array(N * N * 3), U = new Float32Array(N * N); let ariaB = 0; for (let i = 0; i < N * N; i++) { const r = lin(im[i * 4]), g = lin(im[i * 4 + 1]), e = lin(im[i * 4 + 2]); T[i * 3] = Math.log(r / g); T[i * 3 + 1] = 0.8 * Math.log(g / e); T[i * 3 + 2] = 0.35 * Math.log((r + g + e) / 3); U[i] = P.net * Lp[i]; if (buze[i] > 153) ariaB++; }
  const bw = Math.ceil(lb * k * 0.32) + 6; let u0 = N, v0 = N, u1 = 0, v1 = 0; for (const i of BUZE_EXT) { const q = px(i), X = (q.x - gx + R) * k, Y = (q.y - gy + R) * k; u0 = Math.min(u0, X); u1 = Math.max(u1, X); v0 = Math.min(v0, Y); v1 = Math.max(v1, Y); } u0 = Math.max(0, Math.floor(u0 - bw)); v0 = Math.max(0, Math.floor(v0 - bw)); u1 = Math.min(N, Math.ceil(u1 + bw)); v1 = Math.min(N, Math.ceil(v1 + bw));
  let q = null; const wb = new Float32Array(N * N), wm = new Float32Array(N * N);
  for (let t = 0; t < 3; t++) {
    let sb = 0, sm = 0; const Q = q || po; for (let i = 0; i < N * N; i++) { wb[i] = buze[i] > 153 && po[i] < (t ? 0.6 : P.sigBuze) ? (1 - Q[i]) ** 2 : 0; wm[i] = jur[i] > 128 && po[i] > (t ? 0.4 : P.sigMana) ? Q[i] ** 2 : 0; sb += wb[i]; sm += wm[i]; }
    if (sb < Math.max(30, P.minim * ariaB) || sm < 40) break;                                // se vede prea puțin din buze ca să le învețe nuanța
    const B = invata(T, wb), M = invata(T, wm); for (let y = v0; y < v1; y++) for (let e = u0; e < u1; e++) { const i = y * N + e; U[i] = P.net * Lp[i] + P.col * Math.min(P.cap, Math.max(-P.cap, seamana(M, T, i) - seamana(B, T, i))); }
    q = impreuna(im, U, u0, v0, u1, v1);
  }
  q ??= impreuna(im, U, u0, v0, u1, v1);
  curataInsule(q, buze, ariaB);
  return { Z, liber: (X, Y) => { const x = (X - gx + R) * k - 0.5, y = (Y - gy + R) * k - 0.5, i = x | 0, j = y | 0; if (x < u0 || y < v0 || i + 1 >= u1 || j + 1 >= v1) return 1; const e = x - i, r = y - j, p = j * N + i; return 1 - neted(0.3, 0.7, (q[p] * (1 - e) + q[p + 1] * e) * (1 - r) + (q[p + N] * (1 - e) + q[p + N + 1] * e) * r); } };
}
