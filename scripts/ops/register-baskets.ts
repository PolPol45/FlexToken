import { ethers } from "./hardhat-runtime";
import type { BasketManager } from "../../typechain-types";
import { BasketManager__factory } from "../../typechain-types";
import type { Contract, ContractRunner } from "ethers";
import {
  BASKETS,
  BasketKey,
  WeightedAssetInput,
  requireAddressEnv,
  toWeightedAssets,
  encodeAssetId,
  logDryRunNotice,
  parseDryRunFlag,
} from "./basket-helpers";
import {
  DEFAULT_ALLOCATIONS,
  assertCanonicalEufxAllocation,
  validateTotalWeight,
} from "./allocations";
import { loadPriceBook, seedOraclePrices } from "./oracle-seeder";
import type { PriceEntry } from "./oracle-seeder";
import { fetchPriceWithPipeline } from "./providers/live-price-pipeline";
import { validateCompositePrice } from "./providers/CompositePriceChecker";

export { DEFAULT_ALLOCATIONS as ALLOCATIONS };

type OracleContract = Contract & {
  hasPrice(assetId: string): Promise<boolean>;
  getPrice(assetId: string): Promise<[bigint, bigint, number, boolean]>;
};

function resolveAddressEnv(name: string, dryRun: boolean): string | undefined {
  try {
    return requireAddressEnv(name);
  } catch (error) {
    if (dryRun) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`ℹ️  Dry-run: ${message}`);
      return undefined;
    }
    throw error;
  }
}

export const DEFAULT_CONFIG = {
  stalenessThreshold: 3600n,
  rebalanceInterval: 86_400n,
};

const DEFAULT_PRICE_BOOK = "config/oracle/prices.sepolia.json";

class OraclePriceMissingError extends Error {
  public readonly symbol: string;

  constructor(symbol: string, message: string) {
    super(message);
    this.name = "OraclePriceMissingError";
    this.symbol = symbol.toUpperCase();
  }
}

interface RegisterOptions {
  readonly dryRun: boolean;
  readonly autoSeedOracle: boolean;
  readonly priceBookPath?: string;
}

function cloneAllocation(key: BasketKey): WeightedAssetInput[] {
  const allocation = DEFAULT_ALLOCATIONS[key].map((asset) => ({ ...asset }));
  validateTotalWeight(key, allocation);
  if (key === "EUFX") {
    assertCanonicalEufxAllocation(allocation);
  }
  return allocation;
}
function formatSymbolList(inputs: WeightedAssetInput[]): string {
  return inputs
    .map((item) => `${item.symbol}:${item.weight}${item.isBond ? ` (bond/${item.accrualBps ?? 0}bps)` : ""}`)
    .join(", ");
}

function parseCliOptions(): RegisterOptions {
  const argv = process.argv.slice(2);
  let dryRun = parseDryRunFlag(argv);
  let autoSeedOracle =
    (process.env.AUTO_SEED_ORACLE ?? "").toLowerCase() === "true" ||
    argv.includes("--auto-seed-oracle") ||
    argv.includes("--autoSeedOracle");
  let priceBookPath = process.env.ORACLE_PRICE_CONFIG ?? DEFAULT_PRICE_BOOK;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--dry-run" || arg === "--dryRun") {
      dryRun = true;
    } else if (arg === "--no-auto-seed" || arg === "--noAutoSeed") {
      autoSeedOracle = false;
    } else if ((arg === "--price-book" || arg === "--oracle-price-config" || arg === "--priceBook") && index + 1 < argv.length) {
      priceBookPath = argv[++index];
    }
  }

  return {
    dryRun,
    autoSeedOracle,
    priceBookPath: autoSeedOracle ? priceBookPath : undefined,
  };
}

function buildOracleContract(address: string, runner: ContractRunner): OracleContract {
  const abi = [
    "function hasPrice(bytes32 assetId) external view returns (bool)",
    "function getPrice(bytes32 assetId) external view returns (uint256,uint256,uint8,bool)",
  ];
  return new ethers.Contract(address, abi, runner) as OracleContract;
}

