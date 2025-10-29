import { readFileSync } from "fs";
import { resolve } from "path";

export interface EcbQuote {
  readonly price: number;
  readonly timestamp: string;
}

type EcbDataset = Record<string, EcbQuote>;

const DATASET_PATH = "data/feeds/ecb-fx.json";

let cache: EcbDataset | undefined;

function loadDataset(): EcbDataset {
  if (cache) {
    return cache;
  }
  const absolute = resolve(DATASET_PATH);
  const raw = readFileSync(absolute, "utf8");
  const parsed = JSON.parse(raw) as EcbDataset;
  const normalized: EcbDataset = {};
  for (const [symbol, quote] of Object.entries(parsed)) {
    if (typeof quote?.price !== "number") continue;
    normalized[symbol.toUpperCase()] = {
      price: quote.price,
      timestamp: quote.timestamp ?? new Date().toISOString(),
    };
  }
  cache = normalized;
  return normalized;
}

export function getEcbQuote(symbol: string): EcbQuote | null {
  const dataset = loadDataset();
  const quote = dataset[symbol.toUpperCase()];
  return quote ?? null;
}

export function resetEcbCache(): void {
  cache = undefined;
}
