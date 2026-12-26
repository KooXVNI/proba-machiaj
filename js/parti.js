// Împarte poza în fundal, păr, piele, față, haine și accesorii (vendor/parti). Rețeaua
// rulează pe telefon: socotelile grele sunt în nucleu.c, restul aici.
const BAZA = new URL('../vendor/parti/', import.meta.url).href;
export const FUNDAL = 0, PAR = 1, PIELE = 2, FATA = 3, HAINE = 4, ALTELE = 5, N = 256;
const pauza = () => new Promise((r) => setTimeout(r, 0));

// Pune ponderile o singură dată în memorie, gata grupate, și rezervă loc pentru rezultate
export async function pregateste(bin, wasm) {
  const n = new DataView(bin).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), d0 = 4 + n;
  const nr = (i) => h.w[i][2], g8 = (c) => Math.ceil(c / 8) * 8;
  let sus = 65536; const loc = (k) => { const p = sus; sus += Math.ceil(k * 4 / 16) * 16; return p; };
  const pond = new Map(), cer = (i, fel, ic, oc) => { if (!pond.has(i)) pond.set(i, { p: loc(fel === 'g' ? g8(oc) * ic : nr(i)), fel, ic, oc }); return pond.get(i).p; };
  let mare = 0; const pasi = h.ops.map((o) => {
    const t = o[0];
    if (t === 'c1') return { ...o, W: cer(o[7], 'g', o[4], o[5]), b: cer(o[8]) };
    if (t === 'c') { mare = Math.max(mare, o[5] * o[7] * o[7] * o[4]); return { ...o, W: cer(o[11], 'g', o[4] * o[7] * o[7], o[6]), b: cer(o[12]) }; }
    if (t === 'd') return { ...o, W: cer(o[11]), b: cer(o[12]) };
    if (t === 'd1') return { ...o, W: cer(o[7]), b: cer(o[8]) };
    if (t === 'tc') return { ...o, W: cer(o[7]), b: cer(o[8]) };
    if (t[1] === 'k') return { ...o, W: cer(o[5]) };
    return o;
  });
  const tmp = loc(mare), brut = Math.max(...h.w.map((x) => x[2]));
  // fiecare rezultat stă în memorie doar cât mai e nevoie de el
  const ult = {}; pasi.forEach((o, k) => { ult[o[1]] = k; if (['+', '*'].includes(o[0])) ult[o[4]] = k; if (['*c', '*r'].includes(o[0])) ult[o[6]] = k; }); ult[h.out] = 1e9;
  const start = sus, vii = []; let varf = sus; const adr = {};
  const aseaza = (id, k) => { const l = Math.ceil(h.mar[id] * 4 / 16) * 16; vii.sort((a, b) => a.p - b.p); let p = start; for (const v of vii) { if (v.p - p >= l) break; p = Math.max(p, v.p + v.l); } vii.push({ p, l, id }); adr[id] = p; varf = Math.max(varf, p + l); };
  aseaza(h.in, 0); pasi.forEach((o, k) => { aseaza(o[2], k); for (let i = vii.length - 1; i >= 0; i--) if (ult[vii[i].id] <= k) vii.splice(i, 1); });
  varf = Math.max(varf, start + brut * 4 + 16);
  const mem = new WebAssembly.Memory({ initial: Math.ceil(varf / 65536) + 1 }), { instance: { exports: E } } = await WebAssembly.instantiate(wasm, { env: { memory: mem } }), F = new Float32Array(mem.buffer);
  for (const [i, q] of pond) {
    const [fel, o, l, so, nc, axa] = h.w[i], x = q.fel === 'g' ? start / 4 : q.p / 4;
    if (fel === 'q') { const v = new Int8Array(bin, d0 + o, l), sc = new Float32Array(bin.slice(d0 + so, d0 + so + nc * 4)); if (axa === 0) { const r = l / nc; for (let c = 0; c < nc; c++) for (let z = 0; z < r; z++) F[x + c * r + z] = v[c * r + z] * sc[c]; } else for (let z = 0; z < l; z++) F[x + z] = v[z] * sc[z % nc]; }
    else if (fel === 'f') F.set(new Float32Array(bin.slice(d0 + o, d0 + o + l * 4)), x);
    else { const u = new Uint16Array(bin.slice(d0 + o, d0 + o + l * 2)); for (let z = 0; z < l; z++) { const a = u[z], e = (a >> 10) & 31, m = a & 1023; F[x + z] = (a & 0x8000 ? -1 : 1) * (e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15)); } }
    if (q.fel === 'g') E.impacheteaza(start, q.ic, q.oc, q.p);
  }
  return { E, F, pasi, adr, h, tmp };
}

