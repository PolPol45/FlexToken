/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Lightweight oracle feed fetcher with multi-provider fallback and caching.
 *
 * Features
 *  - Provider chain: Yahoo → Google → Cache
 *  - JSON backing store (config/oracle/prices.json)
 *  - Feed status log (logs/feed_status.json)
 *  - In-memory cache with TTL to avoid rate limits
 *  - CLI mode to print all asset prices with provider trace
 *
 * This module is plug-and-play for AsiaFlex: call `getPrice(symbol)` wherever
 * price data is needed (e.g., inside set-oracle-prices.ts).
 */

import axios from "axios";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

type Provider = "Yahoo" | "Google" | "Cache";

type CacheEntry = {
  readonly price: number;
  readonly provider: Provider;
  readonly timestamp: number;
};

type PriceBook = Record<string, { price: number; updatedAt: string; provider?: Provider }>;

type FeedStatus = Record<
  string,
  {
    provider: Provider | null;
    price: number | null;
    timestamp: string;
    note?: string;
  }
>;

const PROJECT_ROOT = resolve(__dirname, "..", "..");
const PRICE_BOOK_PATH = resolve(PROJECT_ROOT, "config", "oracle", "prices.json");
const LOG_DIR = resolve(PROJECT_ROOT, "logs");
const FEED_STATUS_PATH = resolve(LOG_DIR, "feed_status.json");

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const REQUEST_TIMEOUT_MS = 4000;

const inMemoryCache: Map<string, CacheEntry> = new Map();

/**
 * Yahoo Finance tickers.
 * For ETFs listed outside US, suffix with exchange code:
 *   - Amsterdam: .AS  (IEGA.AS, AGGH.AS)
 *   - Hong Kong: .HK (2821.HK)
 *   - FX pairs require '=X' suffix.
 * Reference: https://finance.yahoo.com/lookup
 */
const yahooTickerMap: Record<string, string> = {
  EURUSD: "EURUSD=X",
  GBPUSD: "GBPUSD=X",
  CHFUSD: "CHFUSD=X",
  SEKUSD: "SEKUSD=X",
  NOKUSD: "NOKUSD=X",
  JPYUSD: "JPYUSD=X",
  CNYUSD: "CNYUSD=X",
  KRWUSD: "KRWUSD=X",
  SGDUSD: "SGDUSD=X",
  PLNUSD: "USDPLN=X", // note: inverted, handled in conversion map
  INRUSD: "USDINR=X",
  BNDX: "BNDX",
  IEGA: "IEGA.AS",
  AGGH: "AGGH.AS",
  "2821.HK": "2821.HK",
  XAUUSD: "XAUUSD=X",
  BTCUSD: "BTC-USD",
  ETHUSD: "ETH-USD",
};

// Symbols that require inversion when fetched via USDXXX
const invertPrice: Set<string> = new Set(["PLNUSD", "INRUSD"]);

/**
 * Google Finance tickers.
 * Use `EXCHANGE:TICKER` for non-US listings (e.g., AMS:IEGA, HKG:2821).
 * FX pairs adopt the standard CURRENCY-PAIR notation (EUR-USD).
 */
const googleTickerMap: Record<string, string> = {
  EURUSD: "EUR-USD",
  GBPUSD: "GBP-USD",
  CHFUSD: "CHF-USD",
  SEKUSD: "SEK-USD",
  NOKUSD: "NOK-USD",
  JPYUSD: "JPY-USD",
  CNYUSD: "CNY-USD",
  KRWUSD: "KRW-USD",
  SGDUSD: "SGD-USD",
  PLNUSD: "PLN-USD",
  INRUSD: "INR-USD",
  BNDX: "NYSEARCA:BNDX",
  IEGA: "AMS:IEGA",
  AGGH: "AMS:AGGH",
  "2821.HK": "HKG:2821",
  XAUUSD: "XAU-USD",
  BTCUSD: "BTC-USD",
  ETHUSD: "ETH-USD",
};

