// Camera cu ghid: distanță, înclinare și lumină, înainte să faci poza.
import { cadru, pregatesteFata } from './detectare.js?v=14';

const $ = (i) => document.getElementById(i);
let flux = null, fata = 'user', activa = false, gata = null, ultima = null, sesiune = 0;
const mic = document.createElement('canvas'), mx = mic.getContext('2d', { willReadFrequently: true });

function lumina(f, w, h, puncte) {
  let s = 0, n = 0;
  for (const i of puncte) { const x = f[i].x * w | 0, y = f[i].y * h | 0; if (x < 3 || y < 3 || x > w - 4 || y > h - 4) continue; const d = mx.getImageData(x - 3, y - 3, 7, 7).data; for (let j = 0; j < d.length; j += 4) { s += d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114; n++; } }
  return n ? s / n : 128;
}

// Un singur sfat odată, în ordinea importanței
export function sfat(f, w, h, m, viz = Math.min(w, h)) {
  if (!f) return ['Potrivește fața în contur', false];
  const X = (i) => f[i].x * w, Y = (i) => f[i].y * h, lat = Math.hypot(X(454) - X(234), Y(454) - Y(234)) / viz;
  if (lat > 0.68) return ['Depărtează puțin telefonul', false];
  if (lat < 0.26) return ['Apropie puțin telefonul', false];
  if (m.tot < 65) return ['E prea întuneric. Întoarce-te spre lumină', false];
  if (m.tot > 228) return ['Lumina e prea puternică', false];
  if (Math.max(m.a, m.b) / Math.max(20, Math.min(m.a, m.b)) > 1.7) return ['Lumina vine dintr-o parte. Întoarce-te spre ea', false];
  const rot = Math.abs(Math.atan2(Y(263) - Y(33), X(263) - X(33))) * 57.3;
  if (rot > 8) return ['Ține capul drept', false];
  const incl = Math.atan2((f[152].z - f[10].z) * w, Y(152) - Y(10)) * 57.3;
  if (Math.abs(incl) > 22) return ['Ține telefonul la nivelul ochilor', false];
  return ['E bine așa. Fă poza', true];
}

async function bucla(ses) {
  const v = $('video');
  while (activa && ses === sesiune) {
    if (v.readyState >= 2 && v.videoWidth) {
      const k = 480 / Math.max(v.videoWidth, v.videoHeight); mic.width = v.videoWidth * k | 0; mic.height = v.videoHeight * k | 0;
      mx.drawImage(v, 0, 0, mic.width, mic.height);
      try {
        const [f] = await cadru(mic); ultima = f || null;
        const m = f && { a: lumina(f, mic.width, mic.height, [50, 205, 117]), b: lumina(f, mic.width, mic.height, [280, 425, 346]) }; if (m) m.tot = (m.a + m.b) / 2;
        if (!activa || ses !== sesiune) return;
        const [t, ok] = sfat(f, mic.width, mic.height, m, Math.min(mic.width, mic.height, mic.height * v.clientWidth / v.clientHeight, mic.width * v.clientHeight / v.clientWidth)); if ($('ghid').textContent !== t) $('ghid').textContent = t; document.querySelector('.reper').classList.toggle('bine', ok);
      } catch { $('ghid').textContent = 'Ghidul nu merge pe telefonul ăsta, dar poți face poza'; return; }
    }
    await new Promise((r) => setTimeout(r, 120));
  }
}

async function porneste() {
  opresteFlux(); const v = $('video'), ses = ++sesiune; $('cPoza').disabled = true;
  try {
    const nou = await navigator.mediaDevices.getUserMedia({ video: { facingMode: fata, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    if (!activa || ses !== sesiune) { nou.getTracks().forEach((t) => t.stop()); return; }
    flux = nou; v.srcObject = flux; v.classList.toggle('oglinda', fata === 'user'); await v.play();
    $('cPoza').disabled = false; $('ghid').textContent = 'Potrivește fața în contur';
    pregatesteFata().then(() => bucla(ses)).catch(() => { $('ghid').textContent = 'Poți face poza'; });
  } catch (e) {
    if (ses !== sesiune) return;
    $('ghid').textContent = e.name === 'NotAllowedError' ? 'Camera e blocată. Dă-i voie din setările browserului' : 'Nu am găsit camera. Alege o poză din galerie';
  }
}
const opresteFlux = () => { flux?.getTracks().forEach((t) => t.stop()); flux = null; };

function claritate(c, f) {
  const w = 220, h = 220, t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d', { willReadFrequently: true });
  let sx = 0, sy = 0, sw = c.width, sh = c.height;
  if (f) { sx = f[234].x * c.width; sw = Math.max(20, (f[454].x - f[234].x) * c.width); sy = f[10].y * c.height; sh = Math.max(20, (f[152].y - f[10].y) * c.height); }
  x.drawImage(c, sx, sy, sw, sh, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let s = 0;
  for (let y = 1; y < h - 1; y += 2) for (let i = 1; i < w - 1; i += 2) { const q = (y * w + i) * 4 + 1; const l = 4 * d[q] - d[q - 4] - d[q + 4] - d[q - w * 4] - d[q + w * 4]; s += l * l; }
  return s;
}
const ochiDeschisi = (f) => f ? Math.min(1, ((f[145].y - f[159].y) + (f[374].y - f[386].y)) / Math.max(1e-4, (f[152].y - f[10].y)) / 0.09) : 0.5;

// Face 5 cadre la rând și o păstrează pe cea mai clară, cu ochii deschiși
async function pozeaza() {
  const v = $('video'); if (!v.videoWidth) return; $('cPoza').disabled = true; $('ghid').textContent = 'Stai nemișcat…';
  let bun = null;
  for (let i = 0; i < 5; i++) {
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    const f = ultima, s = claritate(c, f) * (0.3 + 0.7 * Math.max(0, ochiDeschisi(f))); if (!bun || s > bun.s) bun = { s, c };
    await new Promise((r) => setTimeout(r, 140));
  }
  if (!activa) return;
  inchide(bun.c);
}

function inchide(rez) { activa = false; sesiune++; opresteFlux(); $('camera').hidden = true; const g = gata; gata = null; g?.(rez || null); }

export function deschideCamera() {
  return new Promise((r) => { gata = r; activa = true; ultima = null; $('camera').hidden = false; $('ghid').textContent = 'Se pregătește camera…'; porneste(); });
}
$('cInchide').onclick = () => inchide();
$('cPoza').onclick = pozeaza;
$('cSchimba').onclick = () => { fata = fata === 'user' ? 'environment' : 'user'; porneste(); };
document.addEventListener('visibilitychange', () => { if (!activa) return; if (document.hidden) { opresteFlux(); sesiune++; } else porneste(); });
