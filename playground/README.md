# Playground locale

Questo progetto non include uno scenario E2E completo “plug & play”, ma puoi ricrearlo rapidamente usando gli script esistenti.

## Flusso suggerito

```bash
# 1. Avvia il nodo Hardhat locale
npm run dev:node

# 2. In un nuovo terminale, esegui il deploy mock + mint demo
npx hardhat run scripts/ops/local-run-mint.ts --network localhost

# 3. Verifica gli eventi direttamente da console
npx hardhat console --network localhost <<'EOF'
const manager = await ethers.getContractAt("BasketManager", process.env.BASKET_MANAGER ?? "0x...");
const basketId = await manager.basketId(0, 0); // EUFX demo
await manager.refreshNAV(basketId);
(await manager.basketState(basketId)).nav
EOF
```

## Idee per estensioni
- Integrare un frontend leggero (Next.js, wagmi) puntando al nodo locale.
- Agganciare gli script `ops:monitor` e `ops:update-eufx` per simulare monitoraggio continuo.
- Salvare i log in `playground/out/` per analisi successive (aggiungi `LOG_FORMAT=json`).
