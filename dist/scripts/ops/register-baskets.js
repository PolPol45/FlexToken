"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_CONFIG = exports.ALLOCATIONS = void 0;
exports.main = main;
const hardhat_runtime_1 = require("./hardhat-runtime");
const typechain_types_1 = require("../../typechain-types");
const basket_helpers_1 = require("./basket-helpers");
const allocations_1 = require("./allocations");
Object.defineProperty(exports, "ALLOCATIONS", { enumerable: true, get: function () { return allocations_1.DEFAULT_ALLOCATIONS; } });
const oracle_seeder_1 = require("./oracle-seeder");
const CompositePriceChecker_1 = require("./providers/CompositePriceChecker");
function resolveAddressEnv(name, dryRun) {
    try {
        return (0, basket_helpers_1.requireAddressEnv)(name);
    }
    catch (error) {
        if (dryRun) {
            const message = error instanceof Error ? error.message : String(error);
            console.warn(`ℹ️  Dry-run: ${message}`);
            return undefined;
        }
        throw error;
    }
}
exports.DEFAULT_CONFIG = {
    stalenessThreshold: 3600n,
    rebalanceInterval: 86400n,
};
const DEFAULT_PRICE_BOOK = "config/oracle/prices.sepolia.json";
class OraclePriceMissingError extends Error {
    constructor(symbol, message) {
        super(message);
        this.name = "OraclePriceMissingError";
        this.symbol = symbol.toUpperCase();
    }
}
function cloneAllocation(key) {
    const allocation = allocations_1.DEFAULT_ALLOCATIONS[key].map((asset) => ({ ...asset }));
    (0, allocations_1.validateTotalWeight)(key, allocation);
    if (key === "EUFX") {
        (0, allocations_1.assertCanonicalEufxAllocation)(allocation);
    }
    return allocation;
}
function formatSymbolList(inputs) {
    return inputs
        .map((item) => `${item.symbol}:${item.weight}${item.isBond ? ` (bond/${item.accrualBps ?? 0}bps)` : ""}`)
        .join(", ");
}
function parseCliOptions() {
    const argv = process.argv.slice(2);
    let dryRun = (0, basket_helpers_1.parseDryRunFlag)(argv);
    let autoSeedOracle = (process.env.AUTO_SEED_ORACLE ?? "").toLowerCase() === "true" ||
        argv.includes("--auto-seed-oracle") ||
        argv.includes("--autoSeedOracle");
    let priceBookPath = process.env.ORACLE_PRICE_CONFIG ?? DEFAULT_PRICE_BOOK;
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--dry-run" || arg === "--dryRun") {
            dryRun = true;
        }
        else if (arg === "--no-auto-seed" || arg === "--noAutoSeed") {
            autoSeedOracle = false;
        }
        else if ((arg === "--price-book" || arg === "--oracle-price-config" || arg === "--priceBook") && index + 1 < argv.length) {
            priceBookPath = argv[++index];
        }
    }
    return {
        dryRun,
        autoSeedOracle,
        priceBookPath: autoSeedOracle ? priceBookPath : undefined,
    };
}
function buildOracleContract(address, runner) {
    const abi = [
        "function hasPrice(bytes32 assetId) external view returns (bool)",
        "function getPrice(bytes32 assetId) external view returns (uint256,uint256,uint8,bool)",
    ];
    return new hardhat_runtime_1.ethers.Contract(address, abi, runner);
}
async function ensureOracleCoverage(oracle, symbol) {
    const upperSymbol = symbol.toUpperCase();
    const assetId = (0, basket_helpers_1.encodeAssetId)(upperSymbol);
    try {
        const available = await oracle.hasPrice(assetId);
        if (!available) {
            throw new OraclePriceMissingError(upperSymbol, `Oracle price missing per ${upperSymbol}. Esegui set-oracle-prices (o pipeline equivalente) prima di registrare i basket.`);
        }
        const [rawPrice, updatedAt, decimals, degraded] = await oracle.getPrice(assetId);
        if (degraded) {
            throw new OraclePriceMissingError(upperSymbol, `Oracle feed for ${upperSymbol} marked as degraded (updatedAt=${updatedAt}).`);
        }
        const providerPrice = Number(hardhat_runtime_1.ethers.formatUnits(rawPrice, decimals));
        const composite = await (0, CompositePriceChecker_1.validateCompositePrice)(upperSymbol, providerPrice);
        if (composite.status === "error") {
            throw new OraclePriceMissingError(upperSymbol, `Composite validation failed: ${composite.messages.join(" | ")}`);
        }
        if (composite.status === "warning") {
            console.warn(`   ⚠️  ${upperSymbol}: ${composite.messages.join(" | ")}`);
        }
        else {
            console.log(`   ✅ ${upperSymbol} validated (${composite.messages.join(" | ")})`);
        }
    }
    catch (error) {
        if (error instanceof OraclePriceMissingError) {
            throw error;
        }
        throw new OraclePriceMissingError(upperSymbol, `Impossibile recuperare il prezzo oracle per ${upperSymbol}: ${error.message}.`);
    }
}
async function main() {
    const { dryRun, autoSeedOracle, priceBookPath } = parseCliOptions();
    const managerAddress = resolveAddressEnv("BASKET_MANAGER", dryRun);
    const [signer] = await hardhat_runtime_1.ethers.getSigners();
    const network = await hardhat_runtime_1.ethers.provider.getNetwork();
    let priceBook;
    if (autoSeedOracle) {
        const path = priceBookPath ?? DEFAULT_PRICE_BOOK;
        console.log(`🧾 Using oracle price book: ${path}`);
        try {
            priceBook = (0, oracle_seeder_1.loadPriceBook)(path);
        }
        catch (error) {
            throw new Error(`Unable to load oracle price book (${path}): ${error.message ?? String(error)}`);
        }
    }
    console.log("🛠️  Registering baskets on AsiaFlex platform");
    console.log(`🌐 Network: ${network.name} (${network.chainId})`);
    console.log(`👤 Signer: ${signer.address}`);
    console.log(`🏦 BasketManager: ${managerAddress ?? "(not configured)"}`);
    console.log(`🔁 Auto-seed oracle: ${autoSeedOracle ? "enabled" : "disabled"}`);
    if (dryRun) {
        (0, basket_helpers_1.logDryRunNotice)();
    }
    let manager;
    let priceOracleAddress;
    let oracle;
    if (managerAddress) {
        manager = typechain_types_1.BasketManager__factory.connect(managerAddress, signer);
        priceOracleAddress = await manager.priceOracle();
        oracle = buildOracleContract(priceOracleAddress, signer);
    }
    else if (!dryRun) {
        throw new Error("BASKET_MANAGER is required for non dry-run execution");
    }
    if (priceOracleAddress) {
        console.log(`🔮 Price oracle: ${priceOracleAddress}`);
    }
    else {
        console.log("🔮 Price oracle: (not resolved in dry-run)");
    }
    console.log(`⚙️  Default config: staleness=${exports.DEFAULT_CONFIG.stalenessThreshold}s, rebalance=${exports.DEFAULT_CONFIG.rebalanceInterval}s`);
    for (const basket of basket_helpers_1.BASKETS) {
        const tokenAddress = resolveAddressEnv(basket.tokenEnv, dryRun);
        const assets = cloneAllocation(basket.key);
        console.log(`\n📦 Basket ${basket.key} (${basket.label})`);
        const tokenLabel = tokenAddress ? tokenAddress : "(not configured)";
        console.log(`   Token: ${tokenLabel}`);
        console.log(`   Assets: ${formatSymbolList(assets)}`);
        const missingSymbols = new Set();
        if (oracle) {
            for (const asset of assets) {
                try {
                    await ensureOracleCoverage(oracle, asset.symbol);
                }
                catch (error) {
                    if (error instanceof OraclePriceMissingError) {
                        console.warn(`   ⚠️  ${error.message}`);
                        missingSymbols.add(error.symbol);
                    }
                    else {
                        throw error;
                    }
                }
            }
            if (missingSymbols.size > 0) {
                if (!autoSeedOracle) {
                    throw new Error(`Oracle coverage required for ${basket.key}. Missing: ${Array.from(missingSymbols).join(", ")}`);
                }
                if (!priceOracleAddress) {
                    throw new Error("Cannot seed oracle – BasketManager.priceOracle() missing");
                }
                if (!priceBook) {
                    throw new Error("Auto-seed enabled but no price book loaded");
                }
                const symbolsToSeed = Array.from(missingSymbols);
                console.log(`   🧪 Seeding oracle for ${symbolsToSeed.join(", ")}`);
                await (0, oracle_seeder_1.seedOraclePrices)({
                    oracleAddress: priceOracleAddress,
                    symbols: symbolsToSeed,
                    priceBook,
                    dryRun,
                });
                if (!dryRun) {
                    for (const symbol of symbolsToSeed) {
                        await ensureOracleCoverage(oracle, symbol);
                    }
                }
                else {
                    console.log("   ℹ️  Dry-run: skipping post-seed oracle validation");
                }
            }
        }
        else {
            console.log("   ℹ️  Skipping oracle coverage checks (oracle unavailable in dry-run)");
        }
        const encodedAssets = (0, basket_helpers_1.toWeightedAssets)(assets);
        if (!manager || !tokenAddress) {
            console.log("   [dry-run] Missing manager/token configuration; would submit allocation on-chain");
            continue;
        }
        const basketId = await manager.basketId(basket.region, basket.strategy);
        const state = await manager.basketState(basketId);
        const alreadyRegistered = state.token !== hardhat_runtime_1.ethers.ZeroAddress;
        if (alreadyRegistered) {
            console.log(`   ♻️  Basket already registered at token ${state.token}, updating allocation...`);
            if (dryRun) {
                console.log("   [dry-run] Would call updateAllocation with new weighted assets");
            }
            else {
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
        const tx = await manager.registerBasket(basket.region, basket.strategy, tokenAddress, encodedAssets, exports.DEFAULT_CONFIG);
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
