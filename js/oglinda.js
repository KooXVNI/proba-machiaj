// Al doilea ochi pentru gura acoperită: întreabă detectorul și pe poza întoarsă ca în oglindă.
// Când o mână ascunde buzele, punctele alunecă; din oglindă alunecă altfel, iar media greșește mai puțin.
import { cadru } from './detectare.js?v=15';
import { BUZE_EXT, BUZE_INT } from './masti.js?v=15';

// punctul pereche din cealaltă jumătate a feței
const PERECHE = [0,1,2,248,4,5,6,249,8,9,10,11,12,13,14,15,16,17,18,19,250,251,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302,303,304,305,306,307,308,309,310,311,312,313,314,315,316,317,318,319,320,321,322,323,94,324,325,326,327,328,329,330,331,332,333,334,335,336,337,338,339,340,341,342,343,344,345,346,347,348,349,350,351,352,353,354,355,356,357,358,359,360,361,362,363,364,365,366,367,368,369,370,371,372,373,374,375,376,377,378,379,151,152,380,381,382,383,384,385,386,387,388,389,390,164,391,392,393,168,394,395,396,397,398,399,175,400,401,402,403,404,405,406,407,408,409,410,411,412,413,414,415,416,417,418,195,419,197,420,199,200,421,422,423,424,425,426,427,428,429,430,431,432,433,434,435,436,437,438,439,440,441,442,443,444,445,446,447,448,449,450,451,452,453,454,455,456,457,458,459,460,461,462,463,464,465,466,467,3,7,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,153,154,155,156,157,158,159,160,161,162,163,165,166,167,169,170,171,172,173,174,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,196,198,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,473,476,475,474,477,468,471,470,469,472];
const facute = new WeakSet(), N = 384;

export async function indreaptaGura(sursa, W, H, f) {
  if (facute.has(f) || f.length < 468) return; facute.add(f);
  const a = f[10], b = f[152], ax = a.x * W, ay = a.y * H, bx = b.x * W, by = b.y * H, L = Math.hypot(ax - bx, ay - by), u = Math.atan2(ax - bx, by - ay), cs = Math.cos(u), sn = Math.sin(u), mx = (ax + bx) / 2, my = (ay + by) / 2, k = N / (L * 1.9);
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#808080'; x.fillRect(0, 0, N, N); x.imageSmoothingQuality = 'high';
  x.setTransform(-k * cs, -k * sn, -k * sn, k * cs, N / 2 + k * (cs * mx + sn * my), N / 2 - k * (-sn * mx + cs * my)); x.drawImage(sursa, 0, 0, W, H);
  const inapoi = (q) => { const e = (0.5 - q.x) * N / k, r = (q.y - 0.5) * N / k; return { x: (mx + cs * e - sn * r) / W, y: (my + sn * e + cs * r) / H }; };
  let g = null, m = 0.2; for (const r of await cadru(c)) { const d = Math.hypot((r[10].x + r[152].x) / 2 - 0.5, (r[10].y + r[152].y) / 2 - 0.5); if (d < m) { m = d; g = r; } } if (!g) return;
  const p = f.map((_, i) => i < 468 ? inapoi(g[PERECHE[i]]) : null), dep = (I) => { let s = 0; for (const i of I) s += Math.hypot((p[i].x - f[i].x) * W, (p[i].y - f[i].y) * H); return s / I.length / L; };
  if (dep([33, 133, 362, 263, 168]) > 0.05 || dep(BUZE_EXT) > 0.2) return;                    // nu e aceeași față, ori a ieșit strâmb
  // buzele se mută pe jumătate de drum; punctele din jur tot mai puțin, ca să nu se frângă obrazul
  const B = [...BUZE_EXT, ...BUZE_INT], v = f.map((q, i) => { if (!p[i]) return 0; let d = 1e9; for (const j of B) d = Math.min(d, Math.hypot((q.x - f[j].x) * W, (q.y - f[j].y) * H)); return 0.5 * Math.max(0, 1 - d / (L * 0.12)); });
  f.forEach((q, i) => { if (v[i]) { q.x += v[i] * (p[i].x - q.x); q.y += v[i] * (p[i].y - q.y); } });
}
