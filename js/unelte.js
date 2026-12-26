// Descrierea uneltelor: culori, slidere și valori de pornire. Totul pornește de la 0.
const s = (cheie, nume, val, tip = '', min = 0, max = 100) => ({ cheie, nume, val, tip, min, max });
// tip 'm' = schimbă forma măștii, 'i' = intensitatea principală

export const UNELTE = [
  { id: 'repara', nume: 'Repară',
    ctrl: [s('curat', 'Scoate zgomotul', 0, 'b'), s('clar', 'Claritate', 0, 'b'), s('graunte', 'Grăunte fin', 0, 'b')],
    nota: 'Pentru poze făcute în lumină slabă, cu granulație sau pătrățele. Grăuntele fin ține pielea să nu pară de plastic.' },
  { id: 'ten', nume: 'Ten', titluCul: 'Nuanța fondului de ten', pensula: 'ten',
    culori: ['#f6dcc8', '#efcdb1', '#e6bb98', '#d9a67f', '#c78d63', '#ab7149', '#8a5636', '#633a24', '#43271a'], cheieCul: 'nuanta',
    ctrl: [s('intens', 'Acoperire', 0, 'i'), s('nuanta', 'Cât prinde nuanța', 0), s('cearcan', 'Anticearcăn', 0), s('fin', 'Margini difuze', 40, 'm')] },
  { id: 'contur', nume: 'Contur', titluCul: 'Tonul umbrei', pensula: 'contur',
    culori: ['#b58d74', '#a57a60', '#946a52', '#8c6d60', '#7d5a48', '#6b4a3c'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('pometi', 'Sub pomeți', 80, 'm'), s('maxilar', 'Maxilar', 60, 'm'), s('nas', 'Nas', 40, 'm'), s('frunte', 'Frunte', 40, 'm'), s('fin', 'Margini difuze', 50, 'm')] },
  { id: 'iluminator', nume: 'Iluminator', titluCul: 'Tonul luminii', pensula: 'iluminator',
    culori: ['#fff4e4', '#ffe6c4', '#ffd9b8', '#ffd3cf', '#f3e4ff', '#e9c08a'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('sclipici', 'Sclipire', 0), s('pometi', 'Pomeți', 85, 'm'), s('nas', 'Nas', 55, 'm'), s('sprancene', 'Ochi și arcadă', 50, 'm'), s('buze', 'Deasupra buzei', 50, 'm'), s('fin', 'Margini difuze', 45, 'm')] },
  { id: 'blush', nume: 'Blush', titluCul: 'Culoare', pensula: 'blush',
    culori: ['#e98f8c', '#e57a85', '#d95d72', '#f0987a', '#d9785a', '#b85a63', '#c06a8f', '#9c4350'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('pozitie', 'Înălțime pe obraz', 45, 'm'), s('marime', 'Întindere', 50, 'm'), s('fin', 'Margini difuze', 50, 'm')] },
  { id: 'fard', nume: 'Fard', titluCul: 'Pleoapă', pensula: 'fard',
    culori: ['#e3c1a5', '#c89a7b', '#a86f55', '#c98b8b', '#a8587a', '#c79a4b', '#6f7d5a', '#5c7f95', '#5b4a7a', '#4a4348'],
    titluCul2: 'Pliu și colț exterior', culori2: ['#9c7159', '#7a4f3d', '#5b3a30', '#7a3f4c', '#6a4b2a', '#474f3b', '#38485c', '#3f3355', '#2c2729'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('pliu', 'Intensitate pliu', 0), s('sclipici', 'Sclipici', 0), s('inaltime', 'Cât urcă fardul', 45, 'm'), s('jos', 'Sub ochi', 0, 'm'), s('fin', 'Margini difuze', 40, 'm')] },
  { id: 'tus', nume: 'Tuș', titluCul: 'Culoare', pensula: 'tus',
    culori: ['#0e0c0d', '#33211b', '#55382b', '#3b3f45', '#1f2f55', '#1f4a42', '#5a2447', '#f1ede6'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('grosime', 'Grosime', 25, 'm'), s('coada', 'Codiță', 20, 'm'), s('jos', 'Pleoapa de jos', 0, 'm'), s('fin', 'Margini difuze', 22, 'm')] },
  { id: 'gene', nume: 'Gene', titluCul: 'Culoare', pensula: 'gene',
    culori: ['#0b0a0a', '#2a1a15', '#1b2645', '#43264a'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('lungime', 'Lungime', 35, 'm'), s('desime', 'Desime', 50, 'm'), s('jos', 'Genele de jos', 30, 'm')] },
  { id: 'sprancene', nume: 'Sprâncene', titluCul: 'Culoare', pensula: 'sprancene',
    culori: ['#2a2020', '#3d2b22', '#5a4030', '#7a5a41', '#9a7a58', '#8a4e32', '#6d6660'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('plinatate', 'Cât acoperă', 55, 'm'), s('fin', 'Margini difuze', 35, 'm')] },
  { id: 'buze', nume: 'Buze', titluCul: 'Ruj', pensula: 'buze',
    culori: ['#c98476', '#b5655c', '#c4576a', '#d1405f', '#c2182f', '#9e1328', '#7a1530', '#e0634c', '#8d4a3c', '#b04a86', '#5a1f2f'],
    titluCul2: 'Creion', culori2: ['#a5655a', '#8f463f', '#a3364a', '#8f1024', '#5e1022', '#6b352b', '#7d2f5e'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('mat', 'Mat', 25), s('luciu', 'Luciu', 0), s('creion', 'Creion de contur', 0), s('fin', 'Margini difuze', 25, 'm')] },
  { id: 'lentile', nume: 'Lentile', titluCul: 'Culoare', pensula: 'lentile',
    culori: ['#5f8fb8', '#3f6f9f', '#7fa39a', '#5f8a55', '#8a8f55', '#a8763e', '#7a4a2a', '#8f979c', '#7a6aa8'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('fin', 'Margini difuze', 30, 'm')] },
  { id: 'par', nume: 'Păr', titluCul: 'Culoare', pensula: 'par',
    culori: ['#1c1718', '#3a2720', '#5c3b28', '#8a5a34', '#b98a52', '#dcc08c', '#e6ded0', '#a3451f', '#7a1f24', '#a83a63', '#5b4a93', '#2f6a86', '#3b7a5a'],
    ctrl: [s('intens', 'Intensitate', 0, 'i'), s('deschide', 'Deschidere', 0), s('luciu', 'Strălucire', 0)],
    nota: 'Zona de păr e estimată după culoare. Corecteaz-o cu pensula și radiera unde nu se potrivește.' },
  { id: 'fundal', nume: 'Fundal', pensula: 'fundal', moduri: [['original', 'Original'], ['estompat', 'Estompat'], ['culoare', 'Culoare']],
    titluCul: 'Culoarea fundalului',
    culori: ['#f2eee9', '#d9d4cf', '#a9a6a3', '#5f5d5c', '#232122', '#e4c9c0', '#c98f86', '#8fa39a', '#a9bccb', '#3f4f63', '#6a3440'],
    ctrl: [s('raza', 'Cât de estompat', 45, 'f')], nota: 'Pensula adaugă la persoană, radiera trece zona la fundal.' },
  { id: 'poza', nume: 'Poză',
    ctrl: [s('lum', 'Lumină', 0, '', -100, 100), s('con', 'Contrast', 0, '', -100, 100), s('umb', 'Umbre', 0), s('cald', 'Căldură', 0, '', -100, 100), s('sat', 'Saturație', 0, '', -100, 100)] },
];
export const UNEALTA = Object.fromEntries(UNELTE.map((u) => [u.id, u]));

