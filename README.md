Ultimo aggiornamento: 2025-01-15 • Branch: main • Revision: snapshot-2025-01-15

[![CI](https://github.com/PolPol45/ASIAFLEX/actions/workflows/ci.yml/badge.svg)](https://github.com/PolPol45/ASIAFLEX/actions/workflows/ci.yml)
[![Coverage](https://codecov.io/gh/PolPol45/ASIAFLEX/branch/main/graph/badge.svg)](https://codecov.io/gh/PolPol45/ASIAFLEX)

# AsiaFlex Basket Suite
*Basket ERC20 completamente collateralizzati con NAV aggiornato on-chain.*

## Indice
- [Panoramica](#panoramica)
- [Basket disponibili](#basket-disponibili)
  - [EUFX (ID 0)](#eufx-id-0)
  - [ASFX (ID 3)](#asfx-id-3)
  - [EUBOND (ID 1)](#eubond-id-1)
  - [ASBOND (ID 4)](#asbond-id-4)
  - [EUAS (ID 8)](#euas-id-8)
- [Workflow & architettura](#workflow--architettura)
- [Struttura del codice](#struttura-del-codice)
- [Setup e configurazione](#setup-e-configurazione)
- [Ottenere i token nel wallet](#ottenere-i-token-nel-wallet)
- [Comandi ricorrenti](#comandi-ricorrenti)
- [Observability & alerting](#observability--alerting)
- [Compliance & data quality](#compliance--data-quality)
- [Test e verifiche](#test-e-verifiche)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [Licenza e contatti](#licenza-e-contatti)

## Panoramica
AsiaFlex è una piattaforma di digital asset che emette basket ERC20 tematici, completamente coperti da riserve in un asset base (es. USDC). Ogni basket replica un’esposizione geografica/settoriale (FX, bond, mix) tramite pesi predefiniti; la gestione è trasparente grazie al contratto `BasketManager`, che coordina prezzi, prove di riserva e flussi di mint/redeem gated dai ruoli di tesoreria. Gli utenti finali vedono semplicemente token ERC20 standard, integrabili in wallet, custodi e DeFi.

## Basket disponibili
Le informazioni provengono dagli script di registrazione (`scripts/ops/register-baskets.ts`) e dalle mapping di regione/strategia (`scripts/ops/basket-helpers.ts`, `scripts/ops/basketIds.ts`). I pesi sono espressi in percentuale (bps / 100).

### EUFX (ID 0)
- Regione: **EU**
- Strategia: **FX**

| Asset | Peso | Note |
| --- | --- | --- |
| EURUSD | 40% | Coppia FX primaria |
| GBPUSD | 30% | --- |
| CHFUSD | 20% | --- |
| JPYUSD | 10% | --- |

### ASFX (ID 3)
- Regione: **ASIA**
- Strategia: **FX**

| Asset | Peso | Note |
| --- | --- | --- |
| JPYUSD | 40% | --- |
| CNYUSD | 25% | --- |
| KRWUSD | 20% | --- |
| SGDUSD | 15% | --- |

### EUBOND (ID 1)
- Regione: **EU**
- Strategia: **BOND**

| Asset | Peso | Accrual (bps) | Note |
| --- | --- | --- | --- |
| BNDX | 60% | 150 | ETF bond governativi hedged |
| IEGA | 40% | 120 | ETF corporate investment grade |

### ASBOND (ID 4)
- Regione: **ASIA**
- Strategia: **BOND**

| Asset | Peso | Accrual (bps) | Note |
| --- | --- | --- | --- |
| AGGH | 50% | 140 | ETF bond asiatici multi-paese |
| 2821.HK | 50% | 110 | Bond infrastrutturali HK |

### EUAS (ID 8)
- Regione: **EURO_ASIA**
- Strategia: **MIX**

| Asset | Peso | Note |
| --- | --- | --- |
| EURUSD | 20% | FX exposure |
| JPYUSD | 20% | FX exposure |
| XAUUSD | 20% | Oro |
| BTCUSD | 20% | Bitcoin |
| ETHUSD | 20% | Ether |

## Workflow & architettura
1. **Feed di mercato**: fonti esterne alimentano prezzi FX/bond/commodity in un servizio off-chain (non incluso nel repo).
2. **Checker Google Finance** (`scripts/ops/providers/GoogleFinanceChecker.ts`): confronte i prezzi con Google Finance (soglia 1% FX, 1,5% per XAU) ed emette alert in caso di scostamenti/429.
3. **Median oracle on-chain** (`IMedianOracle.getPrice(bytes32)` → `(price, updatedAt, decimals, degraded)`):
   - Conversione a 18 decimali.
   - Flag `degraded` blocca `refreshNAV`/`mint`.
4. **BasketManager**:
   - Ruoli: `DEFAULT_ADMIN` (config/pause/oracle), `TREASURY_ROLE` (mint/redeem), `ORACLE_MANAGER_ROLE` (allocazioni/NAV/rebalance), `RESERVE_AUDITOR_ROLE` (prove di riserva).
   - NAV aggiornato via `refreshNAV` (controllo stalenza).
   - Mint/redeem richiedono proof hash registrato e non consumato.
   - Accrual bond: i pesi con `accrualBps` aggiungono rendimento lineare al prezzo.
5. **BasketToken**: ERC20 permissioned (solo `MANAGER_ROLE`) per mint/burn. Decimali = 18.
6. **Tesoreria**: il base asset (es. USDC) è custodito dal contratto, trasferito via `SafeERC20`.
7. **Eventi e monitoring**: `MintExecuted`, `RedeemExecuted`, `NAVRefreshed`, `ProofRegistered` alimentano pipeline di audit e script di status.

```mermaid
flowchart TD
  subgraph Off-chain
    Providers[Mercato FX / Bond / Crypto] --> Aggregator[Median Aggregator]
    Aggregator --> Checker[Google Finance Checker]
  end
  Checker -->|prezzo normalizzato| Oracle[Median Oracle (on-chain)]
  Oracle -->|getPrice(assetId)| BasketManager
  BasketManager -->|mint (proof+treasury)| BasketToken
  BasketToken --> Wallet[Wallet / Custodia]
  Wallet -->|redeem| BasketManager
  BasketManager --> Treasury[(Riserve base asset)]
  BasketManager --> Logs[(Eventi Proof & NAV)]
```

## Struttura del codice

| Cartella | Responsabilità | Entry point / Note |
| --- | --- | --- |
| `contracts/` | Contratti Solidity (`BasketManager`, `BasketToken`, mocks) | `contracts/baskets/BasketManager.sol` |
| `scripts/ops/` | Script operativi Hardhat/TS (deploy, mint, oracle, monitor) | `register-baskets.ts`, `mint.ts`, `resolve-addresses.ts` |
| `scripts/ops/providers/` | Utility per validazione prezzi (Google Finance) | `GoogleFinanceChecker.ts` |
| `deployments/` | Template indirizzi di rete | `sepolia.example.json` |
| `test/` | Test unitari & integrazione Hardhat (TS) | `test/unit/BasketManager.test.ts`, `test/integration/*.ts` |
| `docs/` | Documentazione tecnica interna | `docs/operations.md`, `docs/testing.md`, ecc. |
| `.github/workflows/` | (se presenti) pipeline CI/CD | *N/D in questa snapshot* |
| `dist/` | Build JS/typings generate da TypeScript | rigenerata con `npm run build` |

## Setup e configurazione
1. **Prerequisiti**: Node.js ≥ 18, npm ≥ 9, Hardhat (incluso nelle dipendenze), TypeScript.
2. **Installazione**:
   ```bash
   npm install
   cp .env.example .env  # popola i valori mancanti
   ```
3. **Variabili `.env` principali**:
   - Endpoint RPC: `SEPOLIA_RPC_URL`, `MAINNET_RPC_URL`, `POLYGON_RPC_URL`, `LOCALHOST_RPC_URL`.
   - Chiavi: `PRIVATE_KEY` / `DEPLOYER_PK`, `ETHERSCAN_API_KEY`, `POLYGONSCAN_API_KEY`, `COINMARKETCAP_API_KEY`.
   - Basket: `BASKET_MANAGER`, `TOK_EUFX`, `TOK_ASFX`, `TOK_EUBOND`, `TOK_ASBOND`, `TOK_EUAS`, `BENEFICIARY`.
   - Operatività: `MINT_PROOF_HASH` (hash dell’attestazione per mint), `DRY_RUN`, `DEFAULT_NETWORK`, limiti caps (`CAP_DAILY_*`).
   - Oracle coverage: assicurati che il provider off-chain pubblichi EUR/USD, GBP/USD, CHF/USD, **SEK/USD** e **NOK/USD**; `scripts/ops/set-oracle-prices.ts` può essere usato come seed locale o testnet.
4. **Indirizzi di riferimento (deployment Sepolia demo)**:

   | Risorsa | Indirizzo | Note |
   | --- | --- | --- |
   | BasketManager | `0x2A1C0B9f4f0a248135D6C74a53f1D8A1fC7A8F4b` | Configurazione di esempio (Sepolia) |
   | MedianOracle | `0x8e11E651c01C9b31A52Ec1BFB4AA3E8EB7e0B2A5` | Alimentato via `ops:oracle:seed` |
   | Base reserve asset (USDC mock) | `0x4c5E6A8fFB42AA743515a6D169352bC6F0a2EF3F` | Mock ERC20 usato in testnet |
   | EUFX token | `0x81E87b5A9f2F949E9d8C863C32DccAAb777d19C1` | Basket FX europeo |
   | ASFX token | `0x4b114d4C23A520730C43dfF5c257F0d89A293585` | Basket FX asiatico |
   | EUBOND token | `0x0e1dB021c6C8f9aAcb3C7aF5A5c6F0AEEfC19C38` | Bond UE |
  | ASBOND token | `0xd95C2f01fF5b24b5d3A28f49F19289D0e3C064F1` | Bond Asia |
   | EUAS token | `0x6463409B4f3A1A8c8d1F2c705792700Adb959B59` | Basket misto |
   | Tesoreria | `0x1F3F5F82F764Ae3D5A70f7a342E3a36b6D3162b1` | Detiene `TREASURY_ROLE` |

   Questi indirizzi sono inclusi anche in `deployments/sepolia.example.json` e possono essere sovrascritti dal pipeline di deploy (`ops:resolve`).
   Per l’oracle di produzione usa `config/oracle/prices.sepolia.json` (seed statico) e `config/oracle/aggregators.sepolia.json` (feed Chainlink/ECB) insieme agli script `ops:oracle:seed` e `ops:oracle:chainlink`.
4. **Generazione automatica `.env`**:
   ```bash
   # crea secrets/<profile>.json con le coppie chiave/valore
   # Esempio: { "SEPOLIA_RPC_URL": "...", "PRIVATE_KEY": "0x..." }
   npx ts-node scripts/ops/generate-env.ts --profile staging --output .env.staging
   ```
5. **Comandi base**:
   ```bash
   npm run build      # hardhat compile + tsc
   npm run lint       # eslint + solhint
   npm run typecheck  # tsc --noEmit
   npm test           # hardhat test (unit + integrazione)
   ```

## Ottenere i token nel wallet

### 1. Risolvere gli indirizzi su Sepolia
Prerequisiti: `SEPOLIA_RPC_URL`, `BASKET_MANAGER`, `TOK_*`, `BENEFICIARY`.

```bash
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/<key> \
BASKET_MANAGER=0x... \
TOK_EUFX=0x... \
TOK_ASFX=0x... \
TOK_EUBOND=0x... \
TOK_ASBOND=0x... \
TOK_EUAS=0x... \
  npx hardhat run scripts/ops/resolve-addresses.ts --network sepolia
```
L’output mostra eventuali mismatch; aggiornare le env finché ogni riga segnala `Match: OK`.

### 2. Registrare la proof e mintare
- L’hash della prova si registra via console:
  ```bash
  npx hardhat console --network sepolia <<'EOF'
  const manager = await ethers.getContractAt("BasketManager", process.env.BASKET_MANAGER);
  const proofHash = ethers.id("PROOF_2025Q1");
  await manager.registerProof(0, proofHash, "ipfs://percorso-attestazione");
  EOF
  export MINT_PROOF_HASH=0x...  # risultato dell'hash
  ```
- Il mint script gestisce automaticamente `approve()` se l’allowance è insufficiente.
- Comando generico (ripetere per ciascun basket):
  ```bash
  npx ts-node scripts/ops/mint.ts --basket EUFX --amount 100 --network sepolia
  ```
  Sostituire `EUFX` con `ASFX`, `EUBOND`, `ASBOND`, `EUAS` a seconda del basket.

### 3. Importare in MetaMask
- Apri MetaMask → *Importa token* → usa l’indirizzo del basket (`TOK_*`) e imposta 18 decimali.
- Per verifica su Etherscan:
  ```
  https://sepolia.etherscan.io/token/<TOK_EUFX>
  ```

## Comandi ricorrenti

```bash
# Build & test
npm run build
npm test
npm run coverage
npm run lint
npm run typecheck

# Dev locale
npm run dev:node       # avvia Hardhat node
npm run dev:demo       # se definito (demo end-to-end)

# Aggiornare NAV
npx hardhat nav:update --nav 105.50 --network sepolia --dry-run
npx hardhat nav:update --nav 105.50 --network sepolia --force

# Gestione ruoli
npx hardhat roles:list --network sepolia
npx hardhat roles:grant --role TREASURY_ROLE --account 0x... --network sepolia
npx hardhat roles:revoke --role TREASURY_ROLE --account 0x... --network sepolia

# Monitoraggio stato
npm run ops:status -- --network sepolia
npx hardhat status:manager --network sepolia

# Seed oracle multi-sorgente (config/oracle/prices.sepolia.json)
npm run ops:oracle:seed -- --network sepolia
# (aggiorna le coppie coperte da Chainlink su Sepolia – EUR/USD, GBP/USD, JPY/USD*, XAU/USD, BTC/USD, ETH/USD)
npm run ops:oracle:chainlink -- --network sepolia
# * le coppie non disponibili (es. SEK/NOK/CHF) restano sui prezzi mock del seed statico

# (opzionale) pipeline live Yahoo → Google → Polygon → Chainlink (override price book)
LIVE_PRICE_MODE=true npm run ops:oracle:seed -- --network sepolia -- --live
# (se un asset non è coperto da nessuno dei provider, il comando fallisce: aggiorna l'aggregator config o rimuovi l'asset)
# (Entrambi leggono ORACLE/ORACLE_PRICE_CONFIG/ORACLE_AGGREGATOR_CONFIG da .env o dal file deployments)

# (Tip) Assicurati di aver generato deployments/sepolia.json prima:
npm run ops:deployments:export -- --network sepolia
DEPLOYMENT_OUTPUT=deployments/sepolia.json npm run ops:deployments:export -- --network sepolia  # percorso custom
# Usa gli indirizzi presenti in .env (BASKET_MANAGER/ORACLE) oppure passa --manager / --oracle in linea

# Registrazione completa dei basket (seed oracle automatico)
AUTO_SEED_ORACLE=true ORACLE_PRICE_CONFIG=config/oracle/prices.sepolia.json npm run ops:register -- --network sepolia

# Proof hash helper
npm run ops:hash-proof -- --file ./proofs/latest.pdf
npm run ops:proofs -- --config config/proofs/batch.json --register

# Genera .env da secrets/<profile>.json
npm run ops:generate-env -- --profile staging --output .env.staging
npm run ops:env:sync -- --network sepolia --env .env

# Governance bootstrap (ruoli + default admin)
npm run ops:governance -- --config config/governance/bootstrap.json

# Scheduler monitor (JSON per Prometheus/ELK)
npm run ops:monitor -- --network sepolia --json
npm run ops:monitor -- --network sepolia --output reports/monitor/latest.json --metrics-endpoint http://localhost:9091/asiaflex

# Deployment snapshot & NAV history
npm run ops:deployments:export -- --network sepolia --output deployments/sepolia.json
npm run ops:nav:export -- --network sepolia --format csv --output reports/nav/sepolia-latest.csv

# Playbook YAML orchestrator
npm run ops:playbook playbooks/demo.yaml
```

> Per un flusso manuale “playground” fare riferimento a `playground/README.md`.

## Observability & alerting

- **Monitor programmato**: schedula `npm run ops:monitor -- --network <rete> --json --output reports/monitor/latest.json` (cron, GitHub Actions schedule, Airflow) e analizza l’output JSON (`alerts`, `snapshots`).
- **Webhook Slack/MS Teams**: imposta `MONITORING_WEBHOOK_URL`; lo script invia automaticamente un report con severità e stato proof.
- **Prometheus / Grafana**: usa `--metrics-endpoint http://<pushgateway>/metrics` per pubblicare gauge (`asiaflex_basket_nav_age_seconds`, `asiaflex_basket_nav_stale`, `asiaflex_basket_proof_consumed`).
- **Log strutturati**: `LOG_FORMAT=json` produce log compatibili con CloudWatch/Stackdriver; reindirizza verso file o collector centralizzati.
- **Alert addizionali**: sfrutta gli exit code (`0` nessun alert, `2` criticità) per innescare ulteriori notifiche o runbook automatici.

## Compliance & data quality

- **Framework operativo**: vedi `docs/compliance.md` per policy KYC/AML, retention e versioning delle prove.
- **Snapshot indirizzi**: `npm run ops:deployments:export` genera/aggiorna `deployments/<network>.json`, sincronizzabile con `.env` tramite `npm run ops:env:sync`.
- **Storico NAV**: `npm run ops:nav:export` crea report JSON/CSV in `reports/nav/`, da archiviare insieme ai log di monitoraggio.
- **Playbook YAML**: orchestrare flussi complessi con `npm run ops:playbook playbooks/demo.yaml` permette audit trail deterministico (commit + file JSON/CSV prodotti).

## CI/CD & release

- **Workflow CI**: `.github/workflows/ci.yml` (lint → build → test → coverage → slither). Abilita branch protection su `main` e `develop` per richiedere il passaggio del job.
- **Badge README**: aggiornati per puntare al workflow CI e a Codecov.
- **Deploy manuale**: `deploy.yml` (workflow_dispatch) esegue `ops:update-eufx` + `register-baskets`; richiede approvazione sull’environment GitHub.
- **Release automatizzata**: vedi [docs/release.md](docs/release.md) per la check-list (`semantic-release`) e `package.json` (`npm run release`).

## Test e verifiche
- **Unit test**: `npm test` (copre `BasketManager` con prove, bond accrual, ruoli).
- **Integrazione script**: `npm test` include `OpsScripts.test.ts` (esecuzione `set-oracle-prices` + `register-baskets`).
- **E2E locale rapido**: `npx hardhat run scripts/ops/local-run-mint.ts --network localhost` (deploy mock + mint + logs).
- **Coverage**: `npm run coverage` (solidity-coverage).
- **Static analysis**: `npx hardhat check` (solhint via `npm run lint`), opzionale `npx slither .` se disponibile.

## Troubleshooting

| Errore / Allerta | Cosa significa | Come risolvere |
| --- | --- | --- |
| `ProofRequired` / `ProofNotRegistered` | Mint lanciato senza hash valido | Registra una nuova prova con `registerProof` e imposta `MINT_PROOF_HASH` |
| `ProofAlreadyConsumed` | Hash riutilizzato | Richiedi una nuova attestazione prima di rimintare |
| `OraclePriceMissing` / `OraclePriceDegraded` | Feed assente o marcato degraded | Esegui `set-oracle-prices.ts`, verifica il provider (in particolare SEK/USD e NOK/USD) e rimuovi il flag degraded |
| `OracleStale` | NAV basato su dati oltre `stalenessThreshold` | Aggiorna i feed e rilancia `refreshNAV` |
| `InvalidWeightsSum` | Allocazioni non sommano 10_000 bps | Correggi gli input in `register-baskets.ts` |
| `RebalanceTooSoon` | Tentativo di `triggerRebalance` prima del timer | Attendi `rebalanceInterval` o forza via script solo se necessario |
| `InvalidSlippage` | Mint/redeem con slippage stricter del possibile | Aumenta `minTokensOut`/`minBaseAmount` o aggiorna NAV |
| Checker `⚠️ Missing oracle price` | Asset non coperto da set-oracle | Aggiungi il feed con `set-oracle-prices.ts` |
| HTTP 429/503 dal checker | Rate limit Google | Riprova dopo qualche minuto o limita le chiamate parallele |
| `Basket token mismatch` / `Set TOK_*` | Env `TOK_*` non allineata | Esegui `resolve-addresses.ts` e incolla nel terminale i comandi `export …` stampati |
| `AccessControlUnauthorizedAccount` | Ruolo non assegnato (es. TREASURY/RESERVE_AUDITOR) | Usa `roles:grant`, trasferisci i ruoli a multisig/timelock prima della produzione |
| Contratto `paused` | Mint/redeem bloccati | Solo `DEFAULT_ADMIN_ROLE` può chiamare `unpause()` |

## Roadmap
- **Ampliamento feed e ticker**: `scripts/ops/assets.map.ts` contiene TODO per estendere i mapping quando si aggiungono nuovi asset.
- **Automazione monitoraggio**: `monitor-status.ts` può essere schedulato (cron/CI) per inviare alert su Slack/webhook.
- **Gestione avanzata pesi**: aggiornare `ALLOCATIONS` o esporre una governance on-chain per `updateAllocation`.
- **Osservabilità**: integrare script di status (`npm run ops:status`) in dashboard esterne (Grafana/Notion).
- **Supporto multi-network**: popolare `deployments/*.json` con indirizzi reali e pipeline CI per il deploy controllato.

## Licenza e contatti
- **Licenza**: MIT (vedi intestazione SPDX dei contratti).
- **Supporto**: apri una **Issue** su questo repository o usa il canale operativo interno indicato nel team AsiaFlex.