export const oracleFeeds: Record<string, Provider[]> = {
  EURUSD: ["Yahoo", "Google", "Cache"],
  GBPUSD: ["Yahoo", "Google", "Cache"],
  CHFUSD: ["Yahoo", "Google", "Cache"],
  SEKUSD: ["Yahoo", "Google", "Cache"],
  NOKUSD: ["Yahoo", "Google", "Cache"],
  JPYUSD: ["Yahoo", "Google", "Cache"],
  CNYUSD: ["Yahoo", "Google", "Cache"],
  KRWUSD: ["Yahoo", "Google", "Cache"],
  SGDUSD: ["Yahoo", "Google", "Cache"],
  PLNUSD: ["Yahoo", "Google", "Cache"],
  INRUSD: ["Yahoo", "Google", "Cache"],
  BNDX: ["Yahoo", "Cache"],
  IEGA: ["Google", "Yahoo", "Cache"],
  AGGH: ["Yahoo", "Cache"],
  "2821.HK": ["Yahoo", "Cache"],
  XAUUSD: ["Yahoo", "Google", "Cache"],
  BTCUSD: ["Yahoo", "Cache"],
  ETHUSD: ["Yahoo", "Cache"],
};

function ensureDirs(): void {
  if (!existsSync(LOG_DIR)) {
    mkdirSync(LOG_DIR, { recursive: true });
  }
  const priceDir = resolve(PRICE_BOOK_PATH, "..");
  if (!existsSync(priceDir)) {
    mkdirSync(priceDir, { recursive: true });
  }
}

function readJSON<T>(filePath: string, fallback: T): T {
  try {
    if (!existsSync(filePath)) {
      return fallback;
    }
    const data = readFileSync(filePath, "utf-8");
    return JSON.parse(data) as T;
  } catch (err) {
    console.warn(`Failed to read ${filePath}: ${(err as Error).message}`);
    return fallback;
  }
}

function writeJSON(filePath: string, payload: unknown): void {
  try {
    ensureDirs();
    writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, "utf-8");
  } catch (err) {
    console.warn(`Failed to write ${filePath}: ${(err as Error).message}`);
  }
}

function loadPriceBook(): PriceBook {
  return readJSON<PriceBook>(PRICE_BOOK_PATH, {});
}

function savePriceBook(priceBook: PriceBook): void {
  writeJSON(PRICE_BOOK_PATH, priceBook);
}

function loadFeedStatus(): FeedStatus {
  return readJSON<FeedStatus>(FEED_STATUS_PATH, {});
}

function saveFeedStatus(status: FeedStatus): void {
  writeJSON(FEED_STATUS_PATH, status);
}

function setCache(symbol: string, price: number, provider: Provider): void {
  inMemoryCache.set(symbol, { price, provider, timestamp: Date.now() });
}

function getCache(symbol: string): CacheEntry | null {
  const cached = inMemoryCache.get(symbol);
  if (!cached) return null;
  if (Date.now() - cached.timestamp > CACHE_TTL_MS) {
    inMemoryCache.delete(symbol);
    return null;
  }
  return cached;
}

async function fetchYahoo(symbol: string): Promise<number | null> {
  const ticker = yahooTickerMap[symbol];
  if (!ticker) return null;
  try {
    const resp = await axios.get("https://query1.finance.yahoo.com/v7/finance/quote", {
      params: { symbols: ticker },
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        "User-Agent": "Mozilla/5.0 (AsiaFlex Oracle)",
        Accept: "application/json,text/javascript,*/*;q=0.01",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://finance.yahoo.com/",
      },
    });
    const result = resp.data?.quoteResponse?.result?.[0];
    const price = result?.regularMarketPrice;
    if (typeof price !== "number" || price <= 0) {
      throw new Error("invalid price");
    }
    return invertPrice.has(symbol) ? 1 / price : price;
  } catch (error) {
    throw new Error(`Yahoo error (${symbol}): ${(error as Error).message}`);
  }
}

async function fetchGoogle(symbol: string): Promise<number | null> {
  const ticker = googleTickerMap[symbol];
  if (!ticker) return null;
  try {
    const url = `https://www.google.com/finance/quote/${encodeURIComponent(ticker)}`;
    const resp = await axios.get(url, {
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        "User-Agent": "Mozilla/5.0 (AsiaFlex Oracle)",
      },
    });
    const html = resp.data as string;
    const priceMatch = html.match(/"price":{"fmt":"([^"]+)"}/) ?? html.match(/data-last-price="([^"]+)"/);
    if (!priceMatch) throw new Error("price markers not found");
    const price = Number.parseFloat(priceMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(price) || price <= 0) throw new Error("invalid price");
    return invertPrice.has(symbol) ? 1 / price : price;
  } catch (error) {
    throw new Error(`Google error (${symbol}): ${(error as Error).message}`);
  }
}

