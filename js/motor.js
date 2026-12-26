// Motorul de randare (WebGL2). Poza originală nu se modifică: fiecare strat se
// aplică peste ea la fiecare redesenare, după valorile din slidere.

const VS = `#version 300 es
in vec2 a; out vec2 v; uniform float uFlip;
void main(){ v = a*.5+.5; if(uFlip>.5) v.y = 1.-v.y; gl_Position = vec4(a,0.,1.); }`;

const CAP = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
float lum(vec3 c){ return dot(c, vec3(.299,.587,.114)); }
`;

const FS = {
  copie: CAP + `uniform sampler2D uT; void main(){ o = texture(uT, v); }`,

  blur: CAP + `uniform sampler2D uT; uniform vec2 uDir; uniform float uS;
  void main(){ vec4 s = texture(uT,v); float w = 1.;
    for(int i=1;i<=12;i++){ float x=float(i); float g=exp(-x*x/(2.*uS*uS)); if(g<.003) break;
      s += (texture(uT,v+uDir*x)+texture(uT,v-uDir*x))*g; w += 2.*g; }
    o = s/w; }`,

  // forma difuză x limita x corecturile făcute cu pensula (R = adăugat, G = șters)
  masca: CAP + `uniform sampler2D uT,uClip,uPaint; uniform float uClipOn,uPaintOn,uAdd;
  void main(){ float m = texture(uT,v).r; m *= mix(1., texture(uClip,v).r, uClipOn);
    if(uPaintOn>.5){ vec4 p = texture(uPaint,v); m = clamp(m*(1.-p.g) + p.r*uAdd, 0., 1.); }
    o = vec4(m); }`,

  // pielea: ovalul feței, mai puțin părul sau ramele căzute peste ea
  piele: CAP + `uniform sampler2D uT,uPoza; uniform vec3 uTen;
  vec2 cr(vec3 c){ float l=lum(c); return vec2(c.r-l, c.b-l)/max(l,.08); }
  void main(){ float m = texture(uT,v).r; vec3 c = texture(uPoza,v).rgb;
    float d = distance(cr(c), cr(uTen)); float l = lum(c)/max(lum(uTen),.05);
    float k = (1.-smoothstep(.45,.85,d)) * smoothstep(.16,.38,l);
    o = vec4(m*k); }`,

  // aduce o mască mică la rezoluția pozei, urmând marginile reale din imagine
  rafinare: CAP + `uniform sampler2D uT,uPoza; uniform vec2 uPas;
  void main(){ vec3 c = texture(uPoza,v).rgb; float s=0., w=0.;
    for(int y=-4;y<=4;y++) for(int x=-4;x<=4;x++){ vec2 q = v+vec2(x,y)*uPas; vec3 e = texture(uPoza,q).rgb-c;
      float g = exp(-float(x*x+y*y)/14. - dot(e,e)*55.); s += texture(uT,q).r*g; w += g; }
    o = vec4(smoothstep(.12,.88,s/w)); }`,

  fundalPre: CAP + `uniform sampler2D uT,uMask; void main(){ float p = 1.-texture(uMask,v).r; p*=p; o = vec4(texture(uT,v).rgb*p, p); }`,

  strat: CAP + `uniform sampler2D uSrc,uMask,uBlur; uniform int uMod; uniform vec3 uCol; uniform float uK,uA,uB,uRef; uniform vec2 uDim;
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float sclipici(){ vec2 g = floor(v*uDim/max(1.,uDim.x/900.)); float h = hash(g); return smoothstep(.9,1.,h); }
  void main(){
    vec3 c = texture(uSrc,v).rgb; float m = texture(uMask,v).r; float L = lum(c); float r = L/max(uRef,.04); vec3 t = c;
    if(uMod==0){            // pigment: ruj, blush, fard. Păstrează umbrele și textura.
      t = uCol*pow(clamp(r,.1,2.4), uA); t += vec3(max(0.,r-1.35)*.22*uRef);
      t += uB*sclipici()*vec3(1.,.96,.9)*.5*clamp(r,.3,1.3);
      t = mix(c, clamp(t,0.,1.), m*uK);
    } else if(uMod==1){     // contur: umbră caldă
      t = c*mix(vec3(1.), uCol, m*uK);
    } else if(uMod==2){     // iluminator
      float g = m*uK*(.25+.75*clamp(r,0.,1.3)); t = c + (1.-c)*uCol*g*.62; t += uB*sclipici()*m*uK*.35*uCol;
    } else if(uMod==3){     // fond de ten
      vec3 b = texture(uBlur,v).rgb; float d = L/max(lum(b),.03); d = pow(clamp(d,.4,1.8), mix(1.,.5,uK));
      vec3 e = b*d; t = mix(c, e, m*uK*.85); vec3 n = uCol*clamp(lum(t)/max(uRef,.04),0.,1.7); t = mix(t, clamp(n,0.,1.), m*uA*.8);
    } else if(uMod==4){     // anticearcăn
      vec3 n = uCol*(.45+.55*clamp(r,.3,1.3)); t = mix(c, max(c,n), m*uK*.8);
    } else if(uMod==5){     // tuș, gene
      t = mix(c, uCol*(.8+.35*L), m*uK);
    } else if(uMod==6){     // sprâncene
      t = mix(c, uCol*mix(1., clamp(r,.35,2.), .75), m*uK);
    } else if(uMod==7){     // lentile
      float k = smoothstep(.55,.8,L); t = mix(c, clamp(uCol*(.22+1.7*L),0.,1.), m*uK*(1.-k));
    } else if(uMod==8){     // păr
      float l2 = pow(max(L,.001), mix(1.,.42,uA)); vec3 n = uCol*l2/max(lum(uCol),.06);
      n = mix(n, vec3(l2), smoothstep(.55,1.,l2)*.6); n += uB*.35*smoothstep(1.1,2.4,r)*(1.-n);
      t = mix(c, clamp(n,0.,1.), m*uK);
    } else if(uMod==9){     // luciu pe buze
      t = c + (1.-c)*m*uK*(.22+.5*smoothstep(1.,1.8,r));
    }
    o = vec4(t,1.); }`,

  final: CAP + `uniform sampler2D uSrc,uMask,uFundal; uniform float uLum,uCon,uCald,uSat,uUmb,uTipF; uniform vec3 uF1,uF2;
  void main(){ vec3 c = texture(uSrc,v).rgb;
    if(uTipF>.5){ float p = texture(uMask,v).r; vec3 f;
      if(uTipF<1.5){ vec4 b = texture(uFundal,v); f = b.a>.004 ? b.rgb/b.a : c; } else f = mix(uF1,uF2,v.y);
      c = mix(f,c,p); }
    c *= pow(2., uLum);
    float L = lum(c); c += uUmb*.35*(1.-smoothstep(0.,.55,L))*c*(1.4-L);
    c = (c-.5)*(1.+uCon)+.5;
    c *= vec3(1.+.14*uCald, 1.+.01*uCald, 1.-.16*uCald);
    L = lum(c); c = mix(vec3(L), c, 1.+uSat);
    o = vec4(clamp(c,0.,1.),1.); }`,

  ecran: CAP + `uniform sampler2D uT,uPoza; uniform float uTaie; void main(){ o = vec4((v.x<uTaie ? texture(uPoza,v) : texture(uT,v)).rgb,1.); }`,
};

export const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

export class Motor {
  constructor(canvas, { fin = true } = {}) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('fara-webgl');
    this.fin = fin && !!gl.getExtension('EXT_color_buffer_float') ;
    gl.getExtension('OES_texture_float_linear');
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.prog = {};
    for (const k in FS) this.prog[k] = this.#program(VS, FS[k]);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.fbo = gl.createFramebuffer();
    this.tex = {};
    this.panza = document.createElement('canvas'); this.ctx = this.panza.getContext('2d', { willReadFrequently: false });
  }

  #program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const f = gl.getActiveUniform(p, i); u[f.name] = { l: gl.getUniformLocation(p, f.name), t: f.type }; }
    return { p, u };
  }

  // textură goală, refolosită dacă are deja mărimea cerută
  t(nume, w, h, fel = 'r8') {
    const gl = this.gl; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    let x = this.tex[nume];
    if (x && x.w === w && x.h === h && x.fel === fel) return x;
    if (x) gl.deleteTexture(x.id);
    x = this.tex[nume] = { id: gl.createTexture(), w, h, fel };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.id);
    const f = { r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], rgba: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], fin: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] }[fel];
    gl.texImage2D(gl.TEXTURE_2D, 0, f[0], w, h, 0, f[1], f[2], null);
    this.#param(); return x;
  }
  #param() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  urca(nume, sursa, fel = 'rgba') {
    const gl = this.gl, x = this.t(nume, sursa.width, sursa.height, fel);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.id);
    if (sursa.data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, x.w, x.h, gl.RED, gl.UNSIGNED_BYTE, sursa.data);
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, sursa);
    return x;
  }

  // rulează un program către o textură (sau ecran, dacă dest e null)
  trece(prog, dest, tx, un = {}) {
    const gl = this.gl, { p, u } = this.prog[prog];
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest ? this.fbo : null);
    if (dest) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dest.id, 0);
    gl.viewport(0, 0, dest ? dest.w : this.canvas.width, dest ? dest.h : this.canvas.height);
    let i = 0;
    for (const k in tx) { if (!u[k] || !tx[k]) continue; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[k].id); gl.uniform1i(u[k].l, i++); }
    un = { uFlip: dest ? 0 : 1, ...un };
    for (const k in un) {
      if (!u[k]) continue; const x = un[k], l = u[k].l;
      if (u[k].t === gl.INT) gl.uniform1i(l, x);
      else if (Array.isArray(x)) (x.length === 3 ? gl.uniform3fv(l, x) : gl.uniform2fv(l, x));
      else gl.uniform1f(l, x);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  blur(sursa, nume, w, h, sigma, fel) {
    const a = this.t(nume + '_a', w, h, fel), b = this.t(nume, w, h, fel);
    this.trece('blur', a, { uT: sursa }, { uDir: [1 / a.w, 0], uS: Math.max(0.3, sigma) });
    this.trece('blur', b, { uT: a }, { uDir: [0, 1 / a.h], uS: Math.max(0.3, sigma) });
    return b;
  }

  poza(sursa, w, h, limMasca = 2048) {
    this.canvas.width = this.W = w; this.canvas.height = this.H = h;
    const k = Math.min(1, limMasca / Math.max(w, h));
    this.mW = Math.round(w * k); this.mH = Math.round(h * k);
    this.panza.width = w; this.panza.height = h;
    this.ctx.imageSmoothingQuality = 'high'; this.ctx.drawImage(sursa, 0, 0, w, h);
    this.pozaT = this.urca('poza', this.panza);
  }

  // forma (desenată în 2D, coordonate 0..1 x mărime) -> mască difuză
  masca(nume, deseneaza, sigmaPx, { clip = null, pensula = null, adauga = 1 } = {}) {
    const s = Math.max(0, sigmaPx) * this.mW / this.W, q = Math.min(1, 4 / Math.max(s, 0.01));
    const w = Math.max(8, Math.round(this.mW * q)), h = Math.max(8, Math.round(this.mH * q));
    if (this.panza.width !== w || this.panza.height !== h) { this.panza.width = w; this.panza.height = h; }
    const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    deseneaza(c, w, h);
    const f = this.urca('forma', this.panza);
    const b = s > 0.35 ? this.blur(f, 'difuz', w, h, s * q, 'r8') : f;
    this.trece('masca', this.t('m_' + nume, this.mW, this.mH), { uT: b, uClip: clip, uPaint: pensula }, { uClipOn: clip ? 1 : 0, uPaintOn: pensula ? 1 : 0, uAdd: adauga });
  }

  mascaDate(nume, date, { pensula = null, raza = 1 } = {}) {
    const f = this.urca('brut_' + nume, date, 'r8'), r = this.t('raf_' + nume, this.mW, this.mH);
    this.trece('rafinare', r, { uT: f, uPoza: this.pozaT }, { uPas: [raza / date.width / 2, raza / date.height / 2] });
    this.trece('masca', this.t('m_' + nume, this.mW, this.mH), { uT: r, uPaint: pensula }, { uClipOn: 0, uPaintOn: pensula ? 1 : 0, uAdd: 1 });
  }

  pieleT(deseneaza, ten, sigmaPx) {
    this.masca('oval', deseneaza, sigmaPx);
    const x = this.t('piele0', this.mW, this.mH);
    this.trece('piele', x, { uT: this.tex.m_oval, uPoza: this.pozaT }, { uTen: ten });
    this.piele = this.blur(x, 'piele', this.mW, this.mH, Math.max(1, sigmaPx * 0.35), 'r8');
  }

  pozaDifuza(sigmaPx) {
    const q = Math.min(1, 4 / Math.max(1, sigmaPx));
    this.difuzaT = this.blur(this.pozaT, 'pozaDif', this.W * q, this.H * q, sigmaPx * q, 'rgba');
  }

  fundalDifuz(sigmaPx) {
    const q = Math.min(0.5, 5 / Math.max(1, sigmaPx)), w = this.W * q, h = this.H * q;
    const a = this.t('fpre', w, h, 'rgba'); this.trece('fundalPre', a, { uT: this.pozaT, uMask: this.tex.m_fundal });
    this.fundalT = this.blur(a, 'fdif', w, h, sigmaPx * q, this.fin ? 'fin' : 'rgba');
  }

  // straturi: [{masca, mod, col, k, a, b, ref}]
  deseneaza(straturi, fin, taie = -1) {
    const fel = this.fin ? 'fin' : 'rgba', gl = this.gl;
    let src = this.pozaT, i = 0; const pp = [this.t('pp0', this.W, this.H, fel), this.t('pp1', this.W, this.H, fel)];
    for (const s of straturi) {
      const m = this.tex['m_' + s.masca]; if (!m || (s.k <= 0 && !(s.a > 0 && s.mod === 3))) continue;
      const d = pp[i]; i ^= 1;
      this.trece('strat', d, { uSrc: src, uMask: m, uBlur: this.difuzaT }, { uMod: s.mod, uCol: s.col || [0, 0, 0], uK: s.k, uA: s.a || 0, uB: s.b || 0, uRef: s.ref || 0.5, uDim: [this.W, this.H] });
      src = d;
    }
    const d = pp[i];
    const areF = fin.tipF > 0 && this.tex.m_fundal && (fin.tipF > 1 || this.fundalT);
    this.trece('final', d, { uSrc: src, uMask: this.tex.m_fundal, uFundal: this.fundalT }, { uLum: fin.lum, uCon: fin.con, uCald: fin.cald, uSat: fin.sat, uUmb: fin.umb, uTipF: areF ? fin.tipF : 0, uF1: fin.f1, uF2: fin.f2 });
    this.trece('ecran', null, { uT: d, uPoza: this.pozaT }, { uTaie: taie });
    if (gl.getError() === gl.OUT_OF_MEMORY || gl.isContextLost()) throw new Error('memorie');
  }

  inchide() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.width = this.canvas.height = 1; }
}
