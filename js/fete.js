// Așezarea manuală a unei fețe: câteva puncte trase de utilizator îndoaie restul după ele.
import { MODEL } from './model.js?v=6';

const mij = (f, l) => ({ x: l.reduce((s, i) => s + f[i].x, 0) / l.length, y: l.reduce((s, i) => s + f[i].y, 0) / l.length });

// punctele care se trag: la o față nouă ajung cinci, la potrivire fină sunt treisprezece
export const PRINSE = {
  nou: [[[33, 133], 'Ochi'], [[362, 263], 'Ochi'], [[61], 'Gură'], [[291], 'Gură'], [[152], 'Bărbie']],
  fin: [[[33], 'Colț ochi'], [[133], 'Colț ochi'], [[362], 'Colț ochi'], [[263], 'Colț ochi'], [[61], 'Colț gură'], [[291], 'Colț gură'], [[0], 'Buza de sus', 1], [[17], 'Buza de jos'], [[159], 'Pleoapa de sus', 1], [[386], 'Pleoapa de sus', 1], [[145], 'Pleoapa de jos'], [[374], 'Pleoapa de jos'], [[152], 'Bărbie']],
};
export const locuri = (f, lista) => lista.map(([l]) => mij(f, l));

// fața medie, așezată cu mijlocul în (cx, cy) și cu înălțimea dată, în pixeli
export function fataMedie(cx, cy, inalt) {
  const sus = MODEL[10 * 2 + 1], jos = MODEL[152 * 2 + 1], k = inalt / (jos - sus), my = (sus + jos) / 2, o = [];
  for (let i = 0; i < MODEL.length; i += 2) o.push({ x: cx + MODEL[i] * k, y: cy + (MODEL[i + 1] - my) * k });
  // gura închisă și ochii deschiși normal; forma de bază îi are invers
  for (const [a, b] of [[13, 14], [82, 87], [81, 178], [80, 88], [312, 317], [311, 402], [310, 318], [191, 95], [415, 324]]) o[a].y = o[b].y = (o[a].y + o[b].y) / 2;
  for (const [e, i, sus, jos, peste] of [[33, 133, [246, 161, 160, 159, 158, 157, 173], [7, 163, 144, 145, 153, 154, 155], [113, 225, 224, 223, 222, 221, 189]], [263, 362, [466, 388, 387, 386, 385, 384, 398], [249, 390, 373, 374, 380, 381, 382], [342, 445, 444, 443, 442, 441, 413]]]) {
    const w = Math.abs(o[e].x - o[i].x), y0 = (o[e].y + o[i].y) / 2, vechi = o[sus[3]].y;
    sus.forEach((k, n) => { o[k].y = y0 - w * 0.2 * Math.sin(Math.PI * (n + 1) / 8) ** 0.8; }); jos.forEach((k, n) => { o[k].y = y0 + w * 0.12 * Math.sin(Math.PI * (n + 1) / 8) ** 0.8; });
    const d = o[sus[3]].y - vechi; peste.forEach((k) => { o[k].y += Math.min(0, d) * 0.6; });
  }
  return o;
}

// Spline de placă subțire: duce punctele a exact în b și restul lin după ele
export function indoaie(f, a, b) {
  const n = a.length, N = n + 3, sc = Math.max(1, Math.hypot(a[0].x - a[n - 1].x, a[0].y - a[n - 1].y)), U = (dx, dy) => { const r = (dx * dx + dy * dy) / (sc * sc); return r > 1e-12 ? r * Math.log(r) : 0; };
  const M = Array.from({ length: N }, () => new Float64Array(N + 2));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) M[i][j] = U(a[i].x - a[j].x, a[i].y - a[j].y);
    const c = [1, a[i].x / sc, a[i].y / sc]; for (let k = 0; k < 3; k++) M[i][n + k] = M[n + k][i] = c[k];
    M[i][N] = b[i].x; M[i][N + 1] = b[i].y;
  }
  for (let c = 0; c < N; c++) {
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-10) return f; [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < N; r++) if (r !== c) { const k = M[r][c] / M[c][c]; if (k) for (let q = c; q < N + 2; q++) M[r][q] -= k * M[c][q]; }
  }
  const w = M.map((r, i) => [r[N] / r[i], r[N + 1] / r[i]]);
  return f.map((q) => { let x = w[n][0] + w[n + 1][0] * q.x / sc + w[n + 2][0] * q.y / sc, y = w[n][1] + w[n + 1][1] * q.x / sc + w[n + 2][1] * q.y / sc; for (let i = 0; i < n; i++) { const u = U(q.x - a[i].x, q.y - a[i].y); x += w[i][0] * u; y += w[i][1] * u; } return { x, y }; });
}
