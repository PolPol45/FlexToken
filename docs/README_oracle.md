# AsiaFlex Oracle Operations

## 1. Pricing Pipeline Overview

`scripts/ops/set-oracle-prices.ts` refreshes the on-chain `MedianOracle` by probing a cascade of data vendors for every symbol required by the basket suite.

```bash
ORACLE_PRICE_CONFIG=config/oracle/prices.sepolia.json \
ORACLE_AGGREGATOR_CONFIG=config/oracle/aggregators.sepolia.json \
npx ts-node scripts/ops/set-oracle-prices.ts
```

Provider chain per request:

1. **Yahoo Finance (REST)** – fast, unauthenticated, but heavily rate-limited.
2. **FinancialModelingPrep (REST)** – free tier, provides FX/equity quotes.
3. **Alpha Vantage (REST)** – currency and crypto coverage with API key.
4. **TwelveData (REST)** – configurable plan; main fallback for FX and metals.
5. **Google Finance** – HTML scrape, no SLA.
6. **Polygon.io** – FX/crypto coverage when API key is present.
7. **Chainlink Aggregator** – on-chain feed (only for certain symbols on mainnet).
8. **Cached Value** – the last price stored in `config/oracle/prices.<net>.json`.

Errors at any layer automatically trigger the next provider; when the cascade is exhausted the cached value is reused.

---

## 2. Asset Coverage

| Class     | Symbols                                              | Primary Vendor     | Fallbacks                              |
|-----------|------------------------------------------------------|--------------------|----------------------------------------|
| FX        | EURUSD, GBPUSD, CHFUSD, SEKUSD, NOKUSD, JPYUSD, CNYUSD, KRWUSD, SGDUSD, PLNUSD, INRUSD | Alpha Vantage      | TwelveData → Yahoo → Cached            |
| ETF (EU)  | BNDX, IEGA                                           | TwelveData (paid)  | Cached                                  |
| ETF (Asia)| AGGH, 2821.HK                                        | TwelveData (paid)  | Cached                                  |
| Commodity | XAUUSD                                               | TwelveData         | Alpha Vantage → Cached                 |
| Crypto    | BTCUSD, ETHUSD                                       | Alpha Vantage      | TwelveData → Polygon → Cached          |
| Cash      | CASHUSD (synthetic)                                  | Cached (=1.0)      | N/A                                     |

> **Note:** Free tiers for IEGA, AGGH, 2821.HK are unreliable. Plan upgrades or exchange feeds are required for live data.

---

## 3. Network & Environment Setup

### Local Node (recommended for testing)
```bash
npx hardhat node
export HARDHAT_NETWORK=localhost
```

### Testnet (Sepolia)
```bash
export HARDHAT_NETWORK=sepolia
```

### `.env` essentials
```ini
BASKET_MANAGER=<address>
BASE_ASSET=<address>
ORACLE=<address>
TOK_EUFX=<address>
TOK_ASFX=<address>
TOK_EUBOND=<address>
TOK_ASBOND=<address>
TOK_EUAS=<address>

TWELVEDATA_API_KEY=...
FMP_API_KEY=o0uzAEDWMjREBUPkdb1lLkEI0oQZ6Jbr
ALPHA_VANTAGE_API_KEY=BT6W0FHWOHQSOEO7
POLYGON_API_KEY=...

ORACLE_PRICE_CONFIG=config/oracle/prices.sepolia.json
ORACLE_AGGREGATOR_CONFIG=config/oracle/aggregators.sepolia.json
LIVE_PRICE_MODE=true
```

Always refresh the environment after each deploy:
```bash
source .env
```

---

## 4. Local Deploy & Oracle Refresh

```bash
# 1. Start local node (new terminal)
npx hardhat node

# 2. Deploy contracts (new terminal)
source .env
npx ts-node scripts/deploy/deploy-basket-manager.ts
npx ts-node scripts/deploy/deploy-basket-tokens.ts
# copy printed addresses into .env, then:
source .env

# 3. Seed oracle prices
ORACLE_PRICE_CONFIG=config/oracle/prices.sepolia.json \
ORACLE_AGGREGATOR_CONFIG=config/oracle/aggregators.sepolia.json \
npx ts-node scripts/ops/set-oracle-prices.ts

# 4. Register baskets / sync configs
npx ts-node scripts/ops/register-baskets.ts
```

If you are offline or hitting rate limits, temporarily flip `LIVE_PRICE_MODE=false` to reuse the cached JSON values.

---

## 5. Feed Assignment Strategy

```ts
export type OracleFeedSpec = {
  primary: "alpha" | "twelve" | "fmp" | "yahoo";
  fallbacks: ("alpha" | "twelve" | "fmp" | "google" | "polygon" | "chainlink" | "cache")[];
};

export const ORACLE_FEEDS: Record<string, OracleFeedSpec> = {
  EURUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  GBPUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  CHFUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  SEKUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  NOKUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  JPYUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  CNYUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  KRWUSD: { primary: "alpha", fallbacks: ["twelve", "yahoo", "cache"] },
  SGDUSD: { primary: "twelve", fallbacks: ["alpha", "yahoo", "cache"] },
  PLNUSD: { primary: "alpha", fallbacks: ["twelve", "cache"] },
  INRUSD: { primary: "alpha", fallbacks: ["twelve", "cache"] },
  BNDX: { primary: "twelve", fallbacks: ["cache"] },
  IEGA: { primary: "twelve", fallbacks: ["cache"] },
  AGGH: { primary: "twelve", fallbacks: ["cache"] },
  "2821.HK": { primary: "twelve", fallbacks: ["cache"] },
  XAUUSD: { primary: "twelve", fallbacks: ["alpha", "cache"] },
  BTCUSD: { primary: "alpha", fallbacks: ["twelve", "polygon", "cache"] },
  ETHUSD: { primary: "alpha", fallbacks: ["twelve", "polygon", "cache"] },
  CASHUSD: { primary: "cache", fallbacks: [] },
};
```

### Provider Table

| Class     | Primary          | Secondary           | Tertiary            | Notes                                      |
|-----------|------------------|---------------------|---------------------|--------------------------------------------|
| FX        | Alpha Vantage    | TwelveData          | Yahoo / cache       | Stagger requests to respect rate limits    |
| ETF (EU)  | TwelveData       | Cached manual input | –                   | Prefer paid plan or direct exchange feed   |
| ETF (Asia)| TwelveData       | Cached manual input | –                   | Same as above                              |
| Commodity | TwelveData       | Alpha Vantage       | Cached              | Consider Chainlink mainnet for prod        |
| Crypto    | Alpha Vantage    | TwelveData          | Polygon / Cached    | Polygon requires `POLYGON_API_KEY`         |

---

## 6. Operational Tips

1. **Avoid burst calls** – the script serialises TwelveData requests, but schedule runs during off-peak hours to reduce 429/403 responses.
2. **Cache aggressively** – keep `config/oracle/prices.*.json` under version control as a fallback; consider Redis/SQLite if you run scheduled jobs.
3. **Manual ETF refresh** – until you onboard a premium feed, update IEGA/AGGH/2821.HK prices manually before calling `set-oracle-prices.ts`.
4. **Monitor network target** – a mismatched `HARDHAT_NETWORK` / `DEFAULT_NETWORK` is the most common cause of “oracle not deployed” errors.

---

## 7. Best Practices

- Re-run `source .env` after every deploy to avoid stale addresses.
- Use cron or a queue worker to run price updates incrementally (e.g., every hour with exponential backoff).
- Keep audit logs of which provider supplied each price for traceability.
- Upgrade or diversify ETF data sources before going live to eliminate manual steps.
