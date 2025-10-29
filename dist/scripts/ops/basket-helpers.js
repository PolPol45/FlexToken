"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BASKETS = exports.STRATEGY = exports.REGION = void 0;
exports.getBasketDefinition = getBasketDefinition;
exports.requireEnv = requireEnv;
exports.requireAddressEnv = requireAddressEnv;
exports.parseDryRunFlag = parseDryRunFlag;
exports.logDryRunNotice = logDryRunNotice;
exports.getBasketManager = getBasketManager;
exports.getBasketId = getBasketId;
exports.encodeAssetId = encodeAssetId;
exports.toWeightedAssets = toWeightedAssets;
exports.sumWeights = sumWeights;
const hardhat_runtime_1 = require("./hardhat-runtime");
exports.REGION = {
    EU: 0,
    ASIA: 1,
    EURO_ASIA: 2,
};
exports.STRATEGY = {
    FX: 0,
    BOND: 1,
    MIX: 2,
};
exports.BASKETS = [
    { key: "EUFX", region: exports.REGION.EU, strategy: exports.STRATEGY.FX, tokenEnv: "TOK_EUFX", label: "EU × FX" },
    { key: "ASFX", region: exports.REGION.ASIA, strategy: exports.STRATEGY.FX, tokenEnv: "TOK_ASFX", label: "ASIA × FX" },
    { key: "EUBOND", region: exports.REGION.EU, strategy: exports.STRATEGY.BOND, tokenEnv: "TOK_EUBOND", label: "EU × BOND" },
    { key: "ASBOND", region: exports.REGION.ASIA, strategy: exports.STRATEGY.BOND, tokenEnv: "TOK_ASBOND", label: "ASIA × BOND" },
    {
        key: "EUAS",
        region: exports.REGION.EURO_ASIA,
        strategy: exports.STRATEGY.MIX,
        tokenEnv: "TOK_EUAS",
        label: "EURO_ASIA × MIX",
    },
];
function getBasketDefinition(key) {
    const basket = exports.BASKETS.find((item) => item.key === key);
    if (!basket) {
        throw new Error(`Unknown basket key ${key}`);
    }
    return basket;
}
function requireEnv(name) {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing required environment variable ${name}`);
    }
    return value;
}
function requireAddressEnv(name) {
    const value = requireEnv(name);
    // Reject common placeholder forms like `0x...` or empty placeholders
    const placeholderRe = /^0x\.{3,}$/i;
    if (placeholderRe.test(value)) {
        throw new Error(`Environment variable ${name} appears to be a placeholder (e.g. 0x...): ${value}`);
    }
    if (!hardhat_runtime_1.ethers.isAddress(value)) {
        throw new Error(`Environment variable ${name} is not a valid 0x-prefixed address: ${value}`);
    }
    return value;
}
function parseDryRunFlag(argv = process.argv.slice(2)) {
    const envValue = process.env.DRY_RUN?.toLowerCase();
    const envEnabled = envValue === "true" || envValue === "1" || envValue === "yes";
    const cliEnabled = argv.some((arg) => arg === "--dry-run" || arg === "--dryRun");
    return envEnabled || cliEnabled;
}
function logDryRunNotice(message = "Dry-run mode enabled: no transactions will be broadcast") {
    console.log(`🚧 ${message}`);
}
async function getBasketManager(address) {
    return (await hardhat_runtime_1.ethers.getContractAt("BasketManager", address));
}
async function getBasketId(manager, basket) {
    return manager.basketId(basket.region, basket.strategy);
}
function encodeAssetId(symbol) {
    return hardhat_runtime_1.ethers.id(symbol.trim().toUpperCase());
}
function toWeightedAssets(configs) {
    return configs.map((item) => ({
        assetId: encodeAssetId(item.symbol),
        weightBps: BigInt(item.weight),
        isBond: Boolean(item.isBond),
        accrualBps: BigInt(item.accrualBps ?? 0),
    }));
}
function sumWeights(configs) {
    return configs.reduce((acc, item) => acc + item.weight, 0);
}
