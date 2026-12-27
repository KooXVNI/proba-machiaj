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
  masca: CAP + `uniform sampler2D uT,uClip,uPaint; uniform float uClipOn,uPaintOn,uAdd,uG;
  void main(){ float a = texture(uT,v).r, m = uG < 0. ? (1.-exp(uG*a))*.94 : min(1., a*uG); m *= mix(1., texture(uClip,v).r, uClipOn);
    if(uPaintOn>.5){ vec4 p = texture(uPaint,v); m = clamp(m*(1.-p.g) + p.r*uAdd, 0., 1.); }
    o = vec4(m); }`,

  maxim: CAP + `uniform sampler2D uT,uB; void main(){ o = max(texture(uT,v), texture(uB,v)); }`,

  // pielea: ovalul feței, mai puțin părul sau ramele căzute peste ea
  piele: CAP + `uniform sampler2D uT,uPoza; uniform sampler2D uParti; uniform vec3 uTen; uniform float uSticla,uAre;
  vec2 cr(vec3 c){ float l=lum(c); return vec2(c.r-l, c.b-l)/max(l,.08); }
  void main(){ float m = texture(uT,v).r; vec3 c = texture(uPoza,v).rgb;
    float d = distance(cr(c), cr(uTen)); float l = lum(c)/max(lum(uTen),.05);
    float k = (1.-smoothstep(.45,.85,d)) * smoothstep(.16,.38,l);
    float refl = smoothstep(1.02,1.25,c.b/max(max(c.r,c.g),.02))*smoothstep(.2,.4,l);
    k = max(k, uSticla*refl);                                                 // pleoapa sub reflexia ochelarilor
    if(uAre>.5) k = texture(uParti,v).r*smoothstep(.1,.26,l)*(1.-(1.-uSticla)*.8*refl);   // rețeaua știe ce e față; culoarea nu mai decide
    o = vec4(m*k); }`,

  // poza reparată: amestec cu originalul, claritate doar pe detalii, grăunte fin
  baza: CAP + `uniform sampler2D uT,uCurat,uDif; uniform float uK,uClar,uGr; uniform vec2 uDim;
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float zg(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec3 q0 = texture(uT,v).rgb, q1 = texture(uCurat,v).rgb; float y0 = lum(q0), y1 = lum(q1);
    vec3 c = mix(q0-y0, q1-y1, min(1.,uK*1.25)) + mix(y0, y1, uK);      // culoarea se curăță mai tare decât textura
    vec3 b = texture(uDif,v).rgb; float d = lum(c)-lum(b);
    float w = smoothstep(.006,.03,abs(d)); d = d*w*uClar*1.5; d = d/(1.+abs(d)*6.); c += d;
    float L = lum(c); vec2 g = v*uDim/max(1.,uDim.x/1500.); float n = (zg(g*.8)-.5)*1.1+(zg(g*.34+31.)-.5)*.9+(hash(floor(g)+7.)-.5)*.35;
    c += n*uGr*.11*(.35+.65*smoothstep(0.,.35,L)*(1.-smoothstep(.7,1.,L))); o = vec4(clamp(c,0.,1.),1.); }`,

  // aduce o mască mică la rezoluția pozei, urmând marginile reale din imagine
  rafinare: CAP + `uniform sampler2D uT,uPoza; uniform vec2 uPas;
  void main(){ vec3 c = texture(uPoza,v).rgb; float s=0., w=0.;
    for(int y=-4;y<=4;y++) for(int x=-4;x<=4;x++){ vec2 q = v+vec2(x,y)*uPas; vec3 e = texture(uPoza,q).rgb-c;
      float g = exp(-float(x*x+y*y)/14. - dot(e,e)*55.); s += texture(uT,q).r*g; w += g; }
    o = vec4(smoothstep(.12,.88,s/w)); }`,

  fundalPre: CAP + `uniform sampler2D uT,uMask; void main(){ float p = 1.-texture(uMask,v).r; p*=p; o = vec4(texture(uT,v).rgb*p, p); }`,

  // prinde marginea reală a buzelor și lasă dinții și luciul neacoperiți
  buze: CAP + `uniform sampler2D uT,uPoza; uniform vec2 uPas; uniform float uRef;
  void main(){ vec3 c = texture(uPoza,v).rgb; float s=0., w=0., m0 = texture(uT,v).r;
    for(int y=-3;y<=3;y++) for(int x=-3;x<=3;x++){ vec2 q = v+vec2(x,y)*uPas; vec3 e = texture(uPoza,q).rgb-c;
      float g = exp(-float(x*x+y*y)/9. - dot(e,e)*70.); s += texture(uT,q).r*g; w += g; }
    float m = mix(m0, smoothstep(.15,.85,s/w), .7)*smoothstep(0.,.12,max(m0,s/w));
    float M = max(c.r,max(c.g,c.b)), sat = (M-min(c.r,min(c.g,c.b)))/max(M,.05);
    float dinte = (1.-smoothstep(.16,.3,sat))*smoothstep(1.15,1.5,lum(c)/max(uRef,.05));
    o = vec4(m*(1.-dinte)); }`,

  // Culorile se amestecă în lumină liniară. Pigmentul e un filtru peste piele (raport
  // țintă / culoarea zonei), deci porii, umbrele și nuanțele pielii rămân vizibile.
  strat: CAP + `uniform sampler2D uSrc,uMask,uBlur; uniform int uMod; uniform vec3 uCol,uRef; uniform float uK,uA,uB,uC,uNegru; uniform vec2 uDim;
  vec3 lin(vec3 c){ return pow(max(c,0.),vec3(2.2)); }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float sclipici(){ float g = max(1.,uDim.x/1100.); vec2 q = v*uDim/g; vec2 i=floor(q), f=fract(q)-.5; float h = hash(i); return smoothstep(.93,1.,h)*smoothstep(.5,.1,length(f)); }
  void main(){
    vec3 s = texture(uSrc,v).rgb, C = lin(s), t = C; float m = texture(uMask,v).r, l = lum(C), lr = max(lum(uRef),.004), r = l/lr;
    vec3 R = clamp(uCol/max(uRef,vec3(.004)), vec3(.06), vec3(3.));
    if(uMod==0){            // pigment: ruj, blush, fard. uA = cât din luciul natural rămâne, uC = mat
      float sp = smoothstep(1.5,3.,r)*uA, d = m*uK*(1.-.7*sp);
      t = C*pow(R, vec3(d));
      t = mix(t, uCol*pow(clamp(r,.05,4.),.72), d*uC);
      t += uB*sclipici()*m*vec3(1.,.95,.86)*clamp(l,0.,.6)*1.6;
    } else if(uMod==1){     // contur: umbră, nu vopsea
      t = C*pow(uCol, vec3(m*uK));
    } else if(uMod==2){     // iluminator: întărește lumina care există deja
      float g = m*uK*(.3+.7*smoothstep(.55,1.5,r)); t = C*(1.+g*uCol*1.05) + uCol*g*.035; t += uB*sclipici()*m*uK*uCol*clamp(l,0.,.6)*1.2;
    } else if(uMod==3){     // fond de ten: uniformizează petele, păstrează porii
      vec3 b = lin(texture(uBlur,v).rgb); float lb = max(lum(b),.004), d = l/lb;
      float pas = smoothstep(.42,.78,d); float e = d<1. ? 1.-(1.-d)*(1.-.42*uK) : 1.+(d-1.)*(1.-.3*uK);
      vec3 jos = mix(b, uRef*lb/lr, .55*uK); vec3 n = jos*e*mix(vec3(1.), clamp(C/max(b*d,vec3(.003)),.7,1.4), .75);
      t = mix(C, n, m*pas*min(1.,uK*1.4)); t *= pow(R, vec3(m*uA*mix(.35,1.,pas)));
    } else if(uMod==4){     // anticearcăn: ridică doar umbra largă
      vec3 b = lin(texture(uBlur,v).rgb); float lb = max(lum(b),.004), g = clamp(lr*.97/lb-1.,0.,.9)*m*uK;
      t = C*(1.+g); vec3 cr = uRef/lr*lum(t); t = mix(t, cr*mix(vec3(1.),clamp(C/max(b*l/lb,vec3(.003)),.7,1.4),.8), m*uK*.35);
    } else if(uMod==5){     // tuș, gene: la fel de închis ca cel mai închis ton din poză
      vec3 n = (uCol*.9 + uNegru*.6)*(.85+.6*min(l,.5)); float ln = lum(n);
      float peste = ln<.12 ? smoothstep(ln*.9, ln*1.5+.004, l) : 1.;       // un tuș închis nu deschide niciodată ce e sub el (păr, fundal)
      float sticla = max(0., C.b - max(C.r, C.g)*1.12);                      // reflexia ochelarilor stă peste gene, nu sub ele
      n = min(n + sticla*vec3(.27,.34,.7), max(C, n));
      // lumina din jur se scurge puțin peste ele, iar grăuntele pozei continuă și pe machiaj
      n = mix(n, lum(n)*clamp(C/max(l,.003),.45,1.8), .55); n += C*.035; vec2 px = 1./uDim; vec3 g = s - .25*(texture(uSrc,v+vec2(px.x,0.)).rgb+texture(uSrc,v-vec2(px.x,0.)).rgb+texture(uSrc,v+vec2(0.,px.y)).rgb+texture(uSrc,v-vec2(0.,px.y)).rgb);
      n = lin(max(pow(max(n,0.),vec3(1./2.2)) + clamp(g,-.08,.08)*.75, 0.));
      t = mix(C, n, m*uK*peste);
    } else if(uMod==6){     // sprâncene: colorează firele, abia atinge pielea dintre ele
      float fir = 1.-smoothstep(.35,.85,r); vec3 pe = C*pow(clamp(R,vec3(.08),vec3(1.)), vec3(m*uK*.5));
      float lc = max(lum(uCol),.004); vec3 fi = mix(C, uCol*(.45+.55*l/lc)*min(1.6,.6+l/lc*.4), m*uK*.8); t = mix(pe, fi, fir);
    } else if(uMod==7){     // lentile
      float sp = smoothstep(.35,.6,l); vec3 n = uCol*(.12+.62*pow(clamp(r,.05,4.),.8)); t = mix(C, n, m*uK*.82*(1.-sp));
    } else if(uMod==8){     // păr
      float lc = max(lum(uCol),.004), l2 = pow(max(l,.0005), mix(1.,.55,uA)); l2 *= mix(1., clamp(lc/lr,.12,1.), .85);
      vec3 ch = clamp((C/max(l,.002))/max(uRef/lr,vec3(.05)), .6, 1.6); vec3 n = uCol/lc*l2*pow(ch,vec3(.6));
      n = mix(n, vec3(l2), smoothstep(.35,.9,l2)*.55); n *= 1.+uB*.9*smoothstep(1.2,3.,r); t = mix(C, n, m*uK);
    } else if(uMod==9){     // luciu: întărește reflexiile buzelor
      t = C + m*uK*(.05+.4*smoothstep(1.05,2.2,r))*(1.-C)*clamp(lr*3.,.3,1.);
    }
    o = vec4(pow(clamp(t,0.,1.),vec3(1./2.2)),1.); }`,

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

