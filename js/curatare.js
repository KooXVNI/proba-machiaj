import { precizie } from './motor.js?v=12';
// Repararea pozelor făcute în lumină slabă sau comprimate prea tare.
// Imaginea e desfăcută pe 5 niveluri de detaliu. La fiecare nivel se măsoară cât e
// zgomot și se scoate doar atât; marginile adevărate depășesc pragul și rămân.
const NIV = 5, MARG = 64, DALA = 896;
const NUCLEU = [1 / 16, 1 / 4, 3 / 8, 1 / 4, 1 / 16];

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a,0.,1.); }`;
const CAP = `#version 300 es
precision highp float; precision highp int; out vec4 o;
vec4 ia(sampler2D t, ivec2 p){ ivec2 s = textureSize(t,0); return texelFetch(t, clamp(p, ivec2(0), s-1), 0); }
`;
const FS = {
  // pătrățelele de 8x8 din JPEG: netezește treapta dintre blocuri, dacă e mică
  intrare: CAP + `uniform sampler2D uT; uniform ivec2 uOff, uFaza; uniform float uBloc;
  vec3 ycc(vec3 c){ float y = dot(c, vec3(.299,.587,.114)); return vec3(y, (c.b-y)*.564, (c.r-y)*.713); }
  vec3 L(ivec2 p){ return ycc(ia(uT,p).rgb); }
  vec3 treapta(ivec2 p, ivec2 d, int k){            // k = locul în bloc, 0..7
    int n = k<4 ? k : 7-k; int s = k<4 ? 1 : -1;     // distanța până la margine
    ivec2 a = p - d*s*n, b = a - d*s;                // vecinii de o parte și de alta
    vec3 st = L(b)-L(a), g = .5*((L(a)-L(a+d*s)) + (L(b-d*s)-L(b)));
    vec3 t = st - g; vec3 lim = vec3(uBloc, uBloc*1.4, uBloc*1.4);
    vec3 w = 1.-smoothstep(lim*.7, lim*1.6, abs(t)); return t*w*(.5-.125*float(n)); }
  void main(){ ivec2 p = ivec2(gl_FragCoord.xy), g = p+uOff; vec3 c = L(p);
    if(uBloc>0.){ c += treapta(p, ivec2(1,0), (g.x+8-uFaza.x)&7) + treapta(p, ivec2(0,1), (g.y+8-uFaza.y)&7); }
    o = vec4(c,1.); }`,
  // nivelul următor, mai neted, fără să treacă peste margini
  neted: CAP + `uniform sampler2D uT; uniform int uPas; uniform vec3 uS; uniform vec4 uL;
  float fl(float y){ float x = clamp(y,0.,1.)*4.-.5; return x<0.?uL.x : x<1.?mix(uL.x,uL.y,x) : x<2.?mix(uL.y,uL.z,x-1.) : x<3.?mix(uL.z,uL.w,x-2.) : uL.w; }
  void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec3 c = ia(uT,p).rgb, s = vec3(0.), w = vec3(0.);
    if(uPas<4){ vec3 z = vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) z += ia(uT,p+ivec2(x,y)*uPas).rgb*((x==0?2.:1.)*(y==0?2.:1.)/16.); c = mix(c,z,.75); }   // un punct rătăcit nu se mai apără singur
    float h[3] = float[3](.375,.25,.0625);
    float f = fl(c.r); vec3 q = 1./(2.*pow(uS*f*vec3(3.6,3.2,3.2)+vec3(.010,.006,.006), vec3(2.)));
    for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec3 e = ia(uT, p+ivec2(x,y)*uPas).rgb, d = e-c; float k = h[abs(x)]*h[abs(y)];
      float gy = d.r*d.r*q.r, gc = d.g*d.g*q.g + d.b*d.b*q.b; vec3 g = k*exp(-vec3(gy+gc*.35, gc+gy*.25, gc+gy*.25)); s += e*g; w += g; }
    vec3 z0 = ia(uT,p).rgb; o = vec4((s+z0*1e-4)/(w+1e-4),1.); }`,
  // detaliul nivelului = diferența; rămâne doar ce trece de zgomotul măsurat
  aduna: CAP + `uniform sampler2D uA,uB,uAcc; uniform vec3 uS,uK; uniform vec4 uL; uniform int uPas;
  float fl(float y){ float x = clamp(y,0.,1.)*4.-.5; return x<0.?uL.x : x<1.?mix(uL.x,uL.y,x) : x<2.?mix(uL.y,uL.z,x-1.) : x<3.?mix(uL.z,uL.w,x-2.) : uL.w; }
  void main(){ ivec2 p = ivec2(gl_FragCoord.xy); vec3 E = vec3(0.); float w=0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 q = p+ivec2(x,y)*uPas; vec3 d = ia(uA,q).rgb-ia(uB,q).rgb; float k = 1.; E += d*d*k; w += k; }
    E /= w; vec3 d = ia(uA,p).rgb-ia(uB,p).rgb, n = uS*fl(ia(uB,p).r); vec3 N = n*n*uK;
    o = vec4(ia(uAcc,p).rgb + d*max(vec3(0.), E-N)/max(E,vec3(1e-9)), 1.); }`,
  iesire: CAP + `uniform sampler2D uC,uAcc; uniform float uH;
  void main(){ ivec2 p = ivec2(int(gl_FragCoord.x), int(uH)-1-int(gl_FragCoord.y)); vec3 y = ia(uC,p).rgb+ia(uAcc,p).rgb, z = vec3(0.); float a=9., b2=-9.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 e = ia(uC,p+ivec2(i,j)).rgb+ia(uAcc,p+ivec2(i,j)).rgb; z += e*((i==0?2.:1.)*(j==0?2.:1.)/16.); a = min(a,e.r); b2 = max(b2,e.r); }
    y = mix(y, z, .6*smoothstep(.05,.16,b2-a));                 // margini fără zimți
    float b = y.r+y.g/.564, r = y.r+y.b/.713, g = (y.r-.299*r-.114*b)/.587; o = vec4(clamp(vec3(r,g,b),0.,1.),1.); }`,
};

const mediana = (a) => { a.sort(); return a[a.length >> 1]; };

// Măsoară zgomotul (pe niveluri și pe zone de lumină) și pătrățelele de compresie
export function masoara(src) {
  const W = src.width, H = src.height, T = Math.min(176, W, H), I = 40, ctx = src.getContext('2d', { willReadFrequently: true }), dale = [];
  const nx = Math.min(6, Math.max(1, Math.floor(W / T))), ny = Math.min(6, Math.max(1, Math.floor(H / T)));
  const bx = new Float64Array(8), by = new Float64Array(8); let nb = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x0 = Math.round((W - T) * (nx > 1 ? i / (nx - 1) : 0.5)), y0 = Math.round((H - T) * (ny > 1 ? j / (ny - 1) : 0.5)), d = ctx.getImageData(x0, y0, T, T).data;
    const c = [0, 1, 2].map(() => new Float32Array(T * T)); let my = 0;
    for (let k = 0; k < T * T; k++) { const r = d[k * 4] / 255, g = d[k * 4 + 1] / 255, b = d[k * 4 + 2] / 255, y = r * 0.299 + g * 0.587 + b * 0.114; c[0][k] = y; c[1][k] = (b - y) * 0.564; c[2][k] = (r - y) * 0.713; my += y; }
    my /= T * T;
    const Y = c[0]; nb++;                                                        // trepte pe coloane și rânduri, după poziția în bloc
    for (let y = 2; y < T - 2; y += 3) for (let x = 2; x < T - 2; x++) { const q = y * T + x; bx[(x0 + x) & 7] += Math.min(0.03, Math.abs(Y[q - 2] - 3 * Y[q - 1] + 3 * Y[q] - Y[q + 1])); const s = x * T + y; by[(y0 + x) & 7] += Math.min(0.03, Math.abs(Y[s - 2 * T] - 3 * Y[s - T] + 3 * Y[s] - Y[s + T])); }
    if (my < 0.03 || my > 0.95) continue;
    const sg = [];
    let cur = c;
    for (let n = 0; n < NIV; n++) {
      const pas = 1 << n, urm = cur.map((A) => {
        const t = new Float32Array(T * T), o = new Float32Array(T * T);
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += A[y * T + Math.min(T - 1, Math.max(0, x + k * pas))] * NUCLEU[k + 2]; t[y * T + x] = s; }
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let k = -2; k <= 2; k++) s += t[Math.min(T - 1, Math.max(0, y + k * pas)) * T + x] * NUCLEU[k + 2]; o[y * T + x] = s; }
        return o;
      });
      sg.push(cur.map((A, q) => { const v = [], m = T > 2 * I + 20 ? I : 4; for (let y = m; y < T - m; y += 2) for (let x = m; x < T - m; x += 2) v.push(Math.abs(A[y * T + x] - urm[q][y * T + x])); return mediana(Float32Array.from(v)) / 0.6745; }));
      cur = urm;
    }
    dale.push({ my, sg });
  }
  if (!dale.length) return { zgomot: 0, sig: [], lum: [1, 1, 1, 1], bloc: 0, faza: [0, 0] };
  const cuant = (a, q) => { const b = Float32Array.from(a).sort(); return b[Math.min(b.length - 1, (b.length * q) | 0)]; };
  // dalele cele mai netede arată zgomotul; celelalte conțin și detalii adevărate
  const sig = Array.from({ length: NIV }, (_, n) => [0, 1, 2].map((q) => cuant(dale.map((d) => d.sg[n][q]), 0.3)));
  // zgomotul adevărat scade de la un nivel la altul; ce trece de limită e desenul pozei, nu zgomot
  const lim = [[9, 1.1, 0.55, 0.45, 0.4], [9, 2.4, 1.15, 0.5, 0.35]];
  for (let n = 1; n < NIV; n++) for (const q of [0, 1, 2]) sig[n][q] = Math.min(sig[n][q], sig[n - 1][q] * lim[q ? 1 : 0][n]);
  const tot = (d) => d.sg[0][0] + d.sg[1][0], g = Math.max(1e-5, cuant(dale.map(tot), 0.3));
  let lumi = [0, 1, 2, 3].map((k) => { const a = dale.filter((d) => Math.min(3, (d.my * 4) | 0) === k).map(tot); return a.length >= 2 ? Math.min(2.2, Math.max(0.5, cuant(a, 0.3) / g)) : 0; });
  lumi = lumi.map((v, k) => v || lumi.map((x, i) => [Math.abs(i - k), x]).filter((x) => x[1]).sort((a, b) => a[0] - b[0])[0]?.[1] || 1);
  const faza = (b) => { const m = [...b], v = Math.max(...m), i = m.indexOf(v), r = m.filter((_, k) => k !== i), med = r.reduce((s, x) => s + x, 0) / 7; return { i, r: v / Math.max(1e-6, med) }; };
  const fx = faza(bx), fy = faza(by), r = Math.min(fx.r, fy.r), bloc = r > 1.3 ? Math.min(0.06, 0.012 + (r - 1.3) * 0.05) : 0;
  if (bloc) for (const n of [1, 2, 3]) for (const q of [1, 2]) sig[n][q] = Math.max(sig[n][q], bloc * 0.07);   // pete de culoare lăsate de compresie
  return { sig, lum: lumi, zgomot: Math.hypot(sig[0][0], sig[1][0], sig[2][0]), culoare: Math.hypot(sig[1][1], sig[2][1], sig[3][1], sig[1][2], sig[2][2], sig[3][2]), bloc, faza: [fx.i, fy.i], raport: r };
}

// Rezultat la mărimea pozei, pe bucăți, ca să încapă în memoria telefonului
export async function curata(src, m) {
  const W = src.width, H = src.height, out = document.createElement('canvas'); out.width = W; out.height = H; const ox = out.getContext('2d');
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('fara-webgl');
  if (!precizie(gl)) throw new Error('fara-precizie');
  const P = {}; for (const k in FS) {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS[k]]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); P[k] = p;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const fbo = gl.createFramebuffer(), t2 = document.createElement('canvas'), x2 = t2.getContext('2d'); let tx = {}, dim = '';
  const tex = (w, h, f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, f ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; };
  const trece = (k, d, t, u) => {
    const p = P[k]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, d ? fbo : null); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, d, 0);
    let i = 0; for (const n in t) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t[n]); gl.uniform1i(gl.getUniformLocation(p, n), i++); }
    for (const n in u) { const l = gl.getUniformLocation(p, n), [f, v] = u[n]; gl['uniform' + f](l, v); } gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const K = [2.4, 2.0, 1.5, 1.0, 0.8], KC = [3.6, 3.2, 2.6, 1.8, 1.2];
  try {
    for (let y = 0; y < H; y += DALA) for (let x = 0; x < W; x += DALA) {
      const x0 = Math.max(0, x - MARG), y0 = Math.max(0, y - MARG), x1 = Math.min(W, x + DALA + MARG), y1 = Math.min(H, y + DALA + MARG), w = x1 - x0, h = y1 - y0;
      if (dim !== w + 'x' + h) { for (const k in tx) gl.deleteTexture(tx[k]); dim = w + 'x' + h; cv.width = w; cv.height = h; t2.width = w; t2.height = h; tx = { s: tex(w, h), a: tex(w, h, 1), b: tex(w, h, 1), p: tex(w, h, 1), q: tex(w, h, 1) }; gl.viewport(0, 0, w, h); }
      x2.drawImage(src, -x0, -y0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.s); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, t2);
      let { a, b, p, q } = tx; const lum = ['4fv', m.lum];
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      trece('intrare', a, { uT: tx.s }, { uOff: ['2iv', [x0, y0]], uFaza: ['2iv', m.faza], uBloc: ['1f', m.bloc] });
      for (let n = 0; n < NIV; n++) {
        const s = ['3fv', m.sig[n]], pas = ['1i', 1 << n];
        trece('neted', b, { uT: a }, { uPas: pas, uS: s, uL: lum });
        trece('aduna', q, { uA: a, uB: b, uAcc: p }, { uPas: pas, uS: s, uL: lum, uK: ['3fv', [K[n], KC[n], KC[n]]] });
        [a, b] = [b, a]; [p, q] = [q, p];
      }
      trece('iesire', null, { uC: a, uAcc: p }, { uH: ['1f', h] });
      const lw = Math.min(DALA, W - x), lh = Math.min(DALA, H - y); ox.drawImage(cv, x - x0, y - y0, lw, lh, x, y, lw, lh);
      await new Promise((r) => setTimeout(r));                                   // lasă pagina să răspundă între bucăți
    }
    if (gl.isContextLost()) throw new Error('memorie');
  } finally { gl.getExtension('WEBGL_lose_context')?.loseContext(); cv.width = cv.height = 1; }
  return out;
}

// Ce valori să pună „Repară automat”, după ce a măsurat
export function propune(m) {
  const t = Math.min(1, Math.max(0, (m.zgomot - 0.007) / 0.022, 0.8 * (m.culoare - 0.005) / 0.012, m.bloc > 0 ? 0.25 + m.bloc * 5 : 0));
  if (t < 0.12) return null;                                    // poza bună rămâne cum e
  return { curat: Math.round(55 + 33 * t), clar: Math.round(10 + 14 * t), graunte: Math.round(6 + 30 * t) };
}
