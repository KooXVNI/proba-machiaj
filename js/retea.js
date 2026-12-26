// Rulează pe procesor rețeaua care recunoaște părul (vendor/par), fără altă bibliotecă.
// Valorile stau pe rânduri: înălțime × lățime × canale.
const URL_MODEL = new URL('../vendor/par/par.bin', import.meta.url).href;

// numere pe 16 biți în numere obișnuite
function dinJumatati(u) {
  const o = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) { const h = u[i], s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; o[i] = s * (e === 0 ? m * 2 ** -24 : (1 + m / 1024) * 2 ** (e - 15)); }
  return o;
}
export function citeste(buf) {
  const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const uz = new Map(); h.ops.forEach((o, k) => { uz.set(o[1], k); if ('aun'.includes(o[0])) uz.set(o[6], k); });
  return { ...h, uz, w: dinJumatati(new Uint16Array(buf, 4 + n)) };
}

function conv(x, iw, ic, ow, oc, k, s, dil, valid, W, w0, b0, ih = iw) {
  const y = new Float32Array(ow * ow * oc), pad = valid ? 0 : Math.max(0, ((ow - 1) * s + (k - 1) * dil + 1 - iw) >> 1);
  if (k === 1 && s === 1) {
    for (let p = 0, a = 0, q = 0; p < ow * ow; p++, a += ic) for (let c = 0, w = w0; c < oc; c++) { let v = W[b0 + c]; for (let i = 0; i < ic; i++) v += x[a + i] * W[w++]; y[q++] = v; }
    return y;
  }
  for (let Y = 0, q = 0; Y < ow; Y++) for (let X = 0; X < ow; X++) for (let c = 0; c < oc; c++) {
    let v = W[b0 + c];
    for (let j = 0; j < k; j++) { const sy = Y * s + j * dil - pad; if (sy < 0 || sy >= ih) continue; for (let i = 0; i < k; i++) { const sx = X * s + i * dil - pad; if (sx < 0 || sx >= iw) continue; let a = (sy * iw + sx) * ic, w = w0 + ((c * k + j) * k + i) * ic; for (let z = 0; z < ic; z++) v += x[a++] * W[w++]; } }
    y[q++] = v;
  }
  return y;
}
function peCanal(x, iw, ow, c, k, s, dil, valid, W, w0, b0) {
  const y = new Float32Array(ow * ow * c), pad = valid ? 0 : Math.max(0, ((ow - 1) * s + (k - 1) * dil + 1 - iw) >> 1);
  for (let Y = 0; Y < ow; Y++) for (let X = 0; X < ow; X++) {
    const q = (Y * ow + X) * c; for (let z = 0; z < c; z++) y[q + z] = W[b0 + z];
    for (let j = 0; j < k; j++) { const sy = Y * s + j * dil - pad; if (sy < 0 || sy >= iw) continue; for (let i = 0; i < k; i++) { const sx = X * s + i * dil - pad; if (sx < 0 || sx >= iw) continue; const a = (sy * iw + sx) * c, w = w0 + (j * k + i) * c; for (let z = 0; z < c; z++) y[q + z] += x[a + z] * W[w + z]; } }
  }
  return y;
}
function convInversa(x, iw, ic, ow, oc, k, W, w0, b0) {
  const y = new Float32Array(ow * ow * oc), pad = Math.max(0, ((iw - 1) * 2 + k - ow) >> 1);
  for (let i = 0; i < y.length; i++) y[i] = W[b0 + i % oc];
  for (let Y = 0; Y < iw; Y++) for (let X = 0; X < iw; X++) { const a = (Y * iw + X) * ic;
    for (let j = 0; j < k; j++) { const dy = Y * 2 + j - pad; if (dy < 0 || dy >= ow) continue; for (let i = 0; i < k; i++) { const dx = X * 2 + i - pad; if (dx < 0 || dx >= ow) continue; const q = (dy * ow + dx) * oc; for (let c = 0; c < oc; c++) { let v = 0, w = w0 + ((c * k + j) * k + i) * ic; for (let z = 0; z < ic; z++) v += x[a + z] * W[w + z]; y[q + c] += v; } } } }
  return y;
}

// intrare: 512 × 512 × 4 (roșu, verde, albastru, masca dinainte), între 0 și 1
export async function ruleaza(M, intrare, respira = null) {
  const T = new Map([[M.in, intrare]]), W = M.w; let t = Date.now();
  for (let n = 0; n < M.ops.length; n++) {
    const o = M.ops[n], [tip, a, r, h, w, c] = o, x = T.get(a), iw = { c: 1, d: 1, t: 1 }[tip] ? Math.round(Math.sqrt(x.length / (tip === 'd' ? c : canale(M, a)))) : 0; let y;
    if (tip === 'c') y = conv(x, iw, canale(M, a), w, c, o[6], o[7], o[8], o[9], W, o[10], o[11]);
    else if (tip === 'd') y = peCanal(x, iw, w, c, o[6], o[7], o[8], o[9], W, o[10], o[11]);
    else if (tip === 't') y = convInversa(x, iw, canale(M, a), w, c, o[6], W, o[7], o[8]);
    else if (tip === 'p') { y = new Float32Array(x.length); for (let i = 0, p = o[6]; i < x.length; i += c) for (let z = 0; z < c; z++) { const v = x[i + z]; y[i + z] = v < 0 ? v * W[p + z] : v; } }
    else if (tip === 'a') { const b = T.get(o[6]); y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] + b[i]; }
    else if (tip === 'u') { const b = T.get(o[6]), c1 = canale(M, a), c2 = c - c1; y = new Float32Array(h * w * c); for (let p = 0; p < h * w; p++) { for (let z = 0; z < c1; z++) y[p * c + z] = x[p * c1 + z]; for (let z = 0; z < c2; z++) y[p * c + c1 + z] = b[p * c2 + z]; } }
    else if (tip === 'm') { const l = w * 2, loc = new Uint8Array(h * w * c); y = new Float32Array(h * w * c); for (let Y = 0; Y < h; Y++) for (let X = 0; X < w; X++) for (let z = 0; z < c; z++) { const q = (Y * w + X) * c + z, p = (Y * 2 * l + X * 2) * c + z; let m = x[p], k = 0; if (x[p + c] > m) { m = x[p + c]; k = 1; } if (x[p + l * c] > m) { m = x[p + l * c]; k = 2; } if (x[p + (l + 1) * c] > m) { m = x[p + (l + 1) * c]; k = 3; } y[q] = m; loc[q] = k; } T.set(o[6], loc); }
    else { const loc = T.get(o[6]), m = w / 2; y = new Float32Array(h * w * c); for (let Y = 0; Y < m; Y++) for (let X = 0; X < m; X++) for (let z = 0; z < c; z++) { const q = (Y * m + X) * c + z, k = loc[q]; y[((Y * 2 + (k >> 1)) * w + X * 2 + (k & 1)) * c + z] = x[q]; } }
    T.set(r, y); for (const i of [a, ...('aun'.includes(tip) ? [o[6]] : [])]) if (M.uz.get(i) === n) T.delete(i);
    if (respira && Date.now() - t > 40) { await respira(); t = Date.now(); }
  }
  return T.get(M.out);
}
const canale = (M, i) => (M.can ??= new Map([[M.in, 4], ...M.ops.map((o) => [o[2], o[5]])])).get(i);

let model = null;
export const incarcaModel = () => (model ??= fetch(URL_MODEL).then((r) => { if (!r.ok) throw new Error('model păr ' + r.status); return r.arrayBuffer(); }).then(citeste).catch((e) => { model = null; throw e; }));
