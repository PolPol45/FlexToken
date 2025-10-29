import axios from "axios";
import { ethers } from "../hardhat-runtime";
import { readFileSync } from "fs";
import { resolve } from "path";

type Provider = "yahoo" | "fmp" | "alpha" | "twelve" | "google" | "polygon" | "chainlink";

export interface LivePriceOptions {
  readonly symbol: string;
  readonly yahooTicker?: string;
  readonly googleTicker?: string;
  readonly polygonTicker?: string;
  readonly twelveTicker?: string;
  readonly fmpTicker?: string;
  readonly alphaTicker?: string;
  readonly chainlinkConfigPath?: string;
  readonly invertChainlink?: boolean;
}

export interface LivePriceResult {
  readonly symbol: string;
  readonly price: string;
  readonly decimals: number;
  readonly provider: Provider;
  readonly timestamp?: number;
}

type AggregatorEntry = {
  aggregator: string;
  decimals?: number;
  invert?: boolean;
};

type AggregatorConfig = Record<string, AggregatorEntry>;

const YAHOO_TICKER_MAP: Record<string, string> = {
  EURUSD: "EURUSD=X",
  GBPUSD: "GBPUSD=X",
  CHFUSD: "CHFUSD=X",
  SEKUSD: "SEKUSD=X",
  NOKUSD: "NOKUSD=X",
  JPYUSD: "JPYUSD=X",
  XAUUSD: "XAUUSD=X",
  BTCUSD: "BTC-USD",
  ETHUSD: "ETH-USD",
};

const POLYGON_TICKER_MAP: Record<string, string> = {
  EURUSD: "C:EURUSD",
  GBPUSD: "C:GBPUSD",
  CHFUSD: "C:CHFUSD",
  SEKUSD: "C:SEKUSD",
  NOKUSD: "C:NOKUSD",
  JPYUSD: "C:JPYUSD",
  XAUUSD: "C:XAUUSD",
  BTCUSD: "X:BTCUSD",
  ETHUSD: "X:ETHUSD",
};

const GOOGLE_FX_URL = "https://www.google.com/finance/quote/";

function buildGoogleTicker(symbol: string): string {
  switch (symbol) {
    case "BTCUSD":
      return "BTC-USD";
    case "ETHUSD":
      return "ETH-USD";
    case "XAUUSD":
      return "XAU-USD";
    default:
      return `${symbol.slice(0, 3)}-${symbol.slice(3)}`;
  }
}

let lastYahooError: string | null = null;
let lastFmpError: string | null = null;
let lastAlphaError: string | null = null;
let lastTwelveError: string | null = null;
let lastGoogleError: string | null = null;
let lastPolygonError: string | null = null;
let lastChainlinkError: string | null = null;
let twelveCooldownUntil = 0;
let twelveLastCallAt = 0;
const TWELVE_RATE_LIMIT_MESSAGE = "run out of api credits";
const TWELVE_MIN_INTERVAL_MS = 8_000;

export async function fetchPriceWithPipeline(options: LivePriceOptions): Promise<LivePriceResult | null> {
  const upperSymbol = options.symbol.toUpperCase();

  const yahoo = await fetchYahooFinance(upperSymbol, options.yahooTicker);
  if (yahoo) return yahoo;
  if (lastYahooError) {
    console.warn(`   ⚠️  Yahoo price unavailable for ${upperSymbol}: ${lastYahooError}`);
  }

  const fmp = await fetchFinancialModelingPrep(upperSymbol, options.fmpTicker);
  if (fmp) return fmp;
  if (lastFmpError) {
    console.warn(`   ⚠️  FMP price unavailable for ${upperSymbol}: ${lastFmpError}`);
  }

  const alpha = await fetchAlphaVantage(upperSymbol, options.alphaTicker);
  if (alpha) return alpha;
  if (lastAlphaError) {
    console.warn(`   ⚠️  AlphaVantage price unavailable for ${upperSymbol}: ${lastAlphaError}`);
  }

  const twelve = await fetchTwelveData(upperSymbol, options.twelveTicker);
  if (twelve) return twelve;
  if (lastTwelveError) {
    console.warn(`   ⚠️  TwelveData price unavailable for ${upperSymbol}: ${lastTwelveError}`);
  }

  const google = await fetchGoogle(upperSymbol, options.googleTicker);
  if (google) return google;
  if (lastGoogleError) {
    console.warn(`   ⚠️  Google price unavailable for ${upperSymbol}: ${lastGoogleError}`);
  }

  const polygon = await fetchPolygon(upperSymbol, options.polygonTicker);
  if (polygon) return polygon;
  if (lastPolygonError) {
    console.warn(`   ⚠️  Polygon price unavailable for ${upperSymbol}: ${lastPolygonError}`);
  }

  const chainlink = await fetchChainlink(upperSymbol, options.chainlinkConfigPath, options.invertChainlink);
  if (chainlink) return chainlink;
  if (lastChainlinkError) {
    console.warn(`   ⚠️  Chainlink price unavailable for ${upperSymbol}: ${lastChainlinkError}`);
  }

  return null;
}

