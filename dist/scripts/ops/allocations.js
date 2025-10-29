"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_ALLOCATIONS = exports.EUAS_ALLOCATION = exports.ASBOND_ALLOCATION = exports.EUBOND_ALLOCATION = exports.ASFX_ALLOCATION = exports.EUFX_ALLOCATION = exports.EUFX_SYMBOLS = void 0;
exports.validateTotalWeight = validateTotalWeight;
exports.assertCanonicalEufxAllocation = assertCanonicalEufxAllocation;
const basket_helpers_1 = require("./basket-helpers");
exports.EUFX_SYMBOLS = ["EURUSD", "GBPUSD", "CHFUSD", "SEKUSD", "NOKUSD"];
exports.EUFX_ALLOCATION = [
    { symbol: "EURUSD", weight: 4000 },
    { symbol: "GBPUSD", weight: 2500 },
    { symbol: "CHFUSD", weight: 2000 },
    { symbol: "SEKUSD", weight: 1000 },
    { symbol: "NOKUSD", weight: 500 },
];
exports.ASFX_ALLOCATION = [
    { symbol: "JPYUSD", weight: 4000 },
    { symbol: "CNYUSD", weight: 2500 },
    { symbol: "KRWUSD", weight: 2000 },
    { symbol: "SGDUSD", weight: 1500 },
];
exports.EUBOND_ALLOCATION = [
    { symbol: "BNDX", weight: 6000, isBond: true, accrualBps: 150 },
    { symbol: "IEGA", weight: 4000, isBond: true, accrualBps: 120 },
];
exports.ASBOND_ALLOCATION = [
    { symbol: "AGGH", weight: 5000, isBond: true, accrualBps: 140 },
    { symbol: "2821.HK", weight: 5000, isBond: true, accrualBps: 110 },
];
exports.EUAS_ALLOCATION = [
    { symbol: "EURUSD", weight: 2000 },
    { symbol: "JPYUSD", weight: 2000 },
    { symbol: "XAUUSD", weight: 2000 },
    { symbol: "BTCUSD", weight: 2000 },
    { symbol: "ETHUSD", weight: 2000 },
];
exports.DEFAULT_ALLOCATIONS = {
    EUFX: exports.EUFX_ALLOCATION,
    ASFX: exports.ASFX_ALLOCATION,
    EUBOND: exports.EUBOND_ALLOCATION,
    ASBOND: exports.ASBOND_ALLOCATION,
    EUAS: exports.EUAS_ALLOCATION,
};
function validateTotalWeight(key, allocation) {
    const total = (0, basket_helpers_1.sumWeights)(allocation);
    if (total !== 10000) {
        throw new Error(`Weights for ${key} must sum to 10,000 bps. Current total: ${total}`);
    }
}
function assertCanonicalEufxAllocation(allocation) {
    const expected = [...exports.EUFX_SYMBOLS].sort();
    const provided = allocation.map((asset) => asset.symbol.toUpperCase()).sort();
    if (JSON.stringify(expected) !== JSON.stringify(provided)) {
        throw new Error(`EUFX allocation must match ${expected.join(", ")} (received ${provided.join(", ")})`);
    }
    validateTotalWeight("EUFX", allocation);
}
