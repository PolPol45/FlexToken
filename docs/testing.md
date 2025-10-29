# Testing Strategy

## Test Pyramid

```
    /
   /  \    Integration (Hardhat scripts)
  /____\   Contract Unit Tests
 /      \  Static Analysis & Coverage
/________\ TypeScript Build/Lint
```

## Contract Unit Tests

Located under `test/unit/` with Hardhat + TypeChain tooling.

- `BasketManager.test.ts` (unit, 10 casi) — copre allocazioni, aggiornamento NAV, requisiti prova (`ProofRequired/NotRegistered/AlreadyConsumed`), rebalance interval e scaling decimali.
- `BasketManager.flows.test.ts` (integrazione, 1 caso) — percorso end-to-end sui cinque basket (mint, transfer, redeem, burn) verificando prove e slippage.
- `OpsScripts.test.ts` (integrazione script, 2 casi) — orchestra gli helper `set-oracle-prices` e `register-baskets` per garantirne la compatibilità CLI.

- `BasketToken` viene esercitato indirettamente tramite i metodi del manager (`mint`/`burn`).
- Le mock (`MockERC20`, `MockMedianOracle`) forniscono asset di riserva e oracle deterministici.

Esecuzione locale:

```bash
npm run test
```

Generare coverage (Hardhat + solidity-coverage, target 95%):

```bash
npm run coverage
```

Gli artifact sono prodotti in `coverage/` e `coverage/lcov-report/`.
L'ultima esecuzione `npm test` (Hardhat in-memory) riporta 3 suite / 13 test passati (~1s complessivi).

## Script Integration Checks

Use Hardhat scripts under `scripts/ops/` to validate end-to-end workflows against testnets or a local node.

1. Deploy tokens and register baskets.
2. Publish reserve proof via the Hardhat console (`registerProof`).
3. Execute `mint-eufx.ts` followed by `redeem-eufx.ts` to ensure balances reconcile.
4. Confirm NAV refresh succeeds post oracle update.

Record observations in QA diary when running manual dry-runs.

## Static Analysis & Linting

- `npm run lint` – TypeScript linting for scripts and helpers.
- `npx hardhat check` – Solidity linting via `solhint` (configured in `.solhint.json`).
- `npx slither .` (optional) – Additional static analysis when available; adjust `slither.config.json` for custom checks.

## CI Expectations

The GitHub Actions pipeline runs:

- `npm ci`
- `npm run lint`
- `npm run test`
- Coverage upload to Codecov

Ensure all new pull requests keep coverage flat or improving, and include new test cases for contract path changes.

## Testing Guidelines

- Prefer deterministic mocks; avoid reliance on external APIs during tests.
- When modifying basket allocations, add regression tests covering edge conditions (empty weights, oversized weights).
- Document newly discovered edge cases in `QA_DIARY.md` to inform future improvements.
- Use Hardhat's `time.increase` helpers for staleness boundary checks.
