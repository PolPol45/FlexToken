import fetchYahoo from "./fetchYahoo";
import fetchTwelve from "./fetchTwelve";
import fetchGoogle from "./fetchGoogle";
import fetchAlpha from "./fetchAlpha";
import { oracleFeeds, FeedName } from "./oracleFeeds";

export type FeedAttempt = {
  provider: FeedName;
  success: boolean;
  error?: string;
};

export type PriceResult = {
  symbol: string;
  price: number;
  provider: FeedName;
  attempts: FeedAttempt[];
};

const fetcherMap: Record<FeedName, (symbol: string) => Promise<number>> = {
  Yahoo: fetchYahoo,
  Twelve: fetchTwelve,
  Google: fetchGoogle,
  Alpha: fetchAlpha,
};

export async function getPrice(symbol: string): Promise<PriceResult> {
  const upper = symbol.toUpperCase();
  const feeds = oracleFeeds[upper];
  if (!feeds) {
    throw new Error(`Symbol ${upper} not configured in oracleFeeds`);
  }

  const attempts: FeedAttempt[] = [];
  for (const provider of feeds) {
    const fetcher = fetcherMap[provider];
    if (!fetcher) {
      attempts.push({ provider, success: false, error: "fetcher not implemented" });
      continue;
    }
    try {
      const price = await fetcher(upper);
      attempts.push({ provider, success: true });
      return { symbol: upper, price, provider, attempts };
    } catch (error) {
      attempts.push({ provider, success: false, error: (error as Error).message });
    }
  }

  const errors = attempts.map((a) => `${a.provider}: ${a.error ?? "unknown"}`).join("; ");
  const failure = new Error(`No live price for ${upper}. Attempts: ${errors}`);
  (failure as Error & { attempts?: FeedAttempt[] }).attempts = attempts;
  throw failure;
}

export default getPrice;
