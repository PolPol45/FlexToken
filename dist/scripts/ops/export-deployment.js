"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const fs_1 = require("fs");
const path_1 = require("path");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
const ROLE_NAMES = ["TREASURY_ROLE", "ORACLE_MANAGER_ROLE", "RESERVE_AUDITOR_ROLE"];
function parseCliOptions() {
    const argv = process.argv.slice(2);
    const dryRun = (0, basket_helpers_1.parseDryRunFlag)(argv);
    let network = process.env.HARDHAT_NETWORK ?? "sepolia";
    let output = process.env.DEPLOYMENT_OUTPUT ?? `deployments/${network}.json`;
    let managerOverride = process.env.BASKET_MANAGER;
    let deploymentPath = process.env.DEPLOYMENT_FILE;
    let examplePath;
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if ((arg === "--network" || arg === "-n") && index + 1 < argv.length) {
            network = argv[++index];
            output = `deployments/${network}.json`;
        }
        else if ((arg === "--output" || arg === "-o") && index + 1 < argv.length) {
            output = argv[++index];
        }
        else if ((arg === "--manager" || arg === "-m") && index + 1 < argv.length) {
            managerOverride = argv[++index];
        }
        else if ((arg === "--deployment" || arg === "--deployment-file") && index + 1 < argv.length) {
            deploymentPath = argv[++index];
        }
        else if ((arg === "--example" || arg === "--example-file") && index + 1 < argv.length) {
            examplePath = argv[++index];
        }
    }
    return { network, output, dryRun, managerOverride, deploymentPath, examplePath };
}
async function fetchBasketAllocation(manager, basket) {
    const basketId = await (0, basket_helpers_1.getBasketId)(manager, basket);
    const config = await manager.basketConfig(basketId);
    const state = await manager.basketState(basketId);
    const allocations = await manager.basketAllocations(basketId);
    const weights = {};
    allocations.forEach((item) => {
        let symbol;
        try {
            symbol = hardhat_runtime_1.ethers.decodeBytes32String(item.assetId);
        }
        catch (error) {
            symbol = item.assetId;
        }
        weights[symbol] = Number(item.weightBps);
    });
    return {
        region: basket.region.toString(),
        strategy: basket.strategy.toString(),
        stalenessThreshold: Number(config.stalenessThreshold),
        rebalanceInterval: Number(config.rebalanceInterval),
        weights,
        token: state.token,
    };
}
async function gatherRoles(manager) {
    const roles = {};
    const roleMap = new Map();
    for (const roleName of ROLE_NAMES) {
        const roleHex = await manager[roleName]();
        roleMap.set(roleHex, roleName);
    }
    const roleGrantedFilter = manager.filters.RoleGranted();
    const logs = await manager.queryFilter(roleGrantedFilter, 0, "latest");
    for (const log of logs) {
        const roleHex = log.args?.role;
        const account = log.args?.account;
        const key = roleMap.get(roleHex) ?? roleHex;
        if (!roles[key]) {
            roles[key] = [];
        }
        if (!roles[key].some((addr) => addr.toLowerCase() === account.toLowerCase())) {
            roles[key].push(account);
        }
    }
    // ensure arrays exist even if no logs
    for (const role of ROLE_NAMES) {
        if (!roles[role]) {
            roles[role] = [];
        }
    }
    if (typeof manager.defaultAdmin === "function") {
        try {
            const currentAdmin = await manager.defaultAdmin();
            if (currentAdmin && currentAdmin !== hardhat_runtime_1.ethers.ZeroAddress) {
                if (!roles.DEFAULT_ADMIN_ROLE) {
                    roles.DEFAULT_ADMIN_ROLE = [];
                }
                if (!roles.DEFAULT_ADMIN_ROLE.some((addr) => addr.toLowerCase() === currentAdmin.toLowerCase())) {
                    roles.DEFAULT_ADMIN_ROLE.push(currentAdmin);
                }
            }
        }
        catch (error) {
            console.warn(`⚠️  Unable to resolve defaultAdmin: ${error.message}`);
        }
    }
    return roles;
}
function isAddress(value) {
    return !!value && /^0x[a-fA-F0-9]{40}$/.test(value);
}
function tryLoadJson(path) {
    if (!path)
        return undefined;
    try {
        const resolved = (0, path_1.resolve)(path);
        if (!(0, fs_1.existsSync)(resolved))
            return undefined;
        const raw = (0, fs_1.readFileSync)(resolved, "utf8");
        return JSON.parse(raw);
    }
    catch (error) {
        console.warn(`⚠️  Unable to read ${path}: ${error.message}`);
        return undefined;
    }
}
function resolveManagerAddress(options) {
    const network = options.network ?? process.env.HARDHAT_NETWORK ?? "hardhat";
    const upper = network.toUpperCase();
    const candidates = [
        options.managerOverride,
        process.env[`BASKET_MANAGER_${upper}`],
        process.env.BASKET_MANAGER,
    ];
    for (const candidate of candidates) {
        if (isAddress(candidate)) {
            return candidate;
        }
    }
    const deploymentCandidate = tryLoadJson(options.deploymentPath) ||
        tryLoadJson(`deployments/${network}.json`) ||
        tryLoadJson(options.examplePath) ||
        tryLoadJson(`deployments/${network}.example.json`);
    const managerFromDeployment = deploymentCandidate?.addresses?.BasketManager;
    if (isAddress(managerFromDeployment)) {
        return managerFromDeployment;
    }
    throw new Error("Missing BasketManager address. Imposta BASKET_MANAGER (o BASKET_MANAGER_<NETWORK>) oppure genera deployments/<network>.json.");
}
async function main() {
    const options = parseCliOptions();
    const { network, output, dryRun } = options;
    process.env.HARDHAT_NETWORK = network;
    const managerAddress = resolveManagerAddress(options);
    process.env.BASKET_MANAGER = managerAddress;
    const manager = await (0, basket_helpers_1.getBasketManager)(managerAddress);
    const provider = hardhat_runtime_1.ethers.provider;
    const rawChainId = (await provider.getNetwork()).chainId;
    const chainId = typeof rawChainId === "bigint" ? Number(rawChainId) : rawChainId;
    const [deployer] = await hardhat_runtime_1.ethers.getSigners();
    const baseAssetAddress = await manager.baseAsset();
    const baseAsset = await hardhat_runtime_1.ethers.getContractAt("IERC20Metadata", baseAssetAddress);
    const baseSymbol = await baseAsset.symbol();
    const baseDecimals = Number(await baseAsset.decimals());
    const priceOracle = await manager.priceOracle();
    const basketsConfig = {};
    const basketTokens = {};
    for (const basket of basket_helpers_1.BASKETS) {
        const allocation = await fetchBasketAllocation(manager, basket);
        basketsConfig[basket.key] = {
            region: allocation.region,
            strategy: allocation.strategy,
            stalenessThreshold: allocation.stalenessThreshold,
            rebalanceInterval: allocation.rebalanceInterval,
            weights: allocation.weights,
        };
        basketTokens[basket.key] = allocation.token;
    }
    const roles = await gatherRoles(manager);
    const deployment = {
        network,
        chainId,
        timestamp: new Date().toISOString(),
        deployer: deployer.address,
        addresses: {
            BasketManager: managerAddress,
            BaseReserveAsset: baseAssetAddress,
            MedianOracle: priceOracle,
            BasketTokens: basketTokens,
        },
        config: {
            baseAsset: {
                symbol: baseSymbol,
                decimals: baseDecimals,
            },
            baskets: basketsConfig,
        },
        roles,
        verification: {
            verified: false,
            etherscanLinks: {
                BasketManager: `https://${network}.etherscan.io/address/${managerAddress}`,
            },
        },
    };
    const absoluteOutput = (0, path_1.resolve)(output);
    if (dryRun) {
        console.log(JSON.stringify(deployment, null, 2));
        return;
    }
    const dir = (0, path_1.dirname)(absoluteOutput);
    if (!(0, fs_1.existsSync)(dir)) {
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    }
    (0, fs_1.writeFileSync)(absoluteOutput, `${JSON.stringify(deployment, null, 2)}\n`);
    console.log(`✅ Deployment snapshot written to ${absoluteOutput}`);
    if (absoluteOutput.endsWith(".json") && absoluteOutput.includes("/deployments/")) {
        try {
            const examplePath = `${absoluteOutput.replace(/\.json$/, ".example.json")}`;
            (0, fs_1.writeFileSync)(examplePath, `${JSON.stringify(deployment, null, 2)}\n`);
            console.log(`ℹ️  Example file refreshed at ${examplePath}`);
        }
        catch (error) {
            console.warn(`⚠️  Unable to mirror example file: ${error.message}`);
        }
    }
}
if (require.main === module) {
    main().catch((error) => {
        console.error("export-deployment failed:", error);
        process.exitCode = 1;
    });
}
