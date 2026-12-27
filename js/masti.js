import { LAT0, punct3 } from './fete.js?v=15';
// Formele de machiaj, desenate din punctele feței (478 de puncte).
// Fiecare funcție desenează alb pe negru; marginile difuze se fac apoi în motor.

export const OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
export const BUZE_EXT = [61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
export const BUZE_INT = [78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];

// De la colțul exterior spre cel interior
export const OCHI = [
  { ext:33, int:133, sus:[246,161,160,159,158,157,173], jos:[7,163,144,145,153,154,155],
    pliu:[113,225,224,223,222,221,189], subOchi:[31,228,229,230,231,232,233], subGene:[25,110,24,23,22,26,112],
    sprSus:[70,63,105,66,107], sprJos:[46,53,52,65,55], iris:[468,469,470,471,472], coada:46 },
  { ext:263, int:362, sus:[466,388,387,386,385,384,398], jos:[249,390,373,374,380,381,382],
    pliu:[342,445,444,443,442,441,413], subOchi:[261,448,449,450,451,452,453], subGene:[255,339,254,253,252,256,341],
    sprSus:[300,293,334,296,336], sprJos:[276,283,282,295,285], iris:[473,474,475,476,477], coada:276 },
];

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (a) => { const l = Math.hypot(a.x, a.y) || 1; return { x: a.x / l, y: a.y / l }; };

// f.p = poziția capului (vezi fete.js). Mărimile țin de cap, nu de cât se vede din el.
export const latimeFata = (f) => f.p ? f.p.lat : dist(f[234], f[454]);
// deplasare din spațiul capului, în lățimi de față, dusă în pixelii pozei
const in2 = (f, [x, y, z]) => { const k = LAT0, A = f.p.A; return { x: (A[0][0] * x + A[0][1] * y + A[0][2] * z) * k, y: (A[1][0] * x + A[1][1] * y + A[1][2] * z) * k }; };
const neted01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dinTabel = (v, t) => { const x = Math.min(1, Math.max(0, t)) * (v.length - 1), i = Math.min(v.length - 2, x | 0); return v[i] + (v[i + 1] - v[i]) * (x - i); };

// Curbă netedă prin puncte (Catmull-Rom)
function curba(ctx, pts, inchis, continua) {
  const n = pts.length;
  const g = (i) => inchis ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  if (continua) ctx.lineTo(pts[0].x, pts[0].y); else ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < (inchis ? n : n - 1); i++) {
    const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
    ctx.bezierCurveTo(b.x + (c.x - a.x) / 6, b.y + (c.y - a.y) / 6, c.x - (d.x - b.x) / 6, c.y - (d.y - b.y) / 6, c.x, c.y);
  }
  if (inchis) ctx.closePath();
}

// Punct pe o linie frântă, t între 0 și 1 (după lungime)
function peLinie(pts, t) {
  let total = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = dist(pts[i - 1], pts[i]); seg.push(d); total += d; }
  let r = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < seg.length; i++) {
    if (r <= seg[i] || i === seg.length - 1) return lerp(pts[i], pts[i + 1], seg[i] ? Math.min(1, r / seg[i]) : 0);
    r -= seg[i];
  }
  return pts[pts.length - 1];
}

// întâmplare fixă: aceeași poză dă mereu același desen
const zar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const alb = (ctx, a = 1) => { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.strokeStyle = `rgba(255,255,255,${a})`; };
const negru = (ctx) => { ctx.fillStyle = '#000'; ctx.strokeStyle = '#000'; };
const p = (f, l) => l.map((i) => f[i]);

function dara(ctx, pts, lat, a) {
  if (a <= 0) return;
  alb(ctx, a); ctx.lineWidth = lat; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); curba(ctx, pts); ctx.stroke();
}

