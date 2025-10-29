import type { BasketKey, WeightedAssetInput } from "./basket-helpers";
export type BasketAllocations = Record<BasketKey, WeightedAssetInput[]>;
export declare const EUFX_SYMBOLS: readonly ["EURUSD", "GBPUSD", "CHFUSD", "SEKUSD", "NOKUSD"];
export declare const EUFX_ALLOCATION: WeightedAssetInput[];
export declare const ASFX_ALLOCATION: WeightedAssetInput[];
export declare const EUBOND_ALLOCATION: WeightedAssetInput[];
export declare const ASBOND_ALLOCATION: WeightedAssetInput[];
export declare const EUAS_ALLOCATION: WeightedAssetInput[];
export declare const DEFAULT_ALLOCATIONS: BasketAllocations;
export declare function validateTotalWeight(key: BasketKey, allocation: WeightedAssetInput[]): void;
export declare function assertCanonicalEufxAllocation(allocation: WeightedAssetInput[]): void;
//# sourceMappingURL=allocations.d.ts.map