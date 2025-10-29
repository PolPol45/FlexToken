import type { BasketKey, WeightedAssetInput } from "./basket-helpers";
import { sumWeights } from "./basket-helpers";

export type BasketAllocations = Record<BasketKey, WeightedAssetInput[]>;

export const EUFX_SYMBOLS = ["EURUSD", "GBPUSD", "CHFUSD", "SEKUSD", "NOKUSD"] as const;

export const EUFX_ALLOCATION: WeightedAssetInput[] = [
  { symbol: "EURUSD", weight: 4000 },
  { symbol: "GBPUSD", weight: 2500 },
  { symbol: "CHFUSD", weight: 2000 },
  { symbol: "SEKUSD", weight: 1000 },
  { symbol: "NOKUSD", weight: 500 },
];

export const ASFX_ALLOCATION: WeightedAssetInput[] = [
  { symbol: "JPYUSD", weight: 4000 },
  { symbol: "CNYUSD", weight: 2500 },
  { symbol: "KRWUSD", weight: 2000 },
  { symbol: "SGDUSD", weight: 1500 },
];

export const EUBOND_ALLOCATION: WeightedAssetInput[] = [
  { symbol: "BNDX", weight: 6000, isBond: true, accrualBps: 150 },
  { symbol: "IEGA", weight: 4000, isBond: true, accrualBps: 120 },
];

export const ASBOND_ALLOCATION: WeightedAssetInput[] = [
  { symbol: "AGGH", weight: 5000, isBond: true, accrualBps: 140 },
  { symbol: "2821.HK", weight: 5000, isBond: true, accrualBps: 110 },
];

export const EUAS_ALLOCATION: WeightedAssetInput[] = [
  { symbol: "EURUSD", weight: 2000 },
  { symbol: "JPYUSD", weight: 2000 },
  { symbol: "XAUUSD", weight: 2000 },
  { symbol: "BTCUSD", weight: 2000 },
  { symbol: "ETHUSD", weight: 2000 },
];

export const DEFAULT_ALLOCATIONS: BasketAllocations = {
  EUFX: EUFX_ALLOCATION,
  ASFX: ASFX_ALLOCATION,
  EUBOND: EUBOND_ALLOCATION,
  ASBOND: ASBOND_ALLOCATION,
  EUAS: EUAS_ALLOCATION,
};

export function validateTotalWeight(key: BasketKey, allocation: WeightedAssetInput[]): void {
  const total = sumWeights(allocation);
  if (total !== 10_000) {
    throw new Error(`Weights for ${key} must sum to 10,000 bps. Current total: ${total}`);
  }
}

export function assertCanonicalEufxAllocation(allocation: WeightedAssetInput[]): void {
  const expected = [...EUFX_SYMBOLS].sort();
  const provided = allocation.map((asset) => asset.symbol.toUpperCase()).sort();
  if (JSON.stringify(expected) !== JSON.stringify(provided)) {
    throw new Error(`EUFX allocation must match ${expected.join(", ")} (received ${provided.join(", ")})`);
  }
  validateTotalWeight("EUFX", allocation);
}
