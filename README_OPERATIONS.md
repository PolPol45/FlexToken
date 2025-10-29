# Operations Quick Commands

Sanity & resolve addresses

```bash
# Show envs and verify on-chain tokens match
HARDHAT_NETWORK=sepolia \
BASKET_MANAGER=0x... \
TOK_EUFX=0x... \
TOK_ASFX=0x... \
TOK_EUBOND=0x... \
TOK_ASBOND=0x... \
TOK_EUAS=0x... \
  npx hardhat run scripts/ops/resolve-addresses.ts
```

Console quick checks

```bash
npx hardhat console --network sepolia <<'EOF'
const m = await ethers.getContractAt("BasketManager", process.env.BASKET_MANAGER);
(await m.basketState(0)).token // EUFX token address expected = TOK_EUFX
(await ethers.getContractAt("BasketToken", process.env.TOK_EUFX)).symbol()
EOF
```

Approve & mint (env driven)

```bash
# Mint EUFX to your wallet (example)
HARDHAT_NETWORK=sepolia \
BASKET_MANAGER=0x... \
TOK_EUFX=0x... \
MINT_BASKET_KEY=EUFX \
MINT_BASE_AMOUNT=100 \
MINT_BENEFICIARY=0x1F3F5F82F764Ae3D5A70f7a342E3a36b6D3162b1 \
  npm run ops:mint
```

Generic mint using new script (preferred):

```bash
# Example: mint 100 base units of EUFX (will approve if needed)
HARDHAT_NETWORK=sepolia \
BASKET_MANAGER=0x... \
TOK_EUFX=0x... \
  npx ts-node scripts/ops/mint.ts --basket EUFX --amount 100 --slippageBps 100 --network sepolia
```

Same for other baskets, set MINT_BASKET_KEY to ASFX, EUBOND, ASBOND, EUAS.

## Generare file `.env`

```bash
# Legge secrets/<profile>.json e produce .env.<profile>
npm run ops:generate-env -- --profile staging --output .env.staging

# Sovrascrivi file esistente
npm run ops:generate-env -- --profile prod --output .env -- --overwrite
```

## Fix EUFX allocation (solo FX europee)

```bash
# prerequisiti: esporta variabili ambiente
export SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/<key>
export BASKET_MANAGER=0x...

# verifica indirizzi e basketId
npx hardhat run scripts/ops/resolve-addresses.ts --network sepolia

# aggiorna i pesi EUFX (EUR/USD 40%, GBP/USD 25%, CHF/USD 20%, SEK/USD 10%, NOK/USD 5%)
npx hardhat run scripts/ops/update-eufx-allocation.ts --network sepolia

# opzionale: refresh NAV dopo l'aggiornamento
# npx hardhat nav:update --nav 100.00 --network sepolia --dry-run
```


## Gestione delle prove di riserva (hash, firma, registrazione)

```bash
# Calcola hash singolo (utility rapida)
npx ts-node scripts/ops/hash-proof.ts --file ./proofs/2025Q1.pdf

# Batch manager con config JSON (hash + firma + registrazione)
BASKET_MANAGER=0x2A1C0B9f4f0a248135D6C74a53f1D8A1fC7A8F4b \
AUDITOR_PK=0x... \
  npm run ops:proofs -- --config config/proofs/batch.json --register

# L'hash restituito va esportato come MINT_PROOF_HASH prima del mint
```


## Rotazione ruoli (multisig / timelock)

```bash
# Esempio: trasferire TREASURY_ROLE a un multisig
TARGET=0xMultisigAddressHere
npx hardhat roles:grant --role TREASURY_ROLE --account $TARGET --network sepolia

# opzionale: revocare il ruolo dall'account operatore
npx hardhat roles:revoke --role TREASURY_ROLE --account 0xOperatore --network sepolia

# nota: per AccessControlDefaultAdminRules imposta adminDelay > 0 al deploy e
# pianifica i cambi ruolo via timelock/multisig prima della produzione.
```

## Bootstrap governance dedicato

