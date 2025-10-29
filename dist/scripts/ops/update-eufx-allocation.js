"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
exports.buildCanonicalAssets = buildCanonicalAssets;
require("dotenv/config");
const hardhat_1 = require("hardhat");
const allocations_1 = require("./allocations");
const basket_helpers_1 = require("./basket-helpers");
const EUFX_BASKET_ID = 0; // Region.EU (0) * 3 + Strategy.FX (0)
function buildCanonicalAssets() {
    const allocation = allocations_1.DEFAULT_ALLOCATIONS.EUFX.map((asset) => ({
        ...asset,
        symbol: asset.symbol.toUpperCase(),
    }));
    (0, allocations_1.assertCanonicalEufxAllocation)(allocation);
    (0, allocations_1.validateTotalWeight)("EUFX", allocation);
    const encoded = (0, basket_helpers_1.toWeightedAssets)(allocation);
    return encoded.map((item) => ({
        assetId: item.assetId,
        weightBps: item.weightBps,
        isBond: item.isBond,
        accrualBps: item.accrualBps,
    }));
}
async function main() {
    const managerAddr = process.env.BASKET_MANAGER ?? "";
    if (!/^0x[a-fA-F0-9]{40}$/.test(managerAddr)) {
        throw new Error("Missing/invalid BASKET_MANAGER env");
    }
    const canonicalSymbols = allocations_1.DEFAULT_ALLOCATIONS.EUFX.map((asset) => asset.symbol.toUpperCase());
    console.log(`Applying canonical EUFX allocation: ${canonicalSymbols.join(", ")}`);
    const manager = await hardhat_1.ethers.getContractAt("BasketManager", managerAddr);
    const weightedAssets = buildCanonicalAssets();
    const tx = await manager.updateAllocation(EUFX_BASKET_ID, weightedAssets);
    const receipt = await tx.wait();
    console.log(`✅ EUFX allocation updated. tx=${tx.hash} gasUsed=${receipt?.gasUsed?.toString()}`);
}
if (require.main === module) {
    main().catch((error) => {
        console.error(error);
        process.exit(1);
    });
}
