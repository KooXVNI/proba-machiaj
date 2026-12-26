// Găsirea feței și decuparea persoanei. Totul rulează pe telefon, din fișierele aplicației.

const incarca = (src) => new Promise((ok, nu) => {
  const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => nu(new Error('Nu s-a încărcat ' + src)); document.head.append(s);
});
const baza = new URL('../vendor/', import.meta.url).href;

let fm = null, fmGata = null, rezF = null;
export function pregatesteFata() {
  return fmGata ??= (async () => {
    const proba = document.createElement('canvas').getContext('webgl2');
    if (!proba) throw new Error('fara-webgl');
    proba.getExtension('WEBGL_lose_context')?.loseContext();
    await incarca(baza + 'face_mesh/face_mesh.js');
    fm = new window.FaceMesh({ locateFile: (f) => baza + 'face_mesh/' + f });
    fm.setOptions({ maxNumFaces: 4, refineLandmarks: true, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
    fm.onResults((r) => { rezF = (r.multiFaceLandmarks || []).map((l) => l.map((q) => ({ x: q.x, y: q.y, z: q.z }))); });
    await fm.initialize();
  })().catch((e) => { fmGata = null; throw e; });
}

// Un cadru la un moment dat, ca să nu se amestece rezultatele camerei cu ale pozei
let rand = Promise.resolve();
export const cadru = (img) => (rand = rand.catch(() => {}).then(async () => { await pregatesteFata(); rezF = []; await fm.send({ image: img }); return rezF; }));

// Detectorul ține minte fața din cadrul dinainte. Un cadru gol îl face să uite;
// reset() ar face la fel, dar pierde câte 12 MB de memorie la fiecare apel.
const gol = document.createElement('canvas'); gol.width = gol.height = 64; { const x = gol.getContext('2d'); x.fillStyle = '#777'; x.fillRect(0, 0, 64, 64); }
const uita = () => cadru(gol);

const cutie = (f) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of f) { a = Math.min(a, q.x); b = Math.min(b, q.y); c = Math.max(c, q.x); d = Math.max(d, q.y); } return { x: a, y: b, w: c - a, h: d - b }; };

async function inBucata(img, W, H, x, y, w, h) {
  const k = Math.min(1, 1024 / Math.max(w, h)) , c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  await pregatesteFata(); await uita();
  let r = await cadru(c); if (r.length) r = await cadru(c);        // a doua trecere așază mai exact punctele
  return r.map((f) => f.map((q) => ({ x: (x + q.x * w) / W, y: (y + q.y * h) / H })));
}

// Întoarce fețele cu puncte între 0 și 1. Un portret mare e gata din prima; la pozele
// de grup sau cu fețe mici caută și pe bucăți, altfel cei din spate rămân negăsiți.
export const MAX_FETE = 12;
export async function gasesteFete(img, W, H) {
  let fete = []; const cr = W / H;
  // aceeași față: centre apropiate și mărimi asemănătoare
  const adauga = (f) => {
    const a = cutie(f); if (a.w * W < 26 || a.w * cr > a.h * 1.7 || a.x + a.w / 2 < 0 || a.x + a.w / 2 > 1 || a.y + a.h / 2 < 0 || a.y + a.h / 2 > 1) return;
    if (!fete.some((g) => { const b = cutie(g); return Math.hypot((a.x + a.w / 2 - b.x - b.w / 2) * cr, a.y + a.h / 2 - b.y - b.h / 2) < Math.max(a.h, b.h) * 0.5; })) fete.push(f);
  };
  (await inBucata(img, W, H, 0, 0, W, H)).forEach(adauga); const dinPrima = new Set(fete);
  if (fete.length !== 1 || cutie(fete[0]).h < 0.22) {
    for (const s of [0.6, 0.4]) {
      const w = W * s, h = H * s, n = s > 0.5 ? 2 : 3;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = (W - w) * i / (n - 1), y = (H - h) * j / (n - 1);
        // fețele tăiate de marginea bucății ies strâmbe; le prinde bucata vecină
        for (const f of await inBucata(img, W, H, x, y, w, h)) {
          const a = cutie(f), m = 0.004;
          if ((x > 1 && a.x * W < x + W * m) || (y > 1 && a.y * H < y + H * m) || (x + w < W - 1 && (a.x + a.w) * W > x + w - W * m) || (y + h < H - 1 && (a.y + a.h) * H > y + h - H * m)) continue;
          adauga(f);
        }
      }
    }
    // O cută de haină sau un scaun poate semăna o clipă a față. Mă uit din nou, centrat
    // pe fiecare: o față adevărată iese la fel de fiecare dată, restul dispare.
    const bune = [];
    for (const f of fete) { const g = await confirma(img, W, H, f, dinPrima.has(f) ? 1 : 2); if (g) bune.push(g); }
    fete = []; bune.forEach(adauga);
  }
  return fete.sort((a, b) => cutie(b).h - cutie(a).h).slice(0, MAX_FETE).sort((a, b) => cutie(a).x - cutie(b).x);
}

