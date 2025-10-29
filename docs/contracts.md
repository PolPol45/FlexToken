# Basket Contract APIs

The legacy `AsiaFlexToken`, `TreasuryController`, and `NAVOracleAdapter` contracts have been retired. AsiaFlex now centers on two on-chain components: `BasketManager` and a family of `BasketToken` contracts. Lightweight mocks support testing and integrations.

## BasketManager

```solidity
contract BasketManager is
    AccessControlDefaultAdminRules,
    Pausable,
    ReentrancyGuard
```

### Roles

| Role                   | Description                                                                   |
| ---------------------- | ----------------------------------------------------------------------------- |
| `DEFAULT_ADMIN_ROLE`   | Manages basket registration, config updates, and oracle assignments.          |
| `TREASURY_ROLE`        | Authorized to initiate reserve transfers or manage treasury automation hooks. |
| `ORACLE_MANAGER_ROLE`  | Maintains basket allocations, triggers rebalances, and refreshes NAV.         |
| `RESERVE_AUDITOR_ROLE` | Publishes reserve proofs and metadata URIs.                                   |

### Key Structs

```solidity
struct WeightedAsset {
    bytes32 assetId;
    uint16 weightBps;
    bool isBond;
    uint32 accrualBps;
}

struct BasketConfig {
    uint256 stalenessThreshold;
    uint256 rebalanceInterval;
}

struct BasketState {
    BasketToken token;
    uint256 nav;
    uint256 navTimestamp;
    uint256 lastRebalance;
    bytes32 latestProofHash;
    string latestProofUri;
}
```

### Lifecycle Functions

- `registerBasket(region, strategy, token, assets, config)` – one-time registration for each `(Region, Strategy)` pair. Stores allocations and config in a `BasketState` entry.
- `updateAllocation(id, assets)` – replaces the weighted asset basket (weight sum must equal 10,000 bps).
- `updateConfig(id, config)` – adjusts stale thresholds or rebalance cadence.
- `setPriceOracle(newOracle)` – updates the shared median oracle adapter.

### Proof & NAV Management

- `registerProof(id, proofHash, uri)` – stores the current reserve attestation and resets consumption flag.
- `refreshNAV(id)` – pulls basket constituent prices from the median oracle, enforcing staleness thresholds, and caches the NAV.
- `triggerRebalance(id)` – guard-railed hook that emits a `Rebalanced` event when allocations require off-chain portfolio rebalancing.

### Mint/Redeem API

```solidity
function mint(
    Region region,
    Strategy strategy,
    uint256 baseAmount,
    uint256 minShares,
    address beneficiary,
    bytes32 proofHash
) external nonReentrant whenNotPaused onlyRole(TREASURY_ROLE)
```

- Requires a caller with `TREASURY_ROLE` to provide the base asset deposit.
- Validates the current NAV, checks slippage (`minShares`), and enforces the latest registered proof (`proofHash` must be non-zero and is consumed after mint).

```solidity
function redeem(
    Region region,
    Strategy strategy,
    uint256 shares,
    uint256 minBaseAmount,
    address recipient
) external nonReentrant whenNotPaused onlyRole(TREASURY_ROLE)
```

- Burns the caller's basket shares (the caller must hold the balance) and authorises the base asset transfer to `recipient`.
- Applies the slippage guard (`minBaseAmount`) using the cached NAV.

### Events

- `BasketRegistered(uint8 id, address token, uint256 stalenessThreshold, uint256 rebalanceInterval)`
- `BasketAllocationUpdated(uint8 id, bytes32[] assetIds, uint16[] weights)`
- `NAVRefreshed(uint8 id, uint256 nav, uint256 timestamp)`
- `ProofRegistered(uint8 id, bytes32 proofHash, string uri)`
- `MintExecuted` / `RedeemExecuted` with detailed accounting fields.

### Errors

- `BasketAlreadyRegistered`, `BasketNotConfigured` – gating lifecycle order.
- `InvalidWeightsSum` – weights must total 10,000 bps.
- `OracleStale`, `OraclePriceMissing`, `OraclePriceDegraded` – price validation failures.
- `ProofNotRegistered`, `ProofRequired`, `ProofAlreadyConsumed`, `ProofMismatch` – attestazione mancante, riutilizzata o errata.
- `InvalidAmount`, `InvalidSlippage`, `InvalidBaseAsset`.

## BasketToken

Minimal ERC20 controlled by the manager.

```solidity
contract BasketToken is ERC20, AccessControl
```

### Roles

| Role                 | Description                                                                   |
| -------------------- | ----------------------------------------------------------------------------- |
| `DEFAULT_ADMIN_ROLE` | Assigned to the deployer (typically BasketManager admin) for role management. |
| `MANAGER_ROLE`       | Granted to `BasketManager`; authorizes mint/burn.                             |

### Public API

- `mint(address to, uint256 amount)` – callable solely by `MANAGER_ROLE` (`BasketManager`).
- `burn(address from, uint256 amount)` – callable solely by `MANAGER_ROLE` (`BasketManager`).

Events emitted sono quelli standard ERC20 (transfer/approval).

## Testing Mocks

### MockERC20

Lightweight ERC20 with configurable decimals and unrestricted `mint`. Used to simulate underlying reserve asset or external tokens in tests.

### MockMedianOracle

In-memory price oracle implementing `IMedianOracle` with role-gated updates:

- Constructor accepts an admin address; the admin is granted both `DEFAULT_ADMIN_ROLE` and `FEED_ROLE`.
- `setPrice(bytes32 assetId, uint256 price, uint256 timestamp, uint8 decimals, bool degraded)` – restricted to `FEED_ROLE`.
- `getPrice(bytes32 assetId)` / `getPriceData(bytes32 assetId)` – return the stored tuple or zero values if unset.
- `hasPrice(bytes32 assetId)` – convenience helper for scripts before configuring allocations.

## Interfaces

- `IMedianOracle` – expected oracle interface consumed by `BasketManager`.

The basket contract suite is intentionally compact compared to the deprecated AsiaFlex stack. Use the TypeChain typings under `typechain-types/` for end-to-end integration with the operational scripts in `scripts/ops/`.
