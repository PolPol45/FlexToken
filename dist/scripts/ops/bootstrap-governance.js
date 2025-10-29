#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const fs_1 = require("fs");
const path_1 = require("path");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
function loadConfig(path) {
    const absolute = (0, path_1.resolve)(path);
    const content = (0, fs_1.readFileSync)(absolute, "utf8");
    return JSON.parse(content);
}
function parseCliOptions() {
    const argv = process.argv.slice(2);
    let configPath = process.env.GOVERNANCE_CONFIG || "config/governance/bootstrap.json";
    const dryRun = (0, basket_helpers_1.parseDryRunFlag)(argv);
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if ((arg === "--config" || arg === "-c") && index + 1 < argv.length) {
            configPath = argv[++index];
        }
    }
    return { configPath, dryRun };
}
async function ensureRole(manager, role, target, dryRun) {
    const roleHash = await manager[role]();
    const hasRole = await manager.hasRole(roleHash, target);
    if (hasRole) {
        console.log(`   ✅ ${role} already granted to ${target}`);
        return;
    }
    if (dryRun) {
        console.log(`   [dry-run] Would grant ${role} to ${target}`);
        return;
    }
    const tx = await manager.grantRole(roleHash, target);
    const receipt = await tx.wait();
    console.log(`   ✅ Granted ${role} to ${target} (tx=${tx.hash} block=${receipt?.blockNumber ?? "?"})`);
}
async function revokeRole(manager, role, target, dryRun) {
    const roleHash = await manager[role]();
    const hasRole = await manager.hasRole(roleHash, target);
    if (!hasRole) {
        return;
    }
    if (dryRun) {
        console.log(`   [dry-run] Would revoke ${role} from ${target}`);
        return;
    }
    const tx = await manager.revokeRole(roleHash, target);
    const receipt = await tx.wait();
    console.log(`   ♻️  Revoked ${role} from ${target} (tx=${tx.hash} block=${receipt?.blockNumber ?? "?"})`);
}
async function beginDefaultAdminTransfer(manager, target, dryRun) {
    const currentAdmin = await manager.defaultAdmin();
    if (currentAdmin.toLowerCase() === target.toLowerCase()) {
        console.log("   ✅ Default admin already set");
        return;
    }
    if (dryRun) {
        console.log(`   [dry-run] Would schedule default admin transfer to ${target}`);
        return;
    }
    const pending = await manager.pendingDefaultAdmin();
    if (pending[0] && pending[0].toLowerCase() === target.toLowerCase()) {
        console.log("   ⏳ Default admin transfer already scheduled");
        return;
    }
    const tx = await manager.beginDefaultAdminTransfer(target);
    const receipt = await tx.wait();
    console.log(`   ⏳ Default admin transfer scheduled to ${target} (tx=${tx.hash} block=${receipt?.blockNumber ?? "?"})`);
}
async function acceptDefaultAdmin(manager, signerAddress, dryRun) {
    const [pendingAdmin, schedule] = await manager.pendingDefaultAdmin();
    if (!pendingAdmin || pendingAdmin === hardhat_runtime_1.ethers.ZeroAddress) {
        console.log("   ℹ️  No pending default admin transfer to accept");
        return;
    }
    if (pendingAdmin.toLowerCase() !== signerAddress.toLowerCase()) {
        console.log(`   ⚠️  Pending admin is ${pendingAdmin}; current signer ${signerAddress} cannot accept`);
        return;
    }
    const now = Math.floor(Date.now() / 1000);
    if (Number(schedule) > now) {
        console.log(`   🕰️  Waiting for delay to elapse (schedule=${schedule}, now=${now})`);
        return;
    }
    if (dryRun) {
        console.log("   [dry-run] Would accept default admin transfer");
        return;
    }
    const tx = await manager.acceptDefaultAdminTransfer();
    const receipt = await tx.wait();
    console.log(`   ✅ Default admin transfer accepted (tx=${tx.hash} block=${receipt?.blockNumber ?? "?"})`);
}
async function main() {
    const options = parseCliOptions();
    const config = loadConfig(options.configPath);
    const managerAddress = (0, basket_helpers_1.requireAddressEnv)("BASKET_MANAGER");
    const [signer] = await hardhat_runtime_1.ethers.getSigners();
    const manager = await (0, basket_helpers_1.getBasketManager)(managerAddress);
    console.log(`🔐 Governance bootstrap for BasketManager ${managerAddress}`);
    console.log(`👤 Signer: ${signer.address} (dry-run=${options.dryRun ? "yes" : "no"})`);
    if (config.defaultAdmin) {
        console.log(`\n⚙️  Default admin target: ${config.defaultAdmin}`);
        await beginDefaultAdminTransfer(manager, config.defaultAdmin, options.dryRun);
        if (config.acceptPendingAdmin) {
            await acceptDefaultAdmin(manager, signer.address, options.dryRun);
        }
    }
    if (config.roles) {
        console.log("\n🎛️  Role assignments");
        for (const [role, address] of Object.entries(config.roles)) {
            if (!address)
                continue;
            await ensureRole(manager, role, address, options.dryRun);
        }
    }
    if (config.revokeDeployer) {
        console.log("\n🧹 Revoking deployer roles if present");
        for (const role of ["TREASURY_ROLE", "ORACLE_MANAGER_ROLE", "RESERVE_AUDITOR_ROLE"]) {
            await revokeRole(manager, role, signer.address, options.dryRun);
        }
    }
    console.log("\n📌 Governance bootstrap completed");
}
if (require.main === module) {
    main().catch((error) => {
        console.error("bootstrap-governance failed:", error);
        process.exit(1);
    });
}
