# Processo di release

## Prerequisiti
- Branch `main` aggiornato con lo stato desiderato (tutte le PR approvate).
- CI verde su `main` e `develop`.
- Secrets configurati su GitHub (`BASKET_MANAGER`, `TOK_*`, `ETHERSCAN_API_KEY`, ecc.).
- Tag delle versioni precedenti gestite da `semantic-release`.

## Checklist operativa
1. **Preparazione**
   - Verifica che il changelog automatico (commit conventional) sia completo.
   - Se necessario, aggiorna `secrets/<profile>.json` e rigenera `.env` con `npm run ops:generate-env -- --profile prod --output .env.prod`.
   - Controlla che `deploy.yml` punti all’environment corretto (Sepolia/Mainnet).

2. **Verifiche su staging/testnet**
   - `npm run build`
   - `npm test`
   - `npm run ops:set-oracle-prices -- --network sepolia` (se serve seed feed)
   - `npm run ops:update-eufx -- --network sepolia`
   - `npm run ops:register -- --network sepolia`

3. **Release automatizzata**
   - Merge su `main` → GitHub Actions (`release.yml`) esegue `semantic-release` (`npm run release`).
   - Verificare il tag creato e l’entry nel changelog (GitHub Releases).

4. **Deploy manuale**
   - Esegui il workflow `Deploy` (`deploy.yml`) con `workflow_dispatch`.
   - Seleziona la rete (`sepolia`, `mainnet`, `polygon`) e conferma l’environment.
   - Approva manualmente l’esecuzione (branch protection / environment protection).
   - Step eseguiti:
     - `ops:update-eufx` (opzionale)
     - `ops:register-baskets`
     - `hardhat verify` (placeholder, personalizzare con i comandi di verify).

5. **Post-release**
   - Lancia `npm run ops:monitor -- --network <rete>` per assicurarti che non ci siano alert.
   - Aggiorna la documentazione (se necessario) e notifica i partner/tesoreria.
   - Archivia le prove di riserva aggiornate tramite `npm run ops:hash-proof`.

## Tool di supporto
- `npm run ops:generate-env` → genera `.env` partendo da `secrets/<profile>.json`.
- `npm run release` → wrapper per `semantic-release`.
- `npm run ops:monitor -- --json` → output strutturato per logging/alerting.

## Audit e sicurezza
- Prima di release major programmare audit esterno (Trail of Bits/Consensys).
- Integrare `slither` nel job `security` (già presente in CI).
- Valutare fuzz testing (`mythril`, `echidna`) per coprire nuovi flussi.