function pata(ctx, c, rx, ry, unghi, a) {
  if (a <= 0) return;
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(unghi); ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${a * (Math.exp(-((i / 8) ** 2) * 3.2) - 0.0408) / 0.9592})`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 7); ctx.fill(); ctx.restore();
}

// pată pe obraz, turtită după cum e înclinată suprafața acolo
function pata3(ctx, f, c, i, spre, rx, ry, a) {
  const p0 = punct3(i), p1 = punct3(spre), n = p0.map((x, k) => x / [1, 3, 1][k]), un = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const u = un(p1.map((x, k) => x - p0[k])), v = un(cr(un(n), u)), U = in2(f, u), W = in2(f, v), k = latimeFata(f) / Math.max(1e-6, f.p.s * LAT0);
  const spate = neted01(-0.05, 0.3, un(n).reduce((s, x, q) => s + x * f.p.spre[q], 0));
  ctx.save(); ctx.transform(U.x * rx * k, U.y * rx * k, W.x * ry * k, W.y * ry * k, c.x, c.y); pata(ctx, { x: 0, y: 0 }, 1, 1, 0, a * spate); ctx.restore();
}

export const conturOchi = (f, o) => [f[o.ext], ...p(f, o.sus), f[o.int], ...p(f, o.jos).reverse()];
const pleoapaSus = (f, o) => [f[o.ext], ...p(f, o.sus), f[o.int]];
const pleoapaJos = (f, o) => [f[o.ext], ...p(f, o.jos), f[o.int]];

// Punctele se opresc sub linia părului, așa că fruntea e prelungită în sus;
// părul e scos apoi după culoare, în motor.
function ovalInalt(f, cat) {
  const up = norm({ x: f[10].x - f[152].x, y: f[10].y - f[152].y }), H = dist(f[10], f[152]), m = lerp(f[10], f[152], 0.5);
  return p(f, OVAL).map((q) => { const t = ((q.x - m.x) * up.x + (q.y - m.y) * up.y) / (H / 2), k = Math.max(0, t) ** 2 * H * cat; return { x: q.x + up.x * k, y: q.y + up.y * k }; });
}

// Când capul e întors, ovalul se îndoaie spre interior pe partea ascunsă; conturul
// adevărat e învelișul tuturor punctelor.
function invelis(f) {
  const q = f.slice(0, 468).sort((a, b) => a.x - b.x || a.y - b.y), cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const jum = (l) => { const h = []; for (const p1 of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p1) <= 0) h.pop(); h.push(p1); } h.pop(); return h; };
  return [...jum(q), ...jum(q.reverse())];
}

// Pielea feței: ovalul, fără ochi și buze. Limitează tot ce se dă pe ten.
export function piele(ctx, f) {
  alb(ctx); ctx.beginPath(); curba(ctx, ovalInalt(f, 0.2), true); ctx.fill();
  ctx.beginPath(); invelis(f).forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q.x, q.y)); ctx.closePath(); ctx.fill();
  negru(ctx);
  for (const o of OCHI) { ctx.beginPath(); curba(ctx, conturOchi(f, o), true); ctx.fill(); }
  ctx.beginPath(); curba(ctx, p(f, BUZE_EXT), true); ctx.fill();
}

// Zona din jurul ochilor, fără globul ocular
export function faraOchi(ctx, f) {
  for (const o of OCHI) { negru(ctx); ctx.beginPath(); curba(ctx, conturOchi(f, o), true); ctx.fill(); }
}

export const DESEN = {
  ten(ctx, f) { alb(ctx); ctx.beginPath(); curba(ctx, ovalInalt(f, 0.17), true); ctx.fill(); ctx.beginPath(); invelis(f).forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q.x, q.y)); ctx.closePath(); ctx.fill(); },
  cearcan(ctx, f) {
    alb(ctx);
    for (const o of OCHI) {
      ctx.beginPath(); curba(ctx, p(f, o.subGene)); curba(ctx, p(f, o.subOchi).reverse(), false, true); ctx.closePath(); ctx.fill();
    }
  },
  contur(ctx, f, s) {
    const w = latimeFata(f), t = (v) => v / 100;
    for (const [ureche, falca, obraz, pomet] of [[234, 93, 205, 123], [454, 323, 425, 352]]) {
      const a = lerp(f[ureche], f[falca], 0.35), c = lerp(f[obraz], f[pomet], 0.35);
      const m = lerp(lerp(a, c, 0.5), f[falca], 0.08);
      dara(ctx, [a, m, c], w * 0.075, t(s.pometi) * 0.9);
      dara(ctx, [a, m], w * 0.085, t(s.pometi) * 0.35);
    }
    for (const l of [[58, 172, 136, 150, 149, 176], [288, 397, 365, 379, 378, 400]]) dara(ctx, p(f, l), w * 0.075, t(s.maxilar) * 0.85);
    for (const l of [[193, 122, 196, 236, 198], [417, 351, 419, 456, 420]]) dara(ctx, p(f, l), w * 0.026, t(s.nas) * 0.8);
    const inalt = ovalInalt(f, 0.1), i0 = [21, 54, 103, 67, 109, 10, 338, 297, 332, 284, 251].map((i) => inalt[OVAL.indexOf(i)]);
    dara(ctx, i0, w * 0.085, t(s.frunte) * 0.8);
  },
  iluminator(ctx, f, s) {
    const w = latimeFata(f), t = (v) => v / 100;
    for (const l of [[116, 117, 118], [345, 346, 347]]) {
      const [a, b, c] = p(f, l);
      dara(ctx, [lerp(a, b, 0.15), b, lerp(b, c, 0.8)], w * 0.055, t(s.pometi) * 0.85);
    }
    dara(ctx, p(f, [168, 6, 197, 195]), w * 0.022, t(s.nas) * 0.85);
    pata(ctx, f[4], w * 0.03, w * 0.026, 0, t(s.nas) * 0.8);
    dara(ctx, [f[37], lerp(f[0], f[164], 0.12), f[267]], w * 0.013, t(s.buze) * 0.9);
    for (const o of OCHI) {
      dara(ctx, [lerp(f[o.sprJos[0]], f[o.pliu[1]], 0.3), lerp(f[o.sprJos[1]], f[o.pliu[2]], 0.3), lerp(f[o.sprJos[2]], f[o.pliu[3]], 0.3)], w * 0.016, t(s.sprancene) * 0.75);
      pata(ctx, f[o.int], w * 0.024, w * 0.02, 0, t(s.sprancene) * 0.9);
    }
  },
  blush(ctx, f, s) {
    const w = latimeFata(f), sus = s.pozitie / 100, m = 0.75 + s.marime / 200;
    for (const [mar, pomet, tampla] of [[205, 117, 234], [425, 346, 454]]) {
      const jos = lerp(f[mar], f[pomet], 0.35), inalt = lerp(f[pomet], f[tampla], 0.35);
      const c = lerp(jos, inalt, sus), u = Math.atan2(f[tampla].y - f[mar].y, f[tampla].x - f[mar].x);
      if (f.p) pata3(ctx, f, c, pomet, tampla, 0.21 * m, 0.115 * m, 1); else pata(ctx, c, w * 0.17 * m, w * 0.105 * m, u, 1);
    }
  },
  fard(ctx, f, s) {
    const h = 0.3 + 0.95 * s.inaltime / 100, T = 9;
    for (const o of OCHI) {
      const jos = pleoapaSus(f, o), tinta = [lerp(f[o.ext], f[o.pliu[0]], 0.9), ...p(f, o.pliu), lerp(f[o.int], f[o.pliu[6]], 0.35)];
      // straturi suprapuse: dens la gene, se pierde spre arcadă
      for (let k = 1; k <= T; k++) {
        const sus = jos.map((q, i) => lerp(q, tinta[i], h * k / T));
        ctx.globalCompositeOperation = 'lighter'; alb(ctx, 1 / T); ctx.beginPath(); curba(ctx, jos); curba(ctx, sus.reverse(), false, true); ctx.closePath(); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      if (s.jos > 0) dara(ctx, p(f, o.subGene).slice(0, 5).map((q, i) => lerp(q, f[o.jos[i]], 0.55)), latimeFata(f) * 0.013, s.jos / 100 * 0.8);
    }
  },
  pliu(ctx, f, s) {
    const w = latimeFata(f), h = 0.55 + 0.45 * s.inaltime / 100;
    for (const o of OCHI) {
      const jos = p(f, o.sus), l = p(f, o.pliu).map((q, i) => lerp(jos[i], q, h * 0.85));
      dara(ctx, l.slice(0, 5), w * 0.017, 0.5);
      dara(ctx, [lerp(f[o.ext], f[o.pliu[0]], 0.35), l[0], l[1]], w * 0.03, 0.7);
    }
  },
  tus(ctx, f, s) {
    const w = latimeFata(f), gros = w * (0.003 + 0.022 * s.grosime / 100);
    OCHI.forEach((o, io) => {
      if (s.jos > 0) { const l = pleoapaJos(f, o); for (let i = 0; i < 5; i++) dara(ctx, l.slice(i, i + 3), w * (0.003 + 0.003 * s.grosime / 100), s.jos / 100 * (0.85 - i * 0.16) * (f.p ? dinTabel(f.viz.ochi[io], i / 8) : 1)); }
      const linie = pleoapaSus(f, o), centru = lerp(f[o.ext], f[o.int], 0.5);
      const N = 24, jos = [], sus = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, q = peLinie(linie, t), q2 = peLinie(linie, Math.min(1, t + 0.02)), q1 = peLinie(linie, Math.max(0, t - 0.02));
        let nrm = norm({ x: -(q2.y - q1.y), y: q2.x - q1.x });
        if (nrm.x * (q.x - centru.x) + nrm.y * (q.y - centru.y) < 0) nrm = { x: -nrm.x, y: -nrm.y };
        const g = gros * (0.1 + 0.9 * Math.pow(1 - t, 1.1)) * (f.p ? dinTabel(f.viz.ochi[io], t) : 1);
        jos.push(q); sus.push({ x: q.x + nrm.x * g, y: q.y + nrm.y * g });
      }
      alb(ctx); ctx.lineJoin = 'round';
      ctx.beginPath(); curba(ctx, jos); curba(ctx, sus.slice().reverse(), false, true); ctx.closePath(); ctx.fill();
      if (s.coada > 0) {
        const afara = norm({ x: f[o.ext].x - f[o.int].x, y: f[o.ext].y - f[o.int].y });
        const spr = norm({ x: f[o.coada].x - f[o.ext].x, y: f[o.coada].y - f[o.ext].y });
        const d = norm({ x: afara.x * 0.8 + spr.x * 0.6, y: afara.y * 0.8 + spr.y * 0.6 });
        let L = w * 0.085 * s.coada / 100;
        if (f.p) { // urmează tâmpla care se duce în spate și se oprește unde se termină pielea
          const e = in2(f, [o.ext === 33 ? -0.74 : 0.74, -0.5, -0.42]), l = Math.hypot(e.x, e.y) || 1; d.x = e.x / l; d.y = e.y / l; L *= Math.min(1.1, l / (f.p.s * LAT0));
          L = Math.min(L, f.viz.coada[io] * w * 0.085); if (L < w * 0.006) return;
        }
        const v = { x: f[o.ext].x + d.x * L, y: f[o.ext].y + d.y * L };
        const start = sus[Math.round(N * 0.16)], j = jos[0];
        ctx.beginPath(); ctx.moveTo(j.x, j.y);
        ctx.quadraticCurveTo(j.x + d.x * L * 0.45 + afara.x * L * 0.08, j.y + d.y * L * 0.4, v.x, v.y);
        ctx.quadraticCurveTo(sus[0].x + d.x * L * 0.2, sus[0].y + d.y * L * 0.2, start.x, start.y);
        ctx.lineTo(jos[3].x, jos[3].y); ctx.closePath(); ctx.fill();
      }
    });
  },
  gene(ctx, f, s) {
    const w = latimeFata(f), L = (0.02 + 0.06 * s.lungime / 100), mg = f.moaleGene || 0.0013;
    const n = Math.round(38 + 62 * s.desime / 100), rad = Math.min(1, (0.0022 / mg) ** 0.8);
    // Cât de lungi par genele la fiecare ochi, după poziția capului, față de cât de mare e ochiul în poză.
    // Când capul e puțin întors, o parte ar ieși vizibil mai mare; le aduc la aceeași proporție.
    const egal = [1, 1]; if (f.p) {
      const par = OCHI.map((o) => { const l = o.ext === 33 ? -1 : 1; let s = 0; for (const t of [0.12, 0.28, 0.45, 0.62]) { const d = in2(f, [(0.62 - 0.98 * t) * l, -0.68, 0.52]); s += Math.hypot(d.x, d.y); } return s / 4; });
      const oc = OCHI.map((o) => { const a = punct3(o.ext), b = punct3(o.int), A = f.p.A, d = a.map((x, i) => x - b[i]), pr = (r) => r[0] * d[0] + r[1] * d[1] + r[2] * d[2]; return Math.min(1.25, Math.max(0.8, dist(f[o.ext], f[o.int]) / Math.max(1, Math.hypot(pr(A[0]), pr(A[1]))))); });
      const m = (par[0] + par[1]) / 2, mo = (oc[0] + oc[1]) / 2, cat = 1 - 0.7 * neted01(0.35, 0.7, Math.abs(f.p.spre[0]));
      for (const i of [0, 1]) egal[i] = (m / par[i] * oc[i] / mo) ** cat;
    }
    OCHI.forEach((o, io) => {
      const lat = o.ext === 33 ? -1 : 1, Lo = L * egal[io], sj = s.jos / 100;
      // ochiul ascuns de nas, din profil, nu primește gene: ar rămâne doar niște pete
      const vad = f.p ? neted01(0.055, 0.105, dist(f[o.ext], f[o.int]) / w) : 1; if (vad < 0.05) return;
      // cu privirea în jos sau ochiul închis, genele de sus coboară odată cu pleoapa
      const desc = neted01(0.1, 0.2, dist(f[o.sus[3]], f[o.jos[3]]) / Math.max(1, dist(f[o.ext], f[o.int])));
      // Firele pornesc din pleoapă spre privitor și se curbează în sus; proiecția după poziția
      // capului le scurtează sau le scoate în profil. Ca la genele adevărate: multe și subțiri,
      // pe mai multe rânduri, strânse în mănunchiuri neregulate, groase la rădăcină și ascuțite la vârf.
      const sir = (linie, sus, lung, nr, t0, t1, sam, tarie, gros, liber = 0) => {
        // un mănunchi e cel puțin cât poate arăta claritatea pozei; mai mici s-ar topi într-o pată
        const pasM = Math.max(3.4 / nr, 4.2 * mg / 0.24), man = []; for (let t = t0 - 0.02, k = 0; t < t1 + 0.04; k++) { const l = pasM * (0.4 + 1.55 * zar(sam + 3000 + k) ** 1.4); man.push([t, t + l, zar(sam + 3300 + k), zar(sam + 3600 + k)]); t += l; }
        for (let i = 0; i < nr; i++) {
          const z = (k) => zar(sam + i * 11 + k), u = Math.min(1, Math.max(0, (i + (z(1) - 0.5) * 2.4) / (nr - 1))), t = t0 + (t1 - t0) * u;
          const viz = f.p ? dinTabel(f.viz.ochi[io], t) : 1; if (viz < 0.06) continue;
          const m = man.find((q) => t < q[1]) || man[man.length - 1], strans = liber ? 0.15 : z(6) < 0.12 ? 0.1 : 0.55 + 0.42 * m[2], tv = t + ((m[0] + m[1]) / 2 - t) * strans;
          const q = peLinie(linie, t), qv = peLinie(linie, Math.min(1, Math.max(0, tv)));
          // cele mai lungi stau spre colțul exterior; spre nas se scurtează repede
          const inv = (0.2 + 0.84 * Math.sin(Math.PI * Math.min(1, (1 - t) * 0.62 + 0.06))) * neted01(-0.12, 0.2, 1 - u) * (0.72 + 0.28 * neted01(0, 0.14, u));
          const l = lung * inv * (0.7 + 0.4 * m[3] ** 1.3) * (z(3) < 0.22 ? 0.45 + z(4) * 0.3 : 0.8 + 0.28 * z(4)) * (0.55 + 0.45 * viz);
          const ev = (0.7 - 1.12 * tv + (m[2] - 0.5) * 0.5 + (z(2) - 0.5) * (0.24 + 0.5 * liber)) * lat, cur = 0.8 + 0.3 * z(7) + 0.2 * (m[3] - 0.5);
          const pas = (fata, urca, lateral) => f.p ? in2(f, [lateral * ev * l, -urca * sus * l, fata * l]) : { x: lateral * ev * l * w, y: -urca * sus * l * w };
          const d1 = pas(0.34, sus > 0 ? 0.1 * cur * desc - 0.2 * (1 - desc) : 0.1 * cur, 0.42), d2 = pas(0.52, sus > 0 ? 0.7 * cur * desc - 0.3 * cur * (1 - desc) : 0.7 * cur, 1), dx = qv.x - q.x, dy = qv.y - q.y;
          const c = { x: q.x + d1.x + dx * 0.55, y: q.y + d1.y + dy * 0.55 }, v = { x: q.x + d2.x + dx, y: q.y + d2.y + dy };
          const gr = w * gros * (0.7 + 0.6 * z(5)), a1 = norm({ x: -(c.y - q.y), y: c.x - q.x }), a2 = norm({ x: -(v.y - q.y), y: v.x - q.x });
          alb(ctx, tarie * vad * (0.72 + 0.28 * z(8)) * viz);
          ctx.beginPath(); ctx.moveTo(q.x + a1.x * gr, q.y + a1.y * gr); ctx.quadraticCurveTo(c.x + a2.x * gr * 0.95, c.y + a2.y * gr * 0.95, v.x, v.y);
          ctx.quadraticCurveTo(c.x - a2.x * gr * 0.95, c.y - a2.y * gr * 0.95, q.x - a1.x * gr, q.y - a1.y * gr); ctx.closePath(); ctx.fill();
        }
      };
      sir(pleoapaSus(f, o), 1, Lo * 1.08, n, 0.0, 0.9, io * 991, 1, 0.0012);
      sir(pleoapaSus(f, o), 1, Lo * 0.5, Math.round(n * 0.7), 0.0, 0.92, io * 991 + 9000, 0.9, 0.00105, 1);      // fire scurte, care îndesesc baza
      // rimelul întunecă și rădăcina genelor, ca o linie foarte subțire
      const r = pleoapaSus(f, o); for (let i = 0; i < 6; i++) dara(ctx, r.slice(i, i + 3), w * 0.0034, vad * rad * (0.55 - i * 0.06) * (0.4 + 0.6 * s.desime / 100) * (f.p ? dinTabel(f.viz.ochi[io], (i + 1) / 8) : 1));
      if (s.jos > 0) sir(pleoapaJos(f, o), -0.62, Lo * (0.4 + 0.12 * sj), Math.round(n * 0.42), 0.02, 0.78, io * 991 + 5000, 0.8 * sj + 0.2 * sj * sj, 0.0009 + 0.00025 * sj);
    });
  },
  sprancene(ctx, f, s) {
    const g = s.plinatate / 100, w = latimeFata(f);
    OCHI.forEach((o, io) => {
      const a = p(f, o.sprSus), b = p(f, o.sprJos), k = [0.45, 0.72, 0.82, 0.86, 0.72].map((v) => v * (0.62 + 0.45 * g));
      const mij = a.map((q, i) => lerp(q, b[i], 0.5)), A = a.map((q, i) => lerp(mij[i], q, k[i])), B = b.map((q, i) => lerp(mij[i], q, k[i]));
      // pudră slabă, apoi fire în direcția naturală; capătul dinspre nas rămâne aerisit
      for (let i = 0; i < 4; i++) { alb(ctx, [0.5, 0.5, 0.42, 0.22][i] * (0.5 + 0.6 * g)); ctx.beginPath(); ctx.moveTo(A[i].x, A[i].y); ctx.lineTo(A[i + 1].x, A[i + 1].y); ctx.lineTo(B[i + 1].x, B[i + 1].y); ctx.lineTo(B[i].x, B[i].y); ctx.closePath(); ctx.fill(); }
      const N = Math.round(70 + 90 * g); ctx.lineCap = 'round';
      for (let i = 0; i < N; i++) {
        const z = (q) => zar(io * 777 + i * 5 + q), t = z(1), u = z(2), q = lerp(peLinie(B, t), peLinie(A, t), u), q2 = lerp(peLinie(B, Math.max(0, t - 0.12)), peLinie(A, Math.max(0, t - 0.12)), u);
        const d = norm({ x: q2.x - q.x, y: q2.y - q.y }), up = norm({ x: a[2].x - b[2].x, y: a[2].y - b[2].y }), rid = 0.25 + 0.95 * Math.max(0, t - 0.45), l = w * (0.02 + 0.014 * z(3));
        const v = { x: q.x + (d.x + up.x * rid * (1.1 - u)) * l, y: q.y + (d.y + up.y * rid * (1.1 - u)) * l };
        alb(ctx, 0.35 + 0.45 * z(4) * (t > 0.85 ? 0.6 : 1)); ctx.lineWidth = w * (0.0016 + 0.0012 * z(5)); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.quadraticCurveTo((q.x + v.x) / 2 + up.x * l * 0.08, (q.y + v.y) / 2 + up.y * l * 0.08, v.x, v.y); ctx.stroke();
      }
    });
  },
  buze(ctx, f) {
    alb(ctx); ctx.beginPath(); curba(ctx, p(f, BUZE_EXT), true); curba(ctx, p(f, BUZE_INT), true); ctx.fill('evenodd');
  },
  creion(ctx, f) {
    alb(ctx); ctx.lineWidth = latimeFata(f) * 0.02; ctx.lineJoin = 'round';
    ctx.beginPath(); curba(ctx, p(f, BUZE_EXT), true); ctx.stroke();
  },
  luciu(ctx, f) {
    const w = latimeFata(f);
    const j = p(f, [181, 84, 17, 314, 405]), i = p(f, [178, 87, 14, 317, 402]);
    dara(ctx, j.map((q, k) => lerp(i[k], q, 0.45)), w * 0.016, 0.9);
    dara(ctx, [lerp(f[39], f[81], 0.35), lerp(f[37], f[82], 0.4)], w * 0.009, 0.7);
    dara(ctx, [lerp(f[267], f[312], 0.4), lerp(f[269], f[311], 0.35)], w * 0.009, 0.7);
  },
  lentile(ctx, f) {
    for (const o of OCHI) {
      const [c, ...r] = p(f, o.iris); if (!c) continue;
      const R = r.reduce((s, q) => s + dist(c, q), 0) / r.length;
      ctx.save(); ctx.beginPath(); curba(ctx, conturOchi(f, o), true); ctx.clip();
      alb(ctx); ctx.beginPath(); ctx.arc(c.x, c.y, R * 0.98, 0, 7); ctx.fill();
      negru(ctx); ctx.beginPath(); ctx.arc(c.x, c.y, R * 0.36, 0, 7); ctx.fill(); ctx.restore();
    }
  },
};