async function ensureOracleCoverage(oracle: OracleContract, symbol: string): Promise<void> {
  const upperSymbol = symbol.toUpperCase();
  const assetId = encodeAssetId(upperSymbol);
  try {
    const available = await oracle.hasPrice(assetId);
    if (!available) {
      throw new OraclePriceMissingError(
        upperSymbol,
        `Oracle price missing per ${upperSymbol}. Esegui set-oracle-prices (o pipeline equivalente) prima di registrare i basket.`
      );
    }
    const [rawPrice, updatedAt, decimals, degraded] = await oracle.getPrice(assetId);
    if (degraded) {
      throw new OraclePriceMissingError(
        upperSymbol,
        `Oracle feed for ${upperSymbol} marked as degraded (updatedAt=${updatedAt}).`
      );
    }
    const providerPrice = Number(ethers.formatUnits(rawPrice, decimals));
    const composite = await validateCompositePrice(upperSymbol, providerPrice);
    if (composite.status === "error") {
      throw new OraclePriceMissingError(
        upperSymbol,
        `Composite validation failed: ${composite.messages.join(" | ")}`
      );
    }
    if (composite.status === "warning") {
      console.warn(`   ⚠️  ${upperSymbol}: ${composite.messages.join(" | ")}`);
    } else {
      console.log(`   ✅ ${upperSymbol} validated (${composite.messages.join(" | ")})`);
    }
  } catch (error) {
    if (error instanceof OraclePriceMissingError) {
      throw error;
    }
    throw new OraclePriceMissingError(
      upperSymbol,
      `Impossibile recuperare il prezzo oracle per ${upperSymbol}: ${(error as Error).message}.`
    );
  }
}

