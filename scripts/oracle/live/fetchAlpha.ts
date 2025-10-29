import axios from "axios";
import { RateLimiter, withBackoff, DEFAULT_BACKOFF } from "./rateLimiter";
import { alphaMappings } from "./symbolMap";

const API_KEY = process.env.ALPHA_VANTAGE_API_KEY || process.env.ALPHA_VANTAGE_KEY;
const limiter = new RateLimiter(15000); // 4 calls/minute to stay under free quota

if (!API_KEY) {
  console.warn("⚠️  ALPHA_VANTAGE_API_KEY not set; Alpha fetcher will fail.");
}

const shouldRetry = (error: unknown): boolean => {
  if (!axios.isAxiosError(error)) return false;
  const status = error.response?.status ?? 0;
  if (status === 429 || status === 503) return true;
  // Alpha returns 200 with a Note when throttled
  const message = (error.response?.data?.Note ?? error.response?.data?.Information) as string | undefined;
  return Boolean(message && message.includes("frequency") || message?.includes("limit"));
};

const parsePrice = (value: unknown): number => {
  const price = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("invalid price");
  }
  return price;
};

export async function fetchAlpha(symbol: string): Promise<number> {
  if (!API_KEY) {
    throw new Error("ALPHA_VANTAGE_API_KEY missing");
  }
  const mapping = alphaMappings[symbol.toUpperCase()];
  if (!mapping) {
    throw new Error(`No AlphaVantage mapping for ${symbol}`);
  }

  return withBackoff(
    () =>
      limiter.schedule(async () => {
        if (mapping.kind === "fx" || mapping.kind === "commodity" || mapping.kind === "crypto") {
          const resp = await axios.get("https://www.alphavantage.co/query", {
            params: {
              function: "CURRENCY_EXCHANGE_RATE",
              from_currency: mapping.kind === "crypto" ? mapping.symbol : mapping.from,
              to_currency: mapping.kind === "crypto" ? mapping.market : mapping.to,
              apikey: API_KEY,
            },
            timeout: 5000,
          });
          const payload = resp.data?.["Realtime Currency Exchange Rate"];
          if (!payload) {
            const note = resp.data?.Note || resp.data?.Information || JSON.stringify(resp.data);
            throw new Error(note || "missing payload");
          }
          const price = parsePrice(payload["5. Exchange Rate"]);
          return price;
        }

        if (mapping.kind === "equity") {
          const resp = await axios.get("https://www.alphavantage.co/query", {
            params: {
              function: "GLOBAL_QUOTE",
              symbol: mapping.symbol,
              apikey: API_KEY,
            },
            timeout: 5000,
          });
          const payload = resp.data?.["Global Quote"];
          if (!payload) {
            const note = resp.data?.Note || resp.data?.Information || JSON.stringify(resp.data);
            throw new Error(note || "missing payload");
          }
          const price = parsePrice(payload["05. price"] ?? payload["05. Price"]);
          return price;
        }

        throw new Error(`Unsupported mapping kind for ${symbol}`);
      }),
    DEFAULT_BACKOFF,
    shouldRetry,
  );
}

export default fetchAlpha;
