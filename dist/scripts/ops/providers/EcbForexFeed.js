"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEcbQuote = getEcbQuote;
exports.resetEcbCache = resetEcbCache;
const fs_1 = require("fs");
const path_1 = require("path");
const DATASET_PATH = "data/feeds/ecb-fx.json";
let cache;
function loadDataset() {
    if (cache) {
        return cache;
    }
    const absolute = (0, path_1.resolve)(DATASET_PATH);
    const raw = (0, fs_1.readFileSync)(absolute, "utf8");
    const parsed = JSON.parse(raw);
    const normalized = {};
    for (const [symbol, quote] of Object.entries(parsed)) {
        if (typeof quote?.price !== "number")
            continue;
        normalized[symbol.toUpperCase()] = {
            price: quote.price,
            timestamp: quote.timestamp ?? new Date().toISOString(),
        };
    }
    cache = normalized;
    return normalized;
}
function getEcbQuote(symbol) {
    const dataset = loadDataset();
    const quote = dataset[symbol.toUpperCase()];
    return quote ?? null;
}
function resetEcbCache() {
    cache = undefined;
}
