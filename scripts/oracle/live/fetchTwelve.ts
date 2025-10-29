import axios from "axios";
import { RateLimiter, withBackoff, DEFAULT_BACKOFF } from "./rateLimiter";
import { resolveTicker, twelveTickers } from "./symbolMap";

const API_KEY = process.env.TWELVEDATA_API_KEY;
const limiter = new RateLimiter(1500); // ~40 req/min, still respect free tier

if (!API_KEY) {
  console.warn("⚠️  TWELVEDATA_API_KEY not set; TwelveData fetcher will always fail.");
}

const shouldRetry = (error: unknown): boolean => {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status ?? 0;
  return status === 429 || status === 503 || status === 502;
};

const parsePrice = (value: unknown): number => {
  const price = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("invalid price");
  }
  return price;
};

export async function fetchTwelve(symbol: string): Promise<number> {
  if (!API_KEY) {
    throw new Error("TWELVEDATA_API_KEY missing");
  }
  const candidates = resolveTicker(twelveTickers, symbol.toUpperCase());
  let lastError: Error | undefined;

  for (const ticker of candidates) {
    try {
      const price = await withBackoff(
        () =>
          limiter.schedule(async () => {
            const resp = await axios.get("https://api.twelvedata.com/price", {
              params: { symbol: ticker, apikey: API_KEY },
              timeout: 4000,
            });
            if (resp.data?.code) {
              throw new Error(resp.data?.message ?? `error code ${resp.data.code}`);
            }
            return parsePrice(resp.data?.price);
          }),
        DEFAULT_BACKOFF,
        shouldRetry,
      );
      return price;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw new Error(`TwelveData failed for ${symbol}: ${lastError?.message ?? "no ticker"}`);
}

export default fetchTwelve;
