# AsiaFlex Live Feed Setup

This guide describes how to run the live-only price pipeline implemented under `scripts/oracle/live/`.

## 1. Required Environment Variables

Set the following in your `.env` and reload them (`source .env`):

```
TWELVEDATA_API_KEY=<twelvedata key>
ALPHAVANTAGE_API_KEY=<alpha key>
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json
SHEET_ID=<google-sheet-id>
```

- **TWELVEDATA_API_KEY** – obtain from https://twelvedata.com/ (free tier works but rate limit is tight).
- **ALPHAVANTAGE_API_KEY** – create at https://www.alphavantage.co/support/#api-key.
- **GOOGLE_APPLICATION_CREDENTIALS** – path to a Google Cloud service account JSON file with the Sheets API enabled.
- **SHEET_ID** – ID of the Google Sheet containing `GOOGLEFINANCE` formulas (see below).

## 2. Google Sheets Setup

1. Create a new Google Sheet (e.g. `AsiaFlex Live Prices`).
2. In column B place the following formulas:

| Row | Symbol  | Formula                                   |
|-----|---------|-------------------------------------------|
| 2   | EURUSD  | `=GOOGLEFINANCE("CURRENCY:EURUSD")`       |
| 3   | GBPUSD  | `=GOOGLEFINANCE("CURRENCY:GBPUSD")`       |
| 4   | CHFUSD  | `=GOOGLEFINANCE("CURRENCY:CHFUSD")`       |
| 5   | SEKUSD  | `=GOOGLEFINANCE("CURRENCY:SEKUSD")`       |
| 6   | NOKUSD  | `=GOOGLEFINANCE("CURRENCY:NOKUSD")`       |
| 7   | JPYUSD  | `=GOOGLEFINANCE("CURRENCY:JPYUSD")`       |
| 8   | CNYUSD  | `=GOOGLEFINANCE("CURRENCY:CNYUSD")`       |
| 9   | KRWUSD  | `=GOOGLEFINANCE("CURRENCY:KRWUSD")`       |
| 10  | SGDUSD  | `=GOOGLEFINANCE("CURRENCY:SGDUSD")`       |
| 11  | PLNUSD  | `=GOOGLEFINANCE("CURRENCY:PLNUSD")`       |
| 12  | INRUSD  | `=GOOGLEFINANCE("CURRENCY:INRUSD")`       |
| 13  | BNDX    | `=GOOGLEFINANCE("NYSEARCA:BNDX")`         |
| 14  | IEGA    | `=GOOGLEFINANCE("BIT:IEGA")`              |
| 15  | AGGH    | `=GOOGLEFINANCE("LON:AGGH")`              |
| 16  | 2821.HK | `=GOOGLEFINANCE("HKG:2821")`              |
| 17  | XAUUSD  | `=GOOGLEFINANCE("CURRENCY:XAUUSD")`       |
| 18  | BTCUSD  | `=GOOGLEFINANCE("CURRENCY:BTCUSD")`       |
| 19  | ETHUSD  | `=GOOGLEFINANCE("CURRENCY:ETHUSD")`       |

3. Share the sheet with the service account email (found in the JSON credentials).

The code expects the sheet ranges `Prices!B2` … `Prices!B19`. Adjust `scripts/oracle/live/symbolMap.ts` if your layout differs.

## 3. Running a Snapshot

```bash
npx ts-node scripts/oracle/live/runSnapshot.ts
```

Output example:

```
=== Live Price Snapshot ===
EURUSD      1.162543  via Yahoo   ✅ Yahoo
GBPUSD      1.330487  via Twelve  ⚠️ Yahoo → ✅ Twelve
...
```

If a symbol cannot be priced by any feeder the script exits with code 1 and prints each failure reason.

## 4. Integrating with set-oracle-prices.ts

Use `getPrice(symbol)` from `scripts/oracle/live/getPrice.ts` inside the oracle seeding script. The function returns `{ price, provider, attempts }` and throws if all feeders fail.

Example:

```ts
import { getPrice } from "../oracle/live/getPrice";

const { price, provider } = await getPrice("EURUSD");
console.log(`EURUSD -> ${price} via ${provider}`);
```

## 5. Provider Notes

- **Yahoo** – free, high rate limits; enforce spacing (1 req/sec) and retries with exponential backoff.
- **TwelveData** – requires API key; use endpoints such as `price?symbol=EUR/USD`.
- **Google Sheets** – piggybacks on `GOOGLEFINANCE()`. The service account must have read access.
- **Alpha Vantage** – final safety net; limited to 5 calls/minute on free tier.

## 6. Future Improvements

- Add CoinGecko (free REST) as alternate crypto feed.
- Introduce batching for Google Sheets using `batchGet` to reduce quota usage.
- Instrument metrics/alerting around provider failures.
- Optionally add paid feeds (TwelveData Pro, Xignite, Refinitiv) for ETFs to avoid Google reliance.