// Texturi cu 16 biți pe culoare: pe iPhone vin prin altă extensie decât pe Android
export function precizie(gl) {
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return false;
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t); return ok;
}

export class Motor {
  constructor(canvas, { fin = true } = {}) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('fara-webgl');
    this.fin = fin && precizie(gl);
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
    this.origT = this.pozaT = this.urca('poza', this.panza); this.curatT = null;
  }

  curat(sursa) {
    this.panza.width = this.W; this.panza.height = this.H; this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingQuality = 'high'; this.ctx.drawImage(sursa, 0, 0, this.W, this.H); this.curatT = this.urca('curat', this.panza);
  }
  baza(k, clar, gr) {
    const c = this.curatT || this.origT; if (!this.curatT) k = 0;
    if (!(k > 0 || clar > 0 || gr > 0)) { this.pozaT = this.origT; return; }
    const b = this.blur(c, 'bazaDif', this.W, this.H, Math.max(0.7, this.W / 1100), 'rgba'), d = this.t('baza', this.W, this.H, 'rgba');
    this.trece('baza', d, { uT: this.origT, uCurat: c, uDif: b }, { uK: k, uClar: clar, uGr: gr, uDim: [this.W, this.H] }); this.pozaT = d;
  }

  // forma (desenată în 2D, coordonate 0..1 x mărime) -> mască difuză
  masca(nume, deseneaza, sigmaPx, { clip = null, pensula = null, adauga = 1, tarie = 1 } = {}) {
    const s = Math.max(0, sigmaPx) * this.mW / this.W, q = Math.min(1, 4 / Math.max(s, 0.01));
    const w = Math.max(8, Math.round(this.mW * q)), h = Math.max(8, Math.round(this.mH * q));
    if (this.panza.width !== w || this.panza.height !== h) { this.panza.width = w; this.panza.height = h; }
    const c = this.ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    deseneaza(c, w, h);
    const f = this.urca('forma', this.panza);
    const b = s > 0.35 ? this.blur(f, 'difuz', w, h, s * q, 'r8') : f;
    this.trece('masca', this.t('m_' + nume, this.mW, this.mH), { uT: b, uClip: clip, uPaint: pensula }, { uClipOn: clip ? 1 : 0, uPaintOn: pensula ? 1 : 0, uAdd: adauga, uG: tarie });
  }

  mascaDate(nume, date, { pensula = null, raza = 1 } = {}) {
    const f = this.urca('brut_' + nume, date, 'r8'), r = this.t('raf_' + nume, this.mW, this.mH);
    this.trece('rafinare', r, { uT: f, uPoza: this.pozaT }, { uPas: [raza / date.width / 2, raza / date.height / 2] });
    this.trece('masca', this.t('m_' + nume, this.mW, this.mH), { uT: r, uPaint: pensula }, { uClipOn: 0, uPaintOn: pensula ? 1 : 0, uAdd: 1, uG: 1 });
  }

  // reașază masca buzelor pe conturul din poză
  // degetul de pe buze se taie la sfârșit, ca potrivirea pe contur să nu-l atingă
  taie(nume, clip, pensula) {
    if (!clip) return; const m = this.tex['m_' + nume], c = this.t('copie_b', m.w, m.h);
    this.trece('copie', c, { uT: m }); this.trece('masca', m, { uT: c, uClip: clip, uPaint: pensula }, { uClipOn: 1, uPaintOn: pensula ? 1 : 0, uAdd: 1, uG: 1 });
  }
  prindeBuze(nume, ref, pasPx) {
    const m = this.tex['m_' + nume], c = this.t('copie_b', m.w, m.h);
    this.trece('copie', c, { uT: m }); this.trece('buze', m, { uT: c, uPoza: this.pozaT }, { uPas: [pasPx / this.W, pasPx / this.H], uRef: ref });
    const b = this.blur(m, 'buzeF', m.w, m.h, Math.max(0.5, pasPx * 0.45 * this.mW / this.W), 'r8'); this.trece('copie', m, { uT: b });
  }

  // hărțile feței, prinse pe marginile din poză
  parti(suf, h) {
    for (const [n, d] of [['pf', h.fata], ['pl', h.liber], ['pb', h.buze]]) this.trece('rafinare', this.t(n + suf, this.mW, this.mH), { uT: this.urca('brut_' + n, d, 'r8'), uPoza: this.pozaT }, { uPas: [0.6 / d.width, 0.6 / d.height] });
  }

  pieleT(deseneaza, ten, sigmaPx, suf = '') {
    this.masca('oval', deseneaza, sigmaPx);
    const x = this.t('piele0', this.mW, this.mH);
    this.trece('piele', x, { uT: this.tex.m_oval, uPoza: this.pozaT, uParti: this.tex['pf' + suf] || null }, { uTen: ten, uSticla: 0, uAre: this.tex['pf' + suf] ? 1 : 0 });
    return this.blur(x, 'piele' + suf, this.mW, this.mH, Math.max(1, sigmaPx * 0.35), 'r8');
  }

  // pielea largă: ovalul, fără păr și fundal, judecat pe poza difuză ca genele și cutele să nu conteze
  zona(ten, suf) {
    const x = this.t('zona0', this.mW, this.mH); this.trece('piele', x, { uT: this.tex.m_oval, uPoza: this.tex['pozaDif' + suf], uParti: this.tex['pf' + suf] || null }, { uTen: ten, uSticla: 0.75, uAre: this.tex['pf' + suf] ? 1 : 0 });
    const y = this.t('zona1', this.mW, this.mH); this.trece('maxim', y, { uT: x, uB: this.tex['piele' + suf] });
    this.trece('masca', this.t('zona' + suf, this.mW, this.mH), { uT: y, uClip: this.tex['m_faraOchi' + suf] }, { uClipOn: 1, uPaintOn: 0, uAdd: 0, uG: 1.25 }); return this.tex['zona' + suf];
  }

  pozaDifuza(sigmaPx, suf = '') {
    const q = Math.min(1, 4 / Math.max(1, sigmaPx));
    return this.blur(this.pozaT, 'pozaDif' + suf, this.W * q, this.H * q, sigmaPx * q, 'rgba');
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
      this.trece('strat', d, { uSrc: src, uMask: m, uBlur: this.tex[s.dif] || this.pozaT }, { uMod: s.mod, uCol: s.col || [0, 0, 0], uK: s.k, uA: s.a || 0, uB: s.b || 0, uC: s.c || 0, uRef: s.ref || [0.2, 0.2, 0.2], uNegru: s.negru || 0, uDim: [this.W, this.H] });
      src = d;
    }
    const d = pp[i];
    const areF = fin.tipF > 0 && this.tex.m_fundal && (fin.tipF > 1 || this.fundalT);
    this.trece('final', d, { uSrc: src, uMask: this.tex.m_fundal, uFundal: this.fundalT }, { uLum: fin.lum, uCon: fin.con, uCald: fin.cald, uSat: fin.sat, uUmb: fin.umb, uTipF: areF ? fin.tipF : 0, uF1: fin.f1, uF2: fin.f2 });
    this.trece('ecran', null, { uT: d, uPoza: this.origT }, { uTaie: taie });
    if (gl.getError() === gl.OUT_OF_MEMORY || gl.isContextLost()) throw new Error('memorie');
  }

  uita(suf) { for (const k in this.tex) if (k.includes(suf) && (k.endsWith(suf) || k.endsWith(suf + '_a'))) { this.gl.deleteTexture(this.tex[k].id); delete this.tex[k]; } }

  inchide() { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas.width = this.canvas.height = 1; }
}
