"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const path_1 = require("path");
const basket_helpers_1 = require("./basket-helpers");
const oracle_seeder_1 = require("./oracle-seeder");
const DEFAULT_CONFIG = (0, path_1.resolve)("config/oracle/prices.sepolia.json");
function parseArgs() {
    const argv = process.argv.slice(2);
    let dryRun = process.env.DRY_RUN === "true";
    let configPath = process.env.ORACLE_PRICE_CONFIG ?? DEFAULT_CONFIG;
    let timestamp;
    let deploymentPath = process.env.DEPLOYMENT_FILE;
    let oracleOverride = process.env.ORACLE;
    let examplePath;
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (arg === "--dry-run" || arg === "--dryRun") {
            dryRun = true;
        }
        else if ((arg === "--price-book" || arg === "--priceBook") && index + 1 < argv.length) {
            configPath = argv[++index];
        }
        else if (arg === "--timestamp" && index + 1 < argv.length) {
            timestamp = Number(argv[++index]);
        }
        else if ((arg === "--deployment" || arg === "--deployment-file") && index + 1 < argv.length) {
            deploymentPath = argv[++index];
        }
        else if ((arg === "--oracle" || arg === "--oracle-address") && index + 1 < argv.length) {
            oracleOverride = argv[++index];
        }
        else if ((arg === "--example" || arg === "--example-file") && index + 1 < argv.length) {
            examplePath = argv[++index];
        }
    }
    return { dryRun, configPath, timestamp, deploymentPath, oracleOverride, examplePath };
}
function resolveNetwork() {
    return process.env.HARDHAT_NETWORK ?? process.env.DEFAULT_NETWORK ?? "hardhat";
}
function resolveOracleAddress(options) {
    if (options.oracleOverride) {
        return options.oracleOverride;
    }
    const network = resolveNetwork();
    const deploymentFile = options.deploymentPath ?? process.env.DEPLOYMENT_FILE ?? (0, path_1.resolve)(`deployments/${network}.json`);
    try {
        const deployment = loadDeployment(deploymentFile);
        const candidate = deployment?.addresses?.MedianOracle;
        if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate)) {
            return candidate;
        }
    }
    catch {
        // ignore
    }
    const exampleFile = options.examplePath ?? (0, path_1.resolve)(`deployments/${network}.example.json`);
    try {
        const exampleDeployment = loadDeployment(exampleFile);
        const candidate = exampleDeployment?.addresses?.MedianOracle;
        if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate)) {
            return candidate;
        }
    }
    catch {
        // ignore
    }
    const envCandidate = process.env.ORACLE;
    return envCandidate;
}
function loadDeployment(path) {
    try {
        const { readFileSync } = require("fs");
        if (!readFileSync)
            return undefined;
        const content = readFileSync(path, "utf8");
        return JSON.parse(content);
    }
    catch (error) {
        console.warn(`⚠️  Unable to read deployment file ${path}: ${error.message}`);
        return undefined;
    }
}
async function main() {
    const options = parseArgs();
    const oracleAddress = resolveOracleAddress(options);
    const priceBook = (0, oracle_seeder_1.loadPriceBook)(options.configPath);
    const symbols = Object.keys(priceBook);
    console.log(`Loaded ${symbols.length} symbols from ${options.configPath}`);
    if (!oracleAddress) {
        console.log("No oracle address resolved; printing payload only.");
        symbols.forEach((symbol) => {
            const entry = priceBook[symbol];
            console.log(` - ${symbol} => ${entry.price} (decimals ${entry.decimals ?? 18}, source=${entry.source ?? "n/a"})`);
        });
        return;
    }
    process.env.ORACLE = oracleAddress;
    (0, basket_helpers_1.requireAddressEnv)("ORACLE");
    await (0, oracle_seeder_1.seedOraclePrices)({
        oracleAddress,
        symbols,
        priceBook,
        timestamp: options.timestamp,
        dryRun: options.dryRun,
    });
    console.log(options.dryRun ? "Dry-run completed" : `Oracle prices updated on ${oracleAddress}`);
}
if (require.main === module) {
    process.env.ORACLE = resolveOracleAddress(parseArgs()) ?? process.env.ORACLE;
    main().catch((error) => {
        console.error("set-oracle-prices failed:", error);
        process.exitCode = 1;
    });
}