```bash
# Applica la configurazione definita in config/governance/bootstrap.json
BASKET_MANAGER=0x2A1C0B9f4f0a248135D6C74a53f1D8A1fC7A8F4b \
  npm run ops:governance -- --config config/governance/bootstrap.json

# Opzioni utili
#   --no-register       -> salta grant/revoke ruoli
#   --accept-pending    -> tenta l'accept del default admin (se il delay è trascorso)
#   --dry-run           -> logga le operazioni senza inviare transazioni
```

## Seed oracle multi-sorgente (Google + ECB)

```bash
# Popola l'oracle con i prezzi del price book di riferimento (richiede BASKET_MANAGER/ORACLE in .env o passati da CLI)
# Nota: assicurati che .env contenga ORACLE oppure genera deployments/sepolia.json con ops:deployments:export
ORACLE=0x8e11E651c01C9b31A52Ec1BFB4AA3E8EB7e0B2A5 \
  npm run ops:oracle:seed -- --network sepolia

# Pipeline live (Yahoo → Google → Polygon → Chainlink) per i simboli supportati
LIVE_PRICE_MODE=true ORACLE=0x8e11E651c01C9b31A52Ec1BFB4AA3E8EB7e0B2A5 \
  npm run ops:oracle:seed -- --network sepolia -- --live
# (se un asset non è disponibile sui provider, il comando fallisce: aggiorna config/oracle/aggregators.<network>.json)

# In combinazione con register-baskets:
AUTO_SEED_ORACLE=true ORACLE_PRICE_CONFIG=config/oracle/prices.sepolia.json \
  npm run ops:register -- --network sepolia
```

## Deploy / attach oracle

```bash
# Modalità mock (ambiente di test)
npx hardhat run scripts/ops/deploy-oracle.ts -- --mock --admin 0xAdmin

# Modalità managed (usa un oracle già deployato, es. aggregator gestito)
npx hardhat run scripts/ops/deploy-oracle.ts -- --managed --attach 0xExistingOracle
```

## Seed oracle da Chainlink / aggregatori

```bash
# Legge config/oracle/aggregators.<network>.json e popola il MedianOracle (usa gli stessi indirizzi indicati sopra)
# Nota: necessita dello stesso prerequisito (ORACLE in .env o deployment export)
# Aggiorna le coppie coperte dai feed Chainlink su Sepolia (EUR/USD, GBP/USD, JPY/USD*, XAU/USD, BTC/USD, ETH/USD)
ORACLE_AGGREGATOR_CONFIG=config/oracle/aggregators.sepolia.json ORACLE=0x8e11E651c01C9b31A52Ec1BFB4AA3E8EB7e0B2A5 \
  npm run ops:oracle:chainlink -- --network sepolia
# * le coppie non disponibili (SEK, NOK, CHF) rimangono ai prezzi mock caricati da ops:oracle:seed

# Ogni feed definisce heartbeat e inversione (vedi campi decimals/heartbeat/invert)
```

## Export deployments & sync env

```bash
# Genera deployments/<network>.json interrogando on-chain
HARDHAT_NETWORK=sepolia \
  npm run ops:deployments:export -- --network sepolia
# Percorso custom:
HARDHAT_NETWORK=sepolia DEPLOYMENT_OUTPUT=deployments/sepolia.json \
  npm run ops:deployments:export -- --network sepolia

# Sincronizza .env con gli indirizzi presenti nel deployment snapshot
npm run ops:env:sync -- --network sepolia --env .env
```

## Esporta storico NAV

```bash
# Estrae gli eventi NAVRefreshed e scrive CSV/JSON in reports/nav/
BASKET_MANAGER=0x2A1C0B9f4f0a248135D6C74a53f1D8A1fC7A8F4b \
  npm run ops:nav:export -- --network sepolia --format csv --output reports/nav/sepolia-latest.csv
```

## Playbook CLI (YAML)

```bash
# Esegue la sequenza di operazioni definita nel playbook
npm run ops:playbook playbooks/demo.yaml
```