// poza: 256 × 256 pixeli RGBA; întoarce 6 probabilități pentru fiecare pixel
export async function imparte(M, rgba) {
  const { E, F, pasi, adr, h, tmp } = M, a0 = adr[h.in] / 4; for (let i = 0, j = 0; i < N * N * 4; i += 4) { F[a0 + j++] = rgba[i] / 127.5 - 1; F[a0 + j++] = rgba[i + 1] / 127.5 - 1; F[a0 + j++] = rgba[i + 2] / 127.5 - 1; }
  let ceas = Date.now();
  for (const o of pasi) {
    const t = o[0], x = adr[o[1]], y = adr[o[2]], X = x / 4, Y = y / 4;
    if (t === 'c1') E.puncte(x, o[3], o[4], o.W, o.b, o[5], y, o[6]);
    else if (t === 'c') for (let r = 0; r < o[5]; r++) { E.ferestre(x, o[3], o[4], o[7], o[8], o[9], r, o[5], tmp); E.puncte(tmp, o[5], o[4] * o[7] * o[7], o.W, o.b, o[6], y + r * o[5] * o[6] * 4, o[10]); }
    else if (t === 'd') E.canale(x, o[3], o[4], o[7], o[8], o[9], o.W, o.b, o[5], y, o[10]);
    else if (t === 'd1') { const c = o[4], w = o.W / 4, b = o.b / 4; for (let i = 0, k = 0; i < o[3]; i++) for (let z = 0; z < c; z++, k++) F[Y + k] = F[X + k] * F[w + z] + F[b + z]; }
    else if (t === '+') E.aduna(x, adr[o[4]], o[3], y);
    else if (t === '*') { const b = adr[o[4]] / 4; for (let i = 0; i < o[3]; i++) F[Y + i] = F[X + i] * F[b + i]; }
    else if (t === '+k' || t === '*k') { const c = o[4], w = o.W / 4; if (t === '+k') for (let i = 0; i < o[3]; i += c) for (let z = 0; z < c; z++) F[Y + i + z] = F[X + i + z] + F[w + z]; else for (let i = 0; i < o[3]; i += c) for (let z = 0; z < c; z++) F[Y + i + z] = F[X + i + z] * F[w + z]; }
    else if (t === '*c') { const c = o[5], b = adr[o[6]] / 4; for (let i = 0, k = 0; i < o[3] * o[4]; i++) { const v = F[b + i]; for (let z = 0; z < c; z++, k++) F[Y + k] = F[X + k] * v; } }
    else if (t === '*r') { const c = o[5], b = adr[o[6]] / 4; for (let g = 0, k = 0; g < o[3]; g++) for (let i = 0; i < o[4]; i++) for (let z = 0; z < c; z++, k++) F[Y + k] = F[X + k] * F[b + g * c + z]; }
    else if (t === 'tr') { const [a, b, c, d] = o[3]; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < c; k++) { const s = X + ((i * b + j) * c + k) * d; F.copyWithin(Y + ((i * c + k) * b + j) * d, s, s + d); } }
    else if (t === 'sm') { const c = o[4]; for (let i = 0; i < o[3]; i += c) { let m = -1e9, s = 0; for (let z = 0; z < c; z++) m = Math.max(m, F[X + i + z]); for (let z = 0; z < c; z++) s += F[Y + i + z] = Math.exp(F[X + i + z] - m); for (let z = 0; z < c; z++) F[Y + i + z] /= s; } }
    else if (t === 'su') { const c = o[5]; for (let g = 0; g < o[3]; g++) for (let z = 0; z < c; z++) { let s = 0; for (let i = 0; i < o[4]; i++) s += F[X + (g * o[4] + i) * c + z]; F[Y + g * c + z] = s; } }
    else if (t === 'rb') E.mareste(x, o[3], o[4], o[5], y, 1);
    else if (t === 'rn') { const l = o[3], c = o[4], L = o[5]; for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) { const s = X + ((i * l / L | 0) * l + (j * l / L | 0)) * c; F.copyWithin(Y + (i * L + j) * c, s, s + c); } }
    else if (t === 'tc') { const l = o[3], ic = o[4], L = o[5], oc = o[6], w = o.W / 4, b = o.b / 4; for (let i = 0; i < l; i++) for (let j = 0; j < l; j++) { const s = X + (i * l + j) * ic; for (let q = 0; q < 4; q++) { const e = Y + ((i * 2 + (q >> 1)) * L + j * 2 + (q & 1)) * oc; for (let c = 0; c < oc; c++) { let v = F[b + c]; const u = w + (c * 4 + q) * ic; for (let z = 0; z < ic; z++) v += F[s + z] * F[u + z]; F[e + c] = v > 0 || !o.relu ? v : 0; } } } }
    if (Date.now() - ceas > 40) { await pauza(); ceas = Date.now(); }
  }
  const r = new Float32Array(N * N * 6), z0 = adr[h.out] / 4; for (let i = 0; i < r.length; i += 6) { let m = -1e9, s = 0; for (let z = 0; z < 6; z++) m = Math.max(m, F[z0 + i + z]); for (let z = 0; z < 6; z++) s += r[i + z] = Math.exp(F[z0 + i + z] - m); for (let z = 0; z < 6; z++) r[i + z] /= s; }
  return r;
}

// instrucțiunile pe 4 numere lipsesc pe telefoanele mai vechi
const cuPatru = () => WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
let model = null;
export const incarcaParti = () => (model ??= (async () => {
  const ia = async (f) => { const r = await fetch(BAZA + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); };
  const [b, w] = await Promise.all([ia('parti.bin'), ia(cuPatru() ? 'nucleu-simd.wasm' : 'nucleu.wasm')]); return pregateste(b, w);
})().catch((e) => { model = null; throw e; }));
