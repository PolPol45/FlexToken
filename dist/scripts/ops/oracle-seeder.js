"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadPriceBook = loadPriceBook;
exports.seedOraclePrices = seedOraclePrices;
const fs_1 = require("fs");
const path_1 = require("path");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
function loadPriceBook(path) {
    const absolute = (0, path_1.resolve)(path);
    const raw = (0, fs_1.readFileSync)(absolute, "utf8");
    const parsed = JSON.parse(raw);
    const normalized = {};
    for (const [symbol, entry] of Object.entries(parsed)) {
        if (typeof entry?.price !== "number" || entry.price <= 0) {
            throw new Error(`Invalid price for ${symbol} in ${absolute}`);
        }
        normalized[symbol.toUpperCase()] = {
            price: entry.price,
            decimals: typeof entry.decimals === "number" ? entry.decimals : 18,
            source: entry.source,
        };
    }
    return normalized;
}
async function seedOraclePrices({ oracleAddress, signerAddress, symbols, priceBook, timestamp, dryRun, }) {
    const signer = (await hardhat_runtime_1.ethers.getSigners())[0];
    const oracle = new hardhat_runtime_1.ethers.Contract(oracleAddress, [
        "function FEED_ROLE() view returns (bytes32)",
        "function hasRole(bytes32 role, address account) view returns (bool)",
        "function setPrice(bytes32 assetId, uint256 price, uint256 updatedAt, uint8 decimals, bool degraded)",
    ], signer);
    const feedRole = await oracle.FEED_ROLE();
    const caller = signerAddress ?? signer.address;
    const hasRole = await oracle.hasRole(feedRole, caller);
    if (!hasRole && !dryRun) {
        throw new Error(`Account ${caller} is missing FEED_ROLE on oracle ${oracleAddress}`);
    }
    const now = timestamp ?? Math.floor(Date.now() / 1000);
    const seeded = [];
    for (const symbol of symbols) {
        const upper = symbol.toUpperCase();
        const entry = priceBook[upper];
        if (!entry) {
            throw new Error(`Missing entry for ${upper} in provided price book`);
        }
        const decimals = entry.decimals ?? 18;
        const scaled = hardhat_runtime_1.ethers.parseUnits(entry.price.toString(), decimals);
        if (dryRun) {
            console.log(`[dry-run] setPrice ${upper}=${entry.price} decimals=${decimals} source=${entry.source ?? "n/a"}`);
            seeded.push(upper);
            continue;
        }
        const tx = (await oracle.setPrice((0, basket_helpers_1.encodeAssetId)(upper), scaled, now, decimals, false));
        console.log(`Seeded ${upper} price=${entry.price} (tx=${tx.hash})`);
        seeded.push(upper);
    }
    return seeded;
}
