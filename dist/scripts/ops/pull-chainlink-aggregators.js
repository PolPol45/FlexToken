"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const path_1 = require("path");
const fs_1 = require("fs");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
const oracle_seeder_1 = require("./oracle-seeder");
const AGGREGATOR_ABI = [
    "function decimals() view returns (uint8)",
    "function latestRoundData() view returns (uint80 roundId,int256 answer,uint256 startedAt,uint256 updatedAt,uint80 answeredInRound)",
];
function parseCliOptions() {
    const argv = process.argv.slice(2);
    let network = process.env.HARDHAT_NETWORK ?? "sepolia";
    let configPath = process.env.ORACLE_AGGREGATOR_CONFIG ?? `config/oracle/aggregators.${network}.json`;
    let timestamp;
    let deploymentPath = process.env.DEPLOYMENT_FILE;
    let oracleOverride = process.env.ORACLE;
    let examplePath;
    const dryRun = (0, basket_helpers_1.parseDryRunFlag)(argv);
    for (let idx = 0; idx < argv.length; idx += 1) {
        const arg = argv[idx];
        if ((arg === "--network" || arg === "-n") && idx + 1 < argv.length) {
            network = argv[++idx];
            configPath = `config/oracle/aggregators.${network}.json`;
        }
        else if ((arg === "--config" || arg === "-c") && idx + 1 < argv.length) {
            configPath = argv[++idx];
        }
        else if (arg === "--timestamp" && idx + 1 < argv.length) {
            timestamp = Number(argv[++idx]);
        }
        else if ((arg === "--deployment" || arg === "--deployment-file") && idx + 1 < argv.length) {
            deploymentPath = argv[++idx];
        }
        else if ((arg === "--oracle" || arg === "--oracle-address") && idx + 1 < argv.length) {
            oracleOverride = argv[++idx];
        }
        else if ((arg === "--example" || arg === "--example-file") && idx + 1 < argv.length) {
            examplePath = argv[++idx];
        }
    }
    return { network, configPath, dryRun, timestamp, deploymentPath, oracleOverride, examplePath };
}
function loadAggregatorConfig(path) {
    const absolute = (0, path_1.resolve)(path);
    const raw = (0, fs_1.readFileSync)(absolute, "utf8");
    const parsed = JSON.parse(raw);
    return Object.fromEntries(Object.entries(parsed).map(([symbol, entry]) => [
        symbol.toUpperCase(),
        {
            aggregator: entry.aggregator,
            pair: entry.pair ?? symbol.toUpperCase(),
            decimals: entry.decimals,
            invert: entry.invert ?? false,
            heartbeat: entry.heartbeat,
        },
    ]));
}
function resolveNetwork() {
    return process.env.HARDHAT_NETWORK ?? process.env.DEFAULT_NETWORK ?? "hardhat";
}
function loadDeployment(path) {
    try {
        const { readFileSync } = require("fs");
        const content = readFileSync(path, "utf8");
        return JSON.parse(content);
    }
    catch (error) {
        console.warn(`⚠️  Unable to read deployment file ${path}: ${error.message}`);
        return undefined;
    }
}
function resolveOracle(options) {
    if (options.oracleOverride) {
        return options.oracleOverride;
    }
    const network = resolveNetwork();
    const deploymentPath = options.deploymentPath ?? process.env.DEPLOYMENT_FILE ?? (0, path_1.resolve)(`deployments/${network}.json`);
    const deployment = loadDeployment(deploymentPath);
    const candidate = deployment?.addresses?.MedianOracle;
    if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate)) {
        return candidate;
    }
    const examplePath = options.examplePath ?? (0, path_1.resolve)(`deployments/${network}.example.json`);
    const exampleDeployment = loadDeployment(examplePath);
    const exampleCandidate = exampleDeployment?.addresses?.MedianOracle;
    if (exampleCandidate && /^0x[a-fA-F0-9]{40}$/.test(exampleCandidate)) {
        return exampleCandidate;
    }
    return process.env.ORACLE;
}
async function fetchAggregatorPrice(entry) {
    if (!hardhat_runtime_1.ethers.isAddress(entry.aggregator)) {
        throw new Error(`Invalid aggregator address ${entry.aggregator}`);
    }
    const contract = new hardhat_runtime_1.ethers.Contract(entry.aggregator, AGGREGATOR_ABI, hardhat_runtime_1.ethers.provider);
    const result = await contract.latestRoundData();
    const decimals = entry.decimals ?? Number(await contract.decimals());
    const updatedAt = Number(result.updatedAt);
    if (entry.heartbeat && updatedAt > 0) {
        const ageSeconds = Math.floor(Date.now() / 1000) - updatedAt;
        if (ageSeconds > entry.heartbeat) {
            throw new Error(`Aggregator ${entry.aggregator} stale (${ageSeconds}s > heartbeat ${entry.heartbeat}s)`);
        }
    }
    let value = Number(result.answer) / 10 ** decimals;
    if (entry.invert) {
        if (value === 0) {
            throw new Error(`Aggregator ${entry.aggregator} returned zero price, cannot invert`);
        }
        value = 1 / value;
    }
    return { value, decimals, updatedAt };
}
async function main() {
    const options = parseCliOptions();
    process.env.HARDHAT_NETWORK = options.network;
    const config = loadAggregatorConfig(options.configPath);
    const oracleAddress = resolveOracle(options);
    if (!oracleAddress) {
        throw new Error("Missing oracle address. Set ORACLE env or provide deployments file.");
    }
    process.env.ORACLE = oracleAddress;
    (0, basket_helpers_1.requireAddressEnv)("ORACLE");
    const priceBook = {};
    for (const [symbol, entry] of Object.entries(config)) {
        const { value, decimals, updatedAt } = await fetchAggregatorPrice(entry);
        priceBook[symbol] = {
            price: value,
            decimals,
            source: entry.pair ?? symbol,
        };
        console.log(`Aggregator ${symbol} -> ${value} (decimals ${decimals}) updatedAt=${updatedAt} aggregator=${entry.aggregator}`);
    }
    await (0, oracle_seeder_1.seedOraclePrices)({
        oracleAddress,
        symbols: Object.keys(priceBook),
        priceBook,
        timestamp: options.timestamp,
        dryRun: options.dryRun,
    });
    console.log(options.dryRun ? "Dry-run completed" : `Oracle ${oracleAddress} updated from aggregator feeds`);
}
if (require.main === module) {
    main().catch((error) => {
        console.error("pull-chainlink-aggregators failed:", error);
        process.exitCode = 1;
    });
}
