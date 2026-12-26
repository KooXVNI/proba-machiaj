// Operațiile grele ale rețelei din parti.bin: convoluții pe numere cu virgulă, 4 odată.
// clang --target=wasm32 -O3 -ffast-math -msimd128 -nostdlib -Wl,--no-entry,--import-memory,--export-dynamic nucleu.c -o nucleu-simd.wasm
// Fără -msimd128 iese varianta pentru telefoane mai vechi (nucleu.wasm).
#define E __attribute__((visibility("default")))
typedef float f4 __attribute__((vector_size(16), aligned(4)));
static inline f4 ia(const float *p) { return *(const f4 *)p; }
static inline void pune(float *p, f4 v) { *(f4 *)p = v; }
static inline f4 s(float x) { return (f4){x, x, x, x}; }
static inline f4 poz(f4 v) { return (f4)((__typeof__(v > v))v & (v > s(0))); }

// ponderile stau pe grupe de 8 ieșiri: [oc/8][ic][8]
E void impacheteaza(const float *w, int ic, int oc, float *p) {
  for (int g = 0; g < oc; g += 8) for (int i = 0; i < ic; i++) for (int k = 0; k < 8; k++) *p++ = g + k < oc ? w[(g + k) * ic + i] : 0;
}

// n puncte × ic intrări -> n × oc ieșiri
E void puncte(const float *x, int n, int ic, const float *p, const float *b, int oc, float *y, int relu) {
  for (int g = 0; g < oc; g += 8, p += 8 * ic) {
    float t[8]; for (int k = 0; k < 8; k++) t[k] = g + k < oc ? b[g + k] : 0;
    const int plin = g + 8 <= oc; int r = 0;
    for (; r + 4 <= n; r += 4) {
      const float *a = x + r * ic, *c = a + ic, *d = c + ic, *e = d + ic, *w = p;
      f4 a0 = ia(t), a1 = ia(t + 4), c0 = a0, c1 = a1, d0 = a0, d1 = a1, e0 = a0, e1 = a1;
      for (int i = 0; i < ic; i++, w += 8) { const f4 w0 = ia(w), w1 = ia(w + 4); f4 v = s(a[i]); a0 += v * w0; a1 += v * w1; v = s(c[i]); c0 += v * w0; c1 += v * w1; v = s(d[i]); d0 += v * w0; d1 += v * w1; v = s(e[i]); e0 += v * w0; e1 += v * w1; }
      if (relu) { a0 = poz(a0); a1 = poz(a1); c0 = poz(c0); c1 = poz(c1); d0 = poz(d0); d1 = poz(d1); e0 = poz(e0); e1 = poz(e1); }
      float *o = y + r * oc + g;
      if (plin) { pune(o, a0); pune(o + 4, a1); o += oc; pune(o, c0); pune(o + 4, c1); o += oc; pune(o, d0); pune(o + 4, d1); o += oc; pune(o, e0); pune(o + 4, e1); }
      else { float q[32]; pune(q, a0); pune(q + 4, a1); pune(q + 8, c0); pune(q + 12, c1); pune(q + 16, d0); pune(q + 20, d1); pune(q + 24, e0); pune(q + 28, e1); for (int j = 0; j < 4; j++) for (int k = 0; g + k < oc; k++) o[j * oc + k] = q[j * 8 + k]; }
    }
    for (; r < n; r++) {
      const float *a = x + r * ic, *w = p; f4 a0 = ia(t), a1 = ia(t + 4); for (int i = 0; i < ic; i++, w += 8) { const f4 v = s(a[i]); a0 += v * ia(w); a1 += v * ia(w + 4); }
      if (relu) { a0 = poz(a0); a1 = poz(a1); } float q[8]; pune(q, a0); pune(q + 4, a1); for (int k = 0; k < 8 && g + k < oc; k++) y[r * oc + g + k] = q[k];
    }
  }
}

// un rând de ferestre k × k desfăcute, ca să intre în funcția de sus
E void ferestre(const float *x, int l, int c, int k, int pas, int pad, int Y, int ow, float *t) {
  for (int X = 0; X < ow; X++) for (int j = 0; j < k; j++) for (int i = 0; i < k; i++, t += c) {
    const int sy = Y * pas + j - pad, sx = X * pas + i - pad;
    if (sy < 0 || sx < 0 || sy >= l || sx >= l) { for (int z = 0; z < c; z++) t[z] = 0; } else { const float *q = x + (sy * l + sx) * c; for (int z = 0; z < c; z++) t[z] = q[z]; }
  }
}

// convoluție separată pe fiecare canal
E void canale(const float *x, int l, int c, int k, int pas, int pad, const float *w, const float *b, int ow, float *y, int relu) {
  for (int Y = 0; Y < ow; Y++) for (int X = 0; X < ow; X++, y += c) {
    for (int z = 0; z < c; z++) y[z] = b[z];
    for (int j = 0; j < k; j++) { const int sy = Y * pas + j - pad; if (sy < 0 || sy >= l) continue; for (int i = 0; i < k; i++) { const int sx = X * pas + i - pad; if (sx < 0 || sx >= l) continue;
      const float *q = x + (sy * l + sx) * c, *v = w + (j * k + i) * c; for (int z = 0; z < c; z++) y[z] += q[z] * v[z]; } }
    if (relu) for (int z = 0; z < c; z++) y[z] = y[z] > 0 ? y[z] : 0;
  }
}

E void aduna(const float *a, const float *b, int n, float *y) { for (int i = 0; i < n; i++) y[i] = a[i] + b[i]; }

// mărire netedă de la l la L
E void mareste(const float *x, int l, int c, int L, float *y, int jum) {
  const float r = (float)l / L;
  for (int Y = 0; Y < L; Y++) { float fy = jum ? (Y + .5f) * r - .5f : Y * r; if (fy < 0) fy = 0; int y0 = (int)fy; if (y0 > l - 1) y0 = l - 1; const int y1 = y0 + 1 < l ? y0 + 1 : l - 1; const float a = fy - y0;
    for (int X = 0; X < L; X++, y += c) { float fx = jum ? (X + .5f) * r - .5f : X * r; if (fx < 0) fx = 0; int x0 = (int)fx; if (x0 > l - 1) x0 = l - 1; const int x1 = x0 + 1 < l ? x0 + 1 : l - 1; const float e = fx - x0, w0 = (1 - a) * (1 - e), w1 = (1 - a) * e, w2 = a * (1 - e), w3 = a * e;
      const float *p = x + (y0 * l + x0) * c, *q = x + (y0 * l + x1) * c, *u = x + (y1 * l + x0) * c, *v = x + (y1 * l + x1) * c; for (int z = 0; z < c; z++) y[z] = p[z] * w0 + q[z] * w1 + u[z] * w2 + v[z] * w3; } }
}
