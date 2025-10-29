import "dotenv/config";
import { ethers } from "hardhat";
import { DEFAULT_ALLOCATIONS, assertCanonicalEufxAllocation, validateTotalWeight } from "./allocations";
import { toWeightedAssets } from "./basket-helpers";

const EUFX_BASKET_ID = 0; // Region.EU (0) * 3 + Strategy.FX (0)

function buildCanonicalAssets() {
  const allocation = DEFAULT_ALLOCATIONS.EUFX.map((asset) => ({
    ...asset,
    symbol: asset.symbol.toUpperCase(),
  }));
  assertCanonicalEufxAllocation(allocation);
  validateTotalWeight("EUFX", allocation);
  const encoded = toWeightedAssets(allocation);
  return encoded.map((item) => ({
    assetId: item.assetId,
    weightBps: item.weightBps,
    isBond: item.isBond,
    accrualBps: item.accrualBps,
  }));
}

async function main(): Promise<void> {
  const managerAddr = process.env.BASKET_MANAGER ?? "";
  if (!/^0x[a-fA-F0-9]{40}$/.test(managerAddr)) {
    throw new Error("Missing/invalid BASKET_MANAGER env");
  }

  const canonicalSymbols = DEFAULT_ALLOCATIONS.EUFX.map((asset) => asset.symbol.toUpperCase());
  console.log(`Applying canonical EUFX allocation: ${canonicalSymbols.join(", ")}`);

  const manager = await ethers.getContractAt("BasketManager", managerAddr);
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

export { main, buildCanonicalAssets };