async function confirma(img, W, H, f, cate) {
  const a = cutie(f), h = a.h * H; let gasite = 0, bun = null;
  for (const k of [2.2, 1.6, 3.2]) {
    const g = await cautaIn(img, W, H, (a.x + a.w / 2) * W, (a.y + a.h / 2) * H, [h * k], [0]); if (!g) continue;
    let s = 0; for (let i = 0; i < 468; i++) s += Math.hypot((f[i].x - g[i].x) * W, (f[i].y - g[i].y) * H);
    if (s / 468 < h * 0.16) { bun ??= g; if (++gasite >= cate) return bun; }
  }
  return null;
}

// Caută o față într-un loc anume, la mai multe mărimi și înclinări
export async function cautaIn(img, W, H, cx, cy, marimi, unghiuri) {
  await pregatesteFata(); const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 640;
  for (const u of unghiuri) for (const m of marimi) {
    const k = 640 / m, cs = Math.cos(u), sn = Math.sin(u);
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#777'; x.fillRect(0, 0, 640, 640);
    x.setTransform(k * cs, -k * sn, k * sn, k * cs, 320 - k * (cs * cx + sn * cy), 320 - k * (-sn * cx + cs * cy)); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
    await uita(); let r = await cadru(c); if (r.length) r = await cadru(c);
    const bun = r.map((f) => ({ f, b: cutie(f) })).filter(({ b }) => Math.abs(b.x + b.w / 2 - 0.5) < b.w * 0.55 && Math.abs(b.y + b.h / 2 - 0.5) < b.h * 0.55).sort((a, b) => b.b.h - a.b.h)[0];
    if (bun) return bun.f.map((q) => { const dx = (q.x - 0.5) * m, dy = (q.y - 0.5) * m; return { x: (cx + dx * cs - dy * sn) / W, y: (cy + dx * sn + dy * cs) / H }; });
  }
  return null;
}
export const cutieFata = (f) => cutie(f);

let ss = null, ssGata = null, rezS = null;
export function pregatestePersoana() {
  return ssGata ??= (async () => {
    await pregatesteFata();                                        // pe rând: ambele folosesc aceleași nume globale
    await incarca(baza + 'selfie_segmentation/selfie_segmentation.js');
    ss = new window.SelfieSegmentation({ locateFile: (f) => baza + 'selfie_segmentation/' + f });
    ss.setOptions({ modelSelection: 0, selfieMode: false });
    ss.onResults((r) => {
      const m = r.segmentationMask, w = 256, h = 256, c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(m, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h);
      for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3];
      rezS = { data: o, width: w, height: h };
    });
    await ss.initialize();
  })().catch((e) => { ssGata = null; throw e; });
}

async function trecePersoana(img, x, y, w, h) {
  const k = Math.min(1, 512 / Math.max(w, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  ss.reset(); await ss.send({ image: c }); await ss.send({ image: c });
  return rezS;
}

// Decuparea vede bine o singură persoană, mare în cadru. Când sunt mai multe sau
// sunt mici, trece și pe rând, în jurul fiecărei fețe, și adună rezultatele.
export async function decupeaza(img, W, H, fete = []) {
  await pregatestePersoana();
  const tot = await trecePersoana(img, 0, 0, W, H), cutii = fete.map(cutie);
  if (cutii.length < 2 && !(cutii[0] && cutii[0].h < 0.25)) return tot;
  const k = 512 / Math.max(W, H), w = Math.round(W * k), h = Math.round(H * k), o = new Uint8Array(w * h);
  const aduna = (m, x0, y0, bw, bh) => {
    for (let y = Math.max(0, Math.floor(y0 * k)); y < Math.min(h, (y0 + bh) * k); y++) for (let x = Math.max(0, Math.floor(x0 * k)); x < Math.min(w, (x0 + bw) * k); x++) {
      const i = Math.min(255, Math.max(0, ((x / k - x0) / bw * 256) | 0)), j = Math.min(255, Math.max(0, ((y / k - y0) / bh * 256) | 0)); o[y * w + x] = Math.max(o[y * w + x], m.data[j * 256 + i]);
    }
  };
  aduna(tot, 0, 0, W, H);
  for (const c of cutii) {
    const f = c.h * H, cx = (c.x + c.w / 2) * W, x0 = Math.max(0, cx - f * 1.5), x1 = Math.min(W, cx + f * 1.5), y0 = Math.max(0, c.y * H - f * 0.8), y1 = Math.min(H, (c.y + c.h) * H + f * 1.5);
    aduna(await trecePersoana(img, x0, y0, x1 - x0, y1 - y0), x0, y0, x1 - x0, y1 - y0);
  }
  return { data: o, width: w, height: h };
}
