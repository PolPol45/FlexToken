# App Smart TV per ridurre il volume durante la pubblicità

## Obiettivo
Realizzare un'app installabile su Smart TV che:
- rileva i blocchi pubblicitari (o picchi anomali di volume);
- abbassa automaticamente il volume durante la pubblicità;
- ripristina il volume normale al ritorno di film/trasmissione.

## Fattibilità reale (importante)
Sulle TV consumer **non sempre è possibile** intercettare l'audio di qualunque sorgente (HDMI, tuner, app terze parti) per motivi di sicurezza/OS.

Per questo sono possibili 2 strategie:

1. **Integrazione per piattaforma** (Android TV/Google TV, Tizen, webOS):
   - funziona bene quando il contenuto passa dentro player controllabili dall'app;
   - limiti su app esterne (Netflix, YouTube, decoder HDMI).

2. **Box esterno companion** (consigliato per copertura completa):
   - un dispositivo HDMI tra sorgente e TV;
   - analizza loudness in tempo reale e applica attenuazione;
   - funziona con qualsiasi contenuto/video-sorgente.

## Architettura consigliata (MVP)

### Modulo 1: Analisi loudness
- misura LUFS/RMS su finestre da 0.5-1.0 secondi;
- mantiene una baseline dinamica degli ultimi 2-5 minuti;
- calcola soglia di “volume pubblicitario” (es. baseline + 6 dB).

### Modulo 2: Classificatore pubblicità
Segnali combinati:
- picco loudness persistente (non singolo spike);
- alta densità di transizioni audio/video;
- pattern temporali tipici (blocchi da 15/20/30 secondi);
- opzionale: fingerprinting segmenti noti.

Output:
- `NORMAL_PROGRAM`
- `POSSIBLE_AD`
- `CONFIRMED_AD`

### Modulo 3: Controllo volume
- quando stato `CONFIRMED_AD`:
  - abbassa volume di 20-40% (configurabile), con fade 300-500 ms;
- quando ritorna `NORMAL_PROGRAM`:
  - ripristina volume precedente con fade dolce.

### Modulo 4: UX
- switch ON/OFF rapido;
- slider “Aggressività rilevamento”;
- slider “Riduzione volume durante pubblicità”;
- whitelist canali/app dove non intervenire.

## Algoritmo iniziale (semplice e robusto)
1. Campiona loudness ogni 500 ms.
2. Calcola media mobile (baseline) su 180 s.
3. Se loudness > baseline + soglia per almeno 4 s consecutivi -> `POSSIBLE_AD`.
4. Se condizione dura > 8 s e ci sono transizioni elevate -> `CONFIRMED_AD`.
5. Applica attenuazione volume.
6. Torna a volume normale quando loudness rientra vicino baseline per almeno 6 s.

## Stack tecnico suggerito

### Android TV / Google TV
- Kotlin + Media3/ExoPlayer (quando il player è tuo).
- `AudioTrack`/`LoudnessEnhancer`/analisi PCM dove consentito.
- Foreground service per monitoraggio continuo (se policy permettono).

### Tizen / webOS
- App JS + API media native del vendor.
- Capacità limitate sul controllo universale dell'audio di sistema.

### Box esterno (opzione “funziona sempre”)
- Linux embedded + GStreamer/FFmpeg + DSP pipeline;
- controllo CEC per sincronizzare eventi con TV;
- dashboard web locale per configurazione.

## KPI per validare il prodotto
- Precisione rilevamento pubblicità > 90%.
- Falsi positivi < 5% su contenuti sportivi/musicali.
- Tempo di reazione < 2 s.
- Nessun “pompaggio” udibile durante scene normali.

## Rischi
- Restrizioni dei sistemi operativi TV su accesso audio globale.
- Variazioni tra emittenti e piattaforme streaming.
- Possibili policy store (soprattutto se l'app modifica audio di altre app).

## Roadmap in 4 fasi
1. **PoC desktop**: algoritmo su file registrati TV.
2. **MVP Android TV**: funziona su player integrato.
3. **Beta chiusa**: tuning soglie con telemetria anonima.
4. **Prodotto commerciale**: estensione a box HDMI per copertura completa.

## Stima rapida tempi
- PoC algoritmo: 2-3 settimane.
- MVP app TV: 4-6 settimane.
- Beta + tuning: 4 settimane.
- Hardening rilascio: 2-3 settimane.

---
Se vuoi, nel passo successivo posso prepararti:
1) specifica tecnica pronta per sviluppo, 
2) backlog Jira (epic/story/task), 
3) prototipo Kotlin (Android TV) con detector di loudness.