async function fetchTwelveData(symbol: string, ticker?: string, retry = 0): Promise<LivePriceResult | null> {
  lastTwelveError = null;
  try {
    const apiKey = process.env.TWELVEDATA_API_KEY;
    if (!apiKey) return null;
    const twelveSymbol = ticker ?? symbol;
    const now = Date.now();
    if (twelveCooldownUntil > now) {
      const waitMs = twelveCooldownUntil - now;
      console.warn(`   ⏳ Waiting ${Math.ceil(waitMs / 1000)}s for TwelveData cooldown before querying ${symbol}`);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    } else if (twelveLastCallAt !== 0 && now - twelveLastCallAt < TWELVE_MIN_INTERVAL_MS) {
      const waitMs = TWELVE_MIN_INTERVAL_MS - (now - twelveLastCallAt);
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    twelveLastCallAt = Date.now();
    const response = await axios.get("https://api.twelvedata.com/time_series", {
      params: {
        symbol: twelveSymbol,
        interval: "1min",
        outputsize: 1,
        apikey: apiKey,
      },
      timeout: 5000,
    });

    if (!response?.data || response.data.status === "error") {
      const message =
        typeof response?.data?.message === "string"
          ? response.data.message
          : response?.data?.status === "error"
            ? "unknown error"
            : "invalid response";
      if (message && message.toLowerCase().includes(TWELVE_RATE_LIMIT_MESSAGE) && retry < 1) {
        twelveCooldownUntil = Date.now() + 65_000;
        console.warn(`   ⏳ TwelveData rate limit reached for ${symbol}. Cooling down 65s (retry=${retry + 1}).`);
        return fetchTwelveData(symbol, ticker, retry + 1);
      }
      lastTwelveError = message;
      return null;
    }
    const value = Array.isArray(response.data?.values) ? response.data.values[0] : undefined;
    const priceRaw = value?.close;
    if (typeof priceRaw !== "string") {
      lastTwelveError = "missing close price";
      return null;
    }
    const price = Number.parseFloat(priceRaw);
    if (!Number.isFinite(price) || price <= 0) {
      lastTwelveError = "invalid close price";
      return null;
    }
    const timestamp = value?.datetime ? Math.floor(new Date(value.datetime).getTime() / 1000) : undefined;
    return {
      symbol,
      price: price.toString(),
      decimals: 8,
      provider: "twelve",
      timestamp,
    };
  } catch (error) {
    lastTwelveError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

async function fetchYahooFinance(symbol: string, ticker?: string): Promise<LivePriceResult | null> {
  lastYahooError = null;
  try {
    const yahooSymbol = ticker ?? YAHOO_TICKER_MAP[symbol];
    if (!yahooSymbol) return null;
    const url = "https://query1.finance.yahoo.com/v7/finance/quote";
    const response = await axios.get(url, {
      params: { symbols: yahooSymbol },
      timeout: 5000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
        Accept: "application/json,text/javascript,*/*;q=0.01",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: "https://finance.yahoo.com/",
      },
    });
    const result = response?.data?.quoteResponse?.result?.[0];
    const price = result?.regularMarketPrice;
    if (typeof price !== "number" || price <= 0) {
      lastYahooError = "invalid regularMarketPrice";
      return null;
    }
    return {
      symbol,
      price: price.toString(),
      decimals: 8,
      provider: "yahoo",
      timestamp: typeof result?.regularMarketTime === "number" ? result.regularMarketTime : undefined,
    };
  } catch (error) {
    lastYahooError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

function looksLikeFxPair(value: string): boolean {
  return /^[A-Z]{3}[\/]?[A-Z]{3}$/.test(value.replace(/[^A-Za-z]/g, "").toUpperCase());
}

function normalizeFxPair(value: string): { from: string; to: string } | null {
  const cleaned = value.replace(/[^A-Za-z]/g, "").toUpperCase();
  if (cleaned.length !== 6) return null;
  return { from: cleaned.slice(0, 3), to: cleaned.slice(3, 6) };
}

async function fetchFinancialModelingPrep(symbol: string, ticker?: string): Promise<LivePriceResult | null> {
  lastFmpError = null;
  try {
    const apiKey = process.env.FMP_API_KEY;
    if (!apiKey) return null;
    const requested = ticker ?? symbol;
    const isFx = looksLikeFxPair(requested);
    const fmpSymbol = requested.replace(/[^A-Za-z0-9:.]/g, "");
    let price: number | undefined;
    let timestamp: number | undefined;

    if (isFx) {
      const pair = requested.includes("/") ? requested.replace("/", "") : requested;
      const url = `https://financialmodelingprep.com/api/v3/forex/${pair}`;
      const response = await axios.get(url, {
        params: { apikey: apiKey },
        timeout: 5000,
      });
      const data = response?.data;
      price = typeof data?.price === "number" ? data.price : typeof data?.bid === "number" ? data.bid : undefined;
      timestamp =
        typeof data?.timestamp === "number"
          ? Math.floor(data.timestamp)
          : data?.date
            ? Math.floor(new Date(data.date).getTime() / 1000)
            : undefined;
    } else {
      const url = `https://financialmodelingprep.com/api/v3/quote/${encodeURIComponent(fmpSymbol)}`;
      const response = await axios.get(url, {
        params: { apikey: apiKey },
        timeout: 5000,
      });
      const entry = Array.isArray(response?.data) ? response.data[0] : undefined;
      price = typeof entry?.price === "number" ? entry.price : typeof entry?.previousClose === "number" ? entry.previousClose : undefined;
      timestamp = entry?.timestamp ? Number(entry.timestamp) : undefined;
    }

    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
      lastFmpError = "invalid price from FMP";
      return null;
    }

    return {
      symbol,
      price: price.toString(),
      decimals: 8,
      provider: "fmp",
      timestamp,
    };
  } catch (error) {
    lastFmpError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

async function fetchAlphaVantage(symbol: string, ticker?: string): Promise<LivePriceResult | null> {
  lastAlphaError = null;
  try {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY ?? process.env.ALPHA_VANTAGE_KEY;
    if (!apiKey) return null;
    const requested = ticker ?? symbol;
    const fxPair = normalizeFxPair(requested);
    let price: number | undefined;
    let timestamp: number | undefined;

    if (fxPair) {
      const response = await axios.get("https://www.alphavantage.co/query", {
        params: {
          function: "CURRENCY_EXCHANGE_RATE",
          from_currency: fxPair.from,
          to_currency: fxPair.to,
          apikey: apiKey,
        },
        timeout: 5000,
      });
      const payload = response?.data?.["Realtime Currency Exchange Rate"];
      const rate = payload?.["5. Exchange Rate"];
      price = rate !== undefined ? Number(rate) : undefined;
      const time = payload?.["6. Last Refreshed"];
      timestamp = time ? Math.floor(new Date(time).getTime() / 1000) : undefined;
    } else {
      const symbolParam = requested.replace(/\s+/g, "");
      const response = await axios.get("https://www.alphavantage.co/query", {
        params: {
          function: "GLOBAL_QUOTE",
          symbol: symbolParam,
          apikey: apiKey,
        },
        timeout: 5000,
      });
      const payload = response?.data?.["Global Quote"];
      const rate = payload?.["05. price"] ?? payload?.["05. Price"];
      price = rate !== undefined ? Number(rate) : undefined;
      const time = payload?.["07. latest trading day"];
      timestamp = time ? Math.floor(new Date(time).getTime() / 1000) : undefined;
    }

    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
      lastAlphaError = "invalid price from Alpha Vantage";
      return null;
    }

    return {
      symbol,
      price: price.toString(),
      decimals: 8,
      provider: "alpha",
      timestamp,
    };
  } catch (error) {
    lastAlphaError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

async function fetchGoogle(symbol: string, tickerOverride?: string): Promise<LivePriceResult | null> {
  lastGoogleError = null;
  try {
    const ticker = tickerOverride ?? buildGoogleTicker(symbol);
    const url = `${GOOGLE_FX_URL}${ticker}`;
    const response = await axios.get(url, {
      timeout: 5000,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
      },
    });
    const priceMatch = response.data.match(/data-last-price="([^"]+)"/);
    if (!priceMatch) {
      const altMatch = response.data.match(/"price":{"fmt":"([^"]+)"/);
      if (!altMatch) {
        lastGoogleError = "price markers not found in HTML";
        return null;
      }
      const price = Number.parseFloat(altMatch[1]);
      if (!Number.isFinite(price) || price <= 0) return null;
      return {
        symbol,
        price: price.toString(),
        decimals: 8,
        provider: "google",
      };
    }
    const price = Number.parseFloat(priceMatch[1]);
    if (!Number.isFinite(price) || price <= 0) return null;
    return {
      symbol,
      price: price.toString(),
      decimals: 8,
      provider: "google",
    };
  } catch (error) {
    lastGoogleError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

async function fetchPolygon(symbol: string, ticker?: string): Promise<LivePriceResult | null> {
  lastPolygonError = null;
  try {
    const apiKey = process.env.POLYGON_API_KEY;
    if (!apiKey) return null;
    const polygonTicker = ticker ?? POLYGON_TICKER_MAP[symbol];
    if (!polygonTicker) return null;
    const baseUrl = polygonTicker.startsWith("X:")
      ? `https://api.polygon.io/v1/last/crypto/${polygonTicker.slice(2)}`
      : `https://api.polygon.io/v2/aggs/ticker/${polygonTicker}/prev`;
    const response = await axios.get(baseUrl, {
      params: { adjusted: true, apiKey },
      timeout: 5000,
    });
    let price: number | undefined;
    if (polygonTicker.startsWith("X:")) {
      price = response?.data?.last?.price;
    } else {
      price = response?.data?.results?.[0]?.c;
    }
    if (typeof price !== "number" || price <= 0) return null;
    return {
      symbol,
      price: price.toString(),
      decimals: 8,
      provider: "polygon",
      timestamp: response?.data?.results?.[0]?.t ?? response?.data?.last?.timestamp,
    };
  } catch (error) {
    lastPolygonError = error instanceof Error ? error.message : String(error);
    return null;
  }
}

function loadAggregatorConfig(path: string): AggregatorConfig | null {
  try {
    const absolute = resolve(path);
    const raw = readFileSync(absolute, "utf8");
    return JSON.parse(raw) as AggregatorConfig;
  } catch (error) {
    return null;
  }
}

async function fetchChainlink(symbol: string, configPath?: string, invert?: boolean): Promise<LivePriceResult | null> {
  lastChainlinkError = null;
  try {
    if (!configPath) return null;
    const config = loadAggregatorConfig(configPath);
    if (!config) return null;
    const entry = config[symbol];
    if (!entry) return null;
    if (!ethers.isAddress(entry.aggregator)) return null;
    const contract = new ethers.Contract(
      entry.aggregator,
      [
        "function latestRoundData() view returns (uint80,int256,uint256,uint256,uint80)",
        "function decimals() view returns (uint8)",
      ],
      ethers.provider
    );
    const [roundId, answer, , updatedAt] = await contract.latestRoundData();
    if (!roundId || answer === 0n) return null;
    const decimals = entry.decimals ?? Number(await contract.decimals());
    const base = 10n ** BigInt(decimals);
    const effectiveInvert = invert ?? entry.invert ?? false;
    let scaled: bigint;
    if (effectiveInvert) {
      scaled = (base * base) / answer;
    } else {
      scaled = answer;
    }
    const price = ethers.formatUnits(scaled, decimals);
    return {
      symbol,
      price,
      decimals,
      provider: "chainlink",
      timestamp: Number(updatedAt),
    };
  } catch (error) {
    lastChainlinkError = error instanceof Error ? error.message : String(error);
    return null;
  }
}
