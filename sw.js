// Aplicația merge și fără internet după prima deschidere.
const VERSIUNE = 'v13', GREU = 'greu-1', APP = 'app-' + VERSIUNE;
const FISIERE = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/motor.js', 'js/masti.js', 'js/unelte.js', 'js/detectare.js', 'js/par.js', 'js/retea.js', 'js/parti.js', 'js/corp.js', 'js/buze.js', 'js/oglinda.js', 'js/curatare.js', 'js/fete.js', 'js/model.js', 'js/surpriza.js', 'js/camera.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'fonts/hanken-grotesk-latin-wght-normal.woff2', 'fonts/hanken-grotesk-latin-ext-wght-normal.woff2'];
const MODELE = ['face_mesh/face_mesh.js', 'face_mesh/face_mesh.binarypb', 'face_mesh/face_mesh_solution_packed_assets.data', 'face_mesh/face_mesh_solution_packed_assets_loader.js', 'face_mesh/face_mesh_solution_simd_wasm_bin.js', 'face_mesh/face_mesh_solution_simd_wasm_bin.wasm',
  'selfie_segmentation/selfie_segmentation.js', 'selfie_segmentation/selfie_segmentation.binarypb', 'selfie_segmentation/selfie_segmentation.tflite', 'selfie_segmentation/selfie_segmentation_solution_simd_wasm_bin.js', 'selfie_segmentation/selfie_segmentation_solution_simd_wasm_bin.wasm', 'par/par.bin', 'parti/parti.bin', 'parti/nucleu-simd.wasm'].map((f) => 'vendor/' + f);

self.addEventListener('install', (e) => e.waitUntil((async () => {
  await (await caches.open(APP)).addAll(FISIERE.map((f) => new Request(f, { cache: 'reload' })));
  const g = await caches.open(GREU); await Promise.allSettled(MODELE.map(async (f) => (await g.match(f)) || g.add(f)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== APP && k !== GREU) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const greu = u.pathname.includes('/vendor/'), c = await caches.open(greu ? GREU : APP), are = await c.match(e.request, { ignoreSearch: true });
    if (greu && are) return are;
    try { const r = await fetch(greu ? e.request : new Request(u.href, { cache: 'no-cache' })); if (r.status === 200) c.put(u.pathname, r.clone()); return r; } catch (x) { if (are) return are; throw x; }
  })());
});
