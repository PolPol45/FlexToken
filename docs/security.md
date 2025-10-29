# Security Model

## Threat Model

| Threat                    | Description                                 | Mitigations                                                                           |
| ------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------- |
| Oracle manipulation       | Malicious or stale price updates impact NAV | Median aggregator, staleness checks, degraded feed flagging, operational alerts       |
| Reserve misrepresentation | Proof of reserves forged or replayed        | Single-use proofs, off-chain audits, `ProofAlreadyConsumed` guard                     |
| Role compromise           | Admin/treasury key leak                     | Multi-signature controls, `AccessControlDefaultAdminRules` scheduling, granular roles |
| Smart contract bugs       | Reentrancy, incorrect math                  | OZ libraries, unit tests, coverage, external reviews                                  |
| Operational errors        | Incorrect allocations or NAV resets         | Scripts with dry-run checks, event logging, pause capability                          |

## Defense in Depth

### Access Control

`BasketManager` inherits `AccessControlDefaultAdminRules`, enforcing a delay window for admin role changes. Core roles:

- `DEFAULT_ADMIN_ROLE` – manages basket registration, pause state, and oracle assignment.
- `TREASURY_ROLE` – allowed to execute mint and redeem flows.
- `ORACLE_MANAGER_ROLE` – updates allocations, refreshes NAV, triggers rebalances.
- `RESERVE_AUDITOR_ROLE` – posts reserve proofs.

Basket tokens grant `MANAGER_ROLE` solely to the manager contract, preventing direct minting by operators.

### Proof Lifecycle Controls

- `registerProof` writes the active hash + URI and resets the consumption flag.
- `mint` requires the latest non-zero proof hash, ensures it hasn't been consumed (`ProofRequired`, `ProofNotRegistered`, `ProofAlreadyConsumed`), then flips the flag to `true` after minting.
- Proof hash mismatch triggers `ProofMismatch`, halting execution.

Maintain custody policies ensuring proofs are signed off by independent auditors before submission.

### NAV Validation

- Each constituent price is fetched via `IMedianOracle`.
- Staleness enforced through `BasketConfig.stalenessThreshold` (per basket).
- Feeds flagged con `degraded == true` nel median oracle causano revert dei flussi NAV/mint finché non vengono ripristinati.
- `refreshNAV` emits events with timestamp for monitoring.

### Pausable Execution

`BasketManager` exposes `pause()` / `unpause()` to suspend mint and redeem operations while still permitting read-only queries. Use during reserve discrepancies, oracle downtime, or security incidents requiring containment.

### Reentrancy & Overflow Protections

- `ReentrancyGuard` applied to mint/redeem flows.
- Safe math via Solidity 0.8 checked arithmetic.
- `SafeERC20` handles base asset transfers.

## Monitoring & Alerting

| Signal                                             | Source                      | Action                              |
| -------------------------------------------------- | --------------------------- | ----------------------------------- |
| `NAVRefreshed` age > threshold                     | On-chain event + dashboards | Trigger oracle investigation        |
| `ProofRegistered` without subsequent mint          | Ops logs                    | Verify custodian process            |
| `MintExecuted` / `RedeemExecuted` frequency spikes | Treasury monitoring         | Review reserve balances             |
| Contract paused                                    | On-chain event              | Initiate incident response protocol |

Automate checks via subgraph or log indexer to surface deviations quickly.

## Incident Response

1. **Detect** – Alert triggered (stale NAV, proof replay attempt, etc.).
2. **Contain** – Call `pause()`; notify stakeholders.
3. **Diagnose** – Review transaction logs, proofs, oracle feed health.
4. **Remediate** – Correct data feed, rotate keys, adjust allocations.
5. **Recover** – Run `refreshNAV`, validate proofs, then `unpause()`.
6. **Post-Mortem** – Document timeline, root cause, and mitigations to prevent recurrence.

## Key Management

- Store admin keys in multisig with delay rules (supports timelocked changes).
- Segregate oracle management keys from treasury execution keys.
- Rotate credentials after significant personnel changes or incident response.

## Auditing & Testing

- Unit tests cover mint/redeem, proof replay resistance, and oracle failure modes (`test/unit/BasketManager.test.ts`).
- Run `npm run coverage` before releases to confirm branch coverage on critical paths.
- Commission external audits after material contract changes and before mainnet deployments.

### Security ops checklist

- **CI Security job** – il workflow `ci.yml` esegue `slither` (fail-on-high). Analizza `results.sarif` e archivia il report.
- **Fuzz testing opzionale** – valutare `mythril`, `echidna` per nuovi flussi (script manuali).
- **Audit esterno** – richiedi almeno un controllo indipendente (Trail of Bits, ConsenSys Diligence) prima del lancio Mainnet. Prepara uno scope con contratti, script, e differenze rispetto all’audit precedente.
- **Governance** – gestire `DEFAULT_ADMIN_ROLE`, `TREASURY_ROLE`, `RESERVE_AUDITOR_ROLE` tramite multisig (Gnosis Safe). Impostare `adminDelay` > 0 al deploy (`ADMIN_DELAY_SECONDS`). Documentare rotazione chiavi e incident response in `docs/operations.md`.
- **Upgrade path** – se necessario migrare a proxy OZ, predisporre `ProxyAdmin` controllato dal multisig e script Hardhat dedicati (deploy/upgrade/rollback).