function fetchCached(symbol: string, priceBook: PriceBook): number | null {
  const entry = getCache(symbol);
  if (entry) {
    return entry.price;
  }
  const bookEntry = priceBook[symbol];
  if (bookEntry && typeof bookEntry.price === "number") {
    setCache(symbol, bookEntry.price, "Cache");
    return bookEntry.price;
  }
  return null;
}

function updateLogs(symbol: string, provider: Provider | null, price: number | null, note?: string): void {
  const status = loadFeedStatus();
  status[symbol] = {
    provider,
    price,
    timestamp: new Date().toISOString(),
    ...(note ? { note } : {}),
  };
  saveFeedStatus(status);
}

export async function getPrice(symbol: string): Promise<{ price: number; provider: Provider }> {
  const upper = symbol.toUpperCase();
  const priceBook = loadPriceBook();
  const chain = oracleFeeds[upper];
  if (!chain) {
    throw new Error(`Symbol ${upper} not configured in oracleFeeds`);
  }

  // return from warm cache immediately
  const cached = getCache(upper);
  if (cached) {
    updateLogs(upper, cached.provider, cached.price, "in-memory cache hit");
    return { price: cached.price, provider: cached.provider };
  }

  for (const provider of chain) {
    try {
      let value: number | null = null;
      if (provider === "Yahoo") value = await fetchYahoo(upper);
      if (provider === "Google") value = await fetchGoogle(upper);
      if (provider === "Cache") value = fetchCached(upper, priceBook);

      if (value !== null && Number.isFinite(value)) {
        setCache(upper, value, provider);
        priceBook[upper] = {
          price: value,
          updatedAt: new Date().toISOString(),
          provider,
        };
        savePriceBook(priceBook);
        updateLogs(upper, provider, value);
        return { price: value, provider };
      }
      updateLogs(upper, null, null, `${provider} returned null`);
    } catch (error) {
      updateLogs(upper, null, null, `${provider} error: ${(error as Error).message}`);
    }
  }

  throw new Error(`All providers failed for ${upper}; no cached value available.`);
}

// -------------- Utility / CLI --------------

const asciiStatusSymbol = (status: "ok" | "warn" | "fail"): string => {
  switch (status) {
    case "ok":
      return "✅";
    case "warn":
      return "⚠️";
    default:
      return "❌";
  }
};

async function printAllPrices(): Promise<void> {
  const rows: Array<{ symbol: string; price: string; provider: Provider; chain: string }> = [];
  for (const symbol of Object.keys(oracleFeeds)) {
    const chain = oracleFeeds[symbol];
    const statusParts: string[] = [];
    let price = "n/a";
    let provider: Provider = "Cache";
    try {
      const result = await getPrice(symbol);
      price = result.price.toFixed(6);
      provider = result.provider;
      for (const prov of chain) {
        statusParts.push(`${prov === provider ? asciiStatusSymbol("ok") : asciiStatusSymbol("warn")} ${prov}`);
        if (prov === provider) break;
      }
    } catch (error) {
      statusParts.push(`${asciiStatusSymbol("fail")} ${chain.join(" → ")}`);
      price = (error as Error).message;
    }
    rows.push({
      symbol,
      price,
      provider,
      chain: statusParts.join(" | "),
    });
  }

  const table = rows
    .map((r) => `${r.symbol.padEnd(8)} ${r.price.padStart(12)}  via ${r.provider.padEnd(6)}  ${r.chain}`)
    .join("\n");
  console.log("\n=== AsiaFlex Price Snapshot ===");
  console.log(table);
  console.log();
}

if (require.main === module) {
  ensureDirs();
  printAllPrices().catch((error) => {
    console.error("Price fetch failed:", error);
    process.exitCode = 1;
  });
}

export default getPrice;
