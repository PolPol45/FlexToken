"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const fs_1 = require("fs");
const path_1 = require("path");
function parseArgs() {
    const argv = process.argv.slice(2);
    let network = process.env.HARDHAT_NETWORK ?? "sepolia";
    let deploymentPath = process.env.DEPLOYMENT_FILE ?? `deployments/${network}.json`;
    let envPath = process.env.ENV_FILE ?? ".env";
    let silent = false;
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if ((arg === "--network" || arg === "-n") && argv[i + 1]) {
            network = argv[++i];
            deploymentPath = `deployments/${network}.json`;
        }
        else if ((arg === "--deployment" || arg === "-d") && argv[i + 1]) {
            deploymentPath = argv[++i];
        }
        else if ((arg === "--env" || arg === "-e") && argv[i + 1]) {
            envPath = argv[++i];
        }
        else if (arg === "--silent") {
            silent = true;
        }
    }
    return { network, deploymentPath, envPath, silent };
}
function readEnvFile(filePath) {
    const map = new Map();
    if (!(0, fs_1.existsSync)(filePath)) {
        return map;
    }
    const content = (0, fs_1.readFileSync)(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
        if (!line || line.trim().startsWith("#"))
            continue;
        const [rawKey, ...rest] = line.split("=");
        const key = rawKey.trim();
        if (!key)
            continue;
        const value = rest.join("=");
        map.set(key, value);
    }
    return map;
}
function writeEnvFile(filePath, envMap) {
    const lines = [];
    for (const [key, value] of envMap.entries()) {
        lines.push(`${key}=${value}`);
    }
    (0, fs_1.writeFileSync)(filePath, `${lines.join("\n")}\n`);
}
function toEnvKey(symbol) {
    return symbol.toUpperCase().replace(/[^A-Z0-9_]/g, "_");
}
async function main() {
    const { deploymentPath, envPath, silent } = parseArgs();
    const absoluteDeployment = (0, path_1.resolve)(deploymentPath);
    const absoluteEnv = (0, path_1.resolve)(envPath);
    const deployment = JSON.parse((0, fs_1.readFileSync)(absoluteDeployment, "utf8"));
    const envMap = readEnvFile(absoluteEnv);
    envMap.set("BASKET_MANAGER", deployment.addresses.BasketManager);
    envMap.set("BASE_RESERVE_ASSET", deployment.addresses.BaseReserveAsset);
    envMap.set("ORACLE", deployment.addresses.MedianOracle);
    for (const [basketKey, address] of Object.entries(deployment.addresses.BasketTokens)) {
        envMap.set(toEnvKey(`TOK_${basketKey}`), address);
    }
    writeEnvFile(absoluteEnv, envMap);
    if (!silent) {
        console.log(`✅ Environment updated at ${absoluteEnv}`);
        console.log(`   BasketManager: ${deployment.addresses.BasketManager}`);
        for (const [basketKey, address] of Object.entries(deployment.addresses.BasketTokens)) {
            console.log(`   ${basketKey}: ${address}`);
        }
    }
}
if (require.main === module) {
    main().catch((error) => {
        console.error("sync-env failed:", error);
        process.exitCode = 1;
    });
}
