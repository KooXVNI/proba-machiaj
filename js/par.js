// Estimarea zonei de păr: pornește de la culoarea din jurul frunții și o deosebește
// de piele, haine și fundal. E o estimare; utilizatorul o corectează cu pensula.
import { OVAL } from './masti.js?v=5';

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
