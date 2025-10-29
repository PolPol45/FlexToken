import axios from "axios";
import { RateLimiter, withBackoff, DEFAULT_BACKOFF } from "./rateLimiter";
import { resolveTicker, yahooTickers } from "./symbolMap";

const limiter = new RateLimiter(1000);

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

export async function fetchYahoo(symbol: string): Promise<number> {
  const candidates = resolveTicker(yahooTickers, symbol.toUpperCase());
  let lastError: Error | undefined;

  for (const ticker of candidates) {
    try {
      const price = await withBackoff(
        () =>
          limiter.schedule(async () => {
            const resp = await axios.get("https://query1.finance.yahoo.com/v7/finance/quote", {
              params: { symbols: ticker },
              timeout: 4000,
              headers: {
                "User-Agent": "Mozilla/5.0 (AsiaFlex Oracle)",
                Accept: "application/json,text/javascript,*/*;q=0.01",
                "Accept-Language": "en-US,en;q=0.9",
                Referer: "https://finance.yahoo.com/",
              },
            });
            const result = resp.data?.quoteResponse?.result?.[0];
            if (!result) {
              throw new Error("empty result");
            }
            return parsePrice(result.regularMarketPrice);
          }),
        DEFAULT_BACKOFF,
        shouldRetry,
      );
      return price;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw new Error(`Yahoo failed for ${symbol}: ${lastError?.message ?? "no ticker"}`);
}

export default fetchYahoo;
