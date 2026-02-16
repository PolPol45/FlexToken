# TV Volume Guard (Android TV)

MVP Android TV app che riduce il volume quando il detector identifica un blocco pubblicitario, e ripristina il volume quando torna il contenuto normale.

## Funzionalità MVP
- Toggle ON/OFF monitoraggio.
- Slider per percentuale riduzione volume.
- Detector loudness con stati `NORMAL_PROGRAM`, `POSSIBLE_AD`, `CONFIRMED_AD`.
- Simulazione segnale programma/pubblicità per test rapido su TV/emulatore.

## Dove generare l'APK
Puoi generare il file `.apk` in uno di questi ambienti:

1. **PC locale (consigliato)**
   - Android Studio installato (ultimissima versione stabile).
   - Android SDK + Build Tools.
   - Accesso internet verso `google()` e `mavenCentral()`.

2. **CI GitHub Actions (consigliato per build condivise)**
   - Nel repository è presente workflow `.github/workflows/tv-volume-guard-apk.yml`.
   - Ad ogni push su `main` o esecuzione manuale (`workflow_dispatch`) crea l'artifact `tv-volume-guard-debug-apk`.

3. **Runner aziendale/self-hosted**
   - Stessi prerequisiti del PC locale.
   - Utile se vuoi build interne senza dipendere da laptop personali.

> In questo ambiente sandbox usato dall'agente la build può fallire perché non sempre è possibile raggiungere i repository necessari al plugin Android.

## Build APK debug in locale
Da root del progetto:

```bash
cd apps/tv-volume-guard
./gradlew assembleDebug
```

APK generato in:

```text
app/build/outputs/apk/debug/app-debug.apk
```

## Installazione su Android TV via ADB
```bash
adb connect <IP_TV>:5555
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Nota importante
Su Android TV l'accesso universale all'audio di **altre app** può essere limitato dal sistema/produttore.
Questo MVP dimostra il comportamento e la logica base; per copertura completa di tutte le sorgenti può servire un box HDMI esterno.
