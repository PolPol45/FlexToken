#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const fs_1 = require("fs");
const path_1 = require("path");
const yaml_1 = require("yaml");
const mint_basket_1 = require("./mint-basket");
const redeem_basket_1 = require("./redeem-basket");
const refresh_nav_1 = require("./refresh-nav");
const register_baskets_1 = require("./register-baskets");
const update_eufx_allocation_1 = require("./update-eufx-allocation");
const monitor_status_1 = require("./monitor-status");
function applyEnv(vars) {
    const snapshot = {};
    for (const [key, value] of Object.entries(vars)) {
        snapshot[key] = process.env[key];
        if (value === undefined) {
            delete process.env[key];
        }
        else {
            process.env[key] = value;
        }
    }
    return snapshot;
}
function restoreEnv(snapshot) {
    for (const [key, value] of Object.entries(snapshot)) {
        if (value === undefined) {
            delete process.env[key];
        }
        else {
            process.env[key] = value;
        }
    }
}
function toStringValue(value, fallback) {
    if (value === undefined)
        return fallback;
    if (typeof value === "number")
        return value.toString();
    return value;
}
async function runOperation(operation) {
    switch (operation.action) {
        case "set-env": {
            applyEnv(operation.values);
            return;
        }
        case "mint": {
            const envSnapshot = applyEnv({
                MINT_BASKET_KEY: operation.basket,
                MINT_BASE_AMOUNT: toStringValue(operation.amount),
                MINT_MIN_TOKENS: toStringValue(operation.minTokens, "0"),
                MINT_BENEFICIARY: operation.beneficiary,
                MINT_PROOF_HASH: operation.proofHash,
                DRY_RUN: operation.dryRun ? "true" : process.env.DRY_RUN,
            });
            try {
                await (0, mint_basket_1.main)();
            }
            finally {
                restoreEnv(envSnapshot);
            }
            return;
        }
        case "redeem": {
            const envSnapshot = applyEnv({
                REDEEM_BASKET_KEY: operation.basket,
                REDEEM_TOKEN_AMOUNT: toStringValue(operation.amount),
                REDEEM_MIN_BASE: toStringValue(operation.minBase, "0"),
                REDEEM_RECIPIENT: operation.recipient,
                DRY_RUN: operation.dryRun ? "true" : process.env.DRY_RUN,
            });
            try {
                await (0, redeem_basket_1.main)();
            }
            finally {
                restoreEnv(envSnapshot);
            }
            return;
        }
        case "refresh-nav": {
            await (0, refresh_nav_1.main)();
            return;
        }
        case "register-baskets": {
            const envSnapshot = applyEnv({
                AUTO_SEED_ORACLE: operation.autoSeedOracle ? "true" : undefined,
            });
            try {
                await (0, register_baskets_1.main)();
            }
            finally {
                restoreEnv(envSnapshot);
            }
            return;
        }
        case "update-eufx": {
            await (0, update_eufx_allocation_1.main)();
            return;
        }
        case "monitor": {
            const envSnapshot = applyEnv({
                LOG_FORMAT: operation.outputJson ? "json" : process.env.LOG_FORMAT,
                MONITOR_OUTPUT_FILE: operation.outputFile,
                MONITOR_METRICS_ENDPOINT: operation.metricsEndpoint,
            });
            try {
                await (0, monitor_status_1.main)();
            }
            finally {
                restoreEnv(envSnapshot);
            }
            return;
        }
        default: {
            const exhaustive = operation;
            throw new Error(`Unsupported action ${exhaustive.action}`);
        }
    }
}
async function main() {
    const configPath = (0, path_1.resolve)(process.argv[2] ?? process.env.PLAYBOOK ?? "playbooks/default.yaml");
    const fileContent = (0, fs_1.readFileSync)(configPath, "utf8");
    const playbook = (0, yaml_1.parse)(fileContent);
    if (!Array.isArray(playbook.operations) || playbook.operations.length === 0) {
        throw new Error(`Playbook ${configPath} must contain at least one operation`);
    }
    if (playbook.network) {
        process.env.HARDHAT_NETWORK = playbook.network;
    }
    if (playbook.environment) {
        applyEnv(playbook.environment);
    }
    for (const [index, operation] of playbook.operations.entries()) {
        console.log(`\n▶️  Step ${index + 1}/${playbook.operations.length}: ${operation.action}`);
        await runOperation(operation);
    }
    console.log("\n✅ Playbook completed");
}
if (require.main === module) {
    main().catch((error) => {
        console.error("run-playbook failed:", error);
        process.exitCode = 1;
    });
}