export function valoriPornire() {
  const v = { general: { tot: 100 } };
  for (const u of UNELTE) {
    v[u.id] = {}; for (const c of u.ctrl) v[u.id][c.cheie] = c.val;
    if (u.culori) v[u.id].cul = u.culori[u.id === 'buze' ? 2 : u.id === 'ten' ? 2 : u.id === 'par' ? 3 : 0];
    if (u.culori2) v[u.id].cul2 = u.culori2[1];
    if (u.moduri) v[u.id].mod = u.moduri[0][0];
  }
  return v;
}

// Puncte de pornire. Fiecare doar mută sliderele; apoi se reglează manual.
export const LOOKURI = [
  { nume: 'Natural', cul: '#c98476', v: { ten: { intens: 35, cearcan: 35 }, blush: { intens: 32, cul: '#e98f8c' }, sprancene: { intens: 35, cul: '#5a4030' }, gene: { intens: 60, lungime: 22, desime: 40, jos: 0 }, buze: { intens: 48, cul: '#c4576a', luciu: 20, mat: 0 } } },
  { nume: 'Mireasă', cul: '#e3c1a5', v: { ten: { intens: 45, cearcan: 45 }, contur: { intens: 32 }, iluminator: { intens: 42, cul: '#ffe6c4' }, blush: { intens: 42, cul: '#e57a85' }, fard: { intens: 50, cul: '#c89a7b', pliu: 38, cul2: '#9c7159', sclipici: 12 }, tus: { intens: 70, cul: '#33211b', grosime: 16, coada: 12 }, gene: { intens: 78, lungime: 36, desime: 55, jos: 15 }, sprancene: { intens: 42, cul: '#5a4030' }, buze: { intens: 62, cul: '#b5655c', creion: 28, cul2: '#a5655a', luciu: 22, mat: 5 } } },
  { nume: 'Buze roșii', cul: '#c2182f', v: { ten: { intens: 42, cearcan: 42 }, contur: { intens: 28 }, blush: { intens: 24, cul: '#d95d72' }, tus: { intens: 82, cul: '#0e0c0d', grosime: 22, coada: 32 }, gene: { intens: 78, lungime: 34, desime: 52, jos: 5 }, sprancene: { intens: 42, cul: '#3d2b22' }, buze: { intens: 76, cul: '#b3182c', creion: 30, cul2: '#8f1024', mat: 25, luciu: 0 } } },
  { nume: 'Smokey', cul: '#4a4348', v: { ten: { intens: 42, cearcan: 42 }, contur: { intens: 36 }, iluminator: { intens: 28, cul: '#ffe6c4' }, fard: { intens: 80, cul: '#6b5750', pliu: 66, cul2: '#5b3a30', jos: 50, inaltime: 55 }, tus: { intens: 78, cul: '#0e0c0d', grosime: 28, coada: 10, jos: 45, fin: 55 }, gene: { intens: 85, lungime: 40, desime: 60, jos: 35 }, sprancene: { intens: 45, cul: '#3d2b22' }, buze: { intens: 48, cul: '#c98476', mat: 25 } } },
  { nume: 'Cald, de seară', cul: '#c79a4b', v: { ten: { intens: 42, cearcan: 42 }, contur: { intens: 38 }, iluminator: { intens: 46, cul: '#e9c08a', sclipici: 10 }, blush: { intens: 36, cul: '#d9785a' }, fard: { intens: 62, cul: '#a86f55', pliu: 52, cul2: '#7a4f3d', sclipici: 28 }, tus: { intens: 76, cul: '#33211b', grosime: 20, coada: 22 }, gene: { intens: 82, lungime: 38, desime: 58, jos: 20 }, sprancene: { intens: 42, cul: '#5a4030' }, buze: { intens: 72, cul: '#8d4a3c', creion: 35, cul2: '#6b352b', luciu: 22, mat: 0 } } },
];
