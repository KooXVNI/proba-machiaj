# Probă de machiaj

Aplicație web în care încerci machiajul pe o poză. Totul se reglează din slidere, iar poza nu părăsește telefonul.

**Deschide aplicația:** https://kooxvni.github.io/proba-machiaj/

## Ce face

- **Machiaj:** fond de ten și anticearcăn, contur, iluminator, blush, fard, tuș, gene, sprâncene, ruj cu creion și luciu.
- **Reparare:** scoate automat granulația și pătrățelele din pozele făcute în lumină slabă, fără să netezească pielea.
- **Culori:** lentile și vopsea de păr.
- **Poză:** fundal estompat sau colorat, lumină, contrast, umbre, căldură, saturație, rotire.
- **Corecturi manuale:** pensulă și radieră pentru fiecare produs, mărire cu două degete, anulare și refacere.
- **Surprinde-mă:** alege un machiaj după culoarea ochilor, ten, păr și haine, diferit pentru fiecare persoană, cu slider de intensitate.
- **Look-uri:** cinci puncte de pornire, plus look-urile tale, păstrate pe telefon.
- **Înainte și după:** o linie pe care o tragi peste poză.
- **Cameră cu ghid:** spune dacă ești prea aproape, dacă lumina vine dintr-o parte sau dacă telefonul e înclinat.
- **Alegi fața:** în pozele cu mai mulți oameni atingi pe cine machiezi, iar fiecare are machiajul ei. O față nedetectată se adaugă de mână, cu câteva puncte.

Aplicația schimbă doar culoarea și lumina. Forma feței și a corpului rămâne cea din poză.

## Pe telefon

În Chrome, meniul ⋮ → „Adaugă pe ecranul principal”. După prima deschidere merge și fără internet.

## Rulare locală

```
python3 -m http.server 8000
```

Apoi `http://localhost:8000`.

## Componente

- MediaPipe Face Mesh și Selfie Segmentation, Google, licență Apache 2.0 (`vendor/LICENSE-mediapipe.txt`)
- Rețeaua pentru păr: `hair_segmentation.tflite` din MediaPipe v0.8.9, Google, licență Apache 2.0; aici e convertită în `vendor/par/par.bin` (numere pe 16 biți) și rulată de `js/retea.js`
- Rețeaua care împarte poza în piele, păr, haine, accesorii și fundal: `selfie_multiclass_256x256.tflite` din MediaPipe, Google, licență Apache 2.0; aici e convertită în `vendor/parti/parti.bin` și rulată de `js/parti.js` cu `vendor/parti/nucleu.c`
- Hanken Grotesk, licență SIL OFL (`fonts/LICENSE-OFL.txt`)