async function main(): Promise<void> {
  const { dryRun, autoSeedOracle, priceBookPath } = parseCliOptions();
  const managerAddress = resolveAddressEnv("BASKET_MANAGER", dryRun);
  const [signer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  let priceBook: ReturnType<typeof loadPriceBook> | undefined;

  if (autoSeedOracle) {
    const path = priceBookPath ?? DEFAULT_PRICE_BOOK;
    console.log(`🧾 Using oracle price book: ${path}`);
    try {
      priceBook = loadPriceBook(path);
    } catch (error) {
      throw new Error(
        `Unable to load oracle price book (${path}): ${(error as Error).message ?? String(error)}`
      );
    }
  }

  console.log("🛠️  Registering baskets on AsiaFlex platform");
  console.log(`🌐 Network: ${network.name} (${network.chainId})`);
  console.log(`👤 Signer: ${signer.address}`);
  console.log(`🏦 BasketManager: ${managerAddress ?? "(not configured)"}`);
  console.log(`🔁 Auto-seed oracle: ${autoSeedOracle ? "enabled" : "disabled"}`);
  if (dryRun) {
    logDryRunNotice();
  }

  let manager: BasketManager | undefined;
  let priceOracleAddress: string | undefined;
  let oracle: OracleContract | undefined;

  if (managerAddress) {
    manager = BasketManager__factory.connect(managerAddress, signer);
    priceOracleAddress = await manager.priceOracle();
    oracle = buildOracleContract(priceOracleAddress, signer);
  } else if (!dryRun) {
    throw new Error("BASKET_MANAGER is required for non dry-run execution");
  }

  if (priceOracleAddress) {
    console.log(`🔮 Price oracle: ${priceOracleAddress}`);
  } else {
    console.log("🔮 Price oracle: (not resolved in dry-run)");
  }
  console.log(
    `⚙️  Default config: staleness=${DEFAULT_CONFIG.stalenessThreshold}s, rebalance=${DEFAULT_CONFIG.rebalanceInterval}s`
  );

  const networkName = network.name ?? process.env.HARDHAT_NETWORK ?? process.env.DEFAULT_NETWORK ?? "hardhat";
  const aggregatorConfigPath =
    process.env.ORACLE_AGGREGATOR_CONFIG ?? `config/oracle/aggregators.${networkName}.json`;

  for (const basket of BASKETS) {
    const tokenAddress = resolveAddressEnv(basket.tokenEnv, dryRun);
    const assets = cloneAllocation(basket.key);
    console.log(`\n📦 Basket ${basket.key} (${basket.label})`);
    const tokenLabel = tokenAddress ? tokenAddress : "(not configured)";
    console.log(`   Token: ${tokenLabel}`);
    console.log(`   Assets: ${formatSymbolList(assets)}`);

    const missingSymbols = new Set<string>();

    if (oracle) {
      for (const asset of assets) {
        try {
          await ensureOracleCoverage(oracle, asset.symbol);
        } catch (error) {
          if (error instanceof OraclePriceMissingError) {
            console.warn(`   ⚠️  ${error.message}`);
            missingSymbols.add(error.symbol);
          } else {
            throw error;
          }
        }
      }

      if (missingSymbols.size > 0) {
        if (!autoSeedOracle) {
          throw new Error(
            `Oracle coverage required for ${basket.key}. Missing: ${Array.from(missingSymbols).join(", ")}`
          );
        }
        if (!priceOracleAddress) {
          throw new Error("Cannot seed oracle – BasketManager.priceOracle() missing");
        }
        if (!priceBook) {
          throw new Error("Auto-seed enabled but no price book loaded");
        }
        const symbolsToSeed = Array.from(missingSymbols);
        console.log(`   🧪 Seeding oracle for ${symbolsToSeed.join(", ")}`);

        for (const symbol of symbolsToSeed) {
          const entry: PriceEntry = priceBook[symbol] ?? {};
          const livePrice = await fetchPriceWithPipeline({
            symbol,
            yahooTicker: entry.yahooTicker,
            googleTicker: entry.googleTicker,
            polygonTicker: entry.polygonTicker,
            chainlinkConfigPath: aggregatorConfigPath,
            invertChainlink: entry.invertChainlink,
          });
          if (!livePrice) {
            throw new Error(
              `Unable to resolve live price for ${symbol}. Configure yahooTicker/polygonTicker or Chainlink aggregator coverage in config/oracle/prices.<network>.json and config/oracle/aggregators.<network>.json.`
            );
          }
          priceBook[symbol] = {
            ...entry,
            price: livePrice.price,
            decimals: livePrice.decimals,
            source: livePrice.provider,
          };
        }

        await seedOraclePrices({
          oracleAddress: priceOracleAddress,
          symbols: symbolsToSeed,
          priceBook,
          dryRun,
        });
        if (!dryRun) {
          for (const symbol of symbolsToSeed) {
            await ensureOracleCoverage(oracle, symbol);
          }
        } else {
          console.log("   ℹ️  Dry-run: skipping post-seed oracle validation");
        }
      }
    } else {
      console.log("   ℹ️  Skipping oracle coverage checks (oracle unavailable in dry-run)");
    }

    const encodedAssets = toWeightedAssets(assets);
    if (!manager || !tokenAddress) {
      console.log("   [dry-run] Missing manager/token configuration; would submit allocation on-chain");
      continue;
    }

    const basketId: bigint = await manager.basketId(basket.region, basket.strategy);
    const state = await manager.basketState(basketId);
    const alreadyRegistered = state.token !== ethers.ZeroAddress;

    if (alreadyRegistered) {
      console.log(`   ♻️  Basket already registered at token ${state.token}, updating allocation...`);
      if (dryRun) {
        console.log("   [dry-run] Would call updateAllocation with new weighted assets");
      } else {
        const updateTx = await manager.updateAllocation(basketId, encodedAssets);
        console.log(`   🔁 Update tx hash: ${updateTx.hash}`);
        const updateReceipt = await updateTx.wait();
        console.log(`   ✅ Allocation updated in block ${updateReceipt?.blockNumber ?? "unknown"}`);
      }
      continue;
    }

    if (dryRun) {
      console.log("   [dry-run] Would call registerBasket with provided configuration");
      continue;
    }

    console.log("   🚀 Sending registerBasket transaction...");
    const tx = await manager.registerBasket(
      basket.region,
      basket.strategy,
      tokenAddress,
      encodedAssets,
      DEFAULT_CONFIG
    );
    console.log(`   📤 Tx hash: ${tx.hash}`);
    const receipt = await tx.wait();
    console.log(`   ✅ Confirmed in block ${receipt?.blockNumber ?? "unknown"}`);
  }

  console.log("\n🎯 Registration script completed");
}

if (require.main === module) {
  main().catch((error) => {
    console.error("❌ Registration failed:", error);
    process.exitCode = 1;
  });
}

export { main };
