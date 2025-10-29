#!/usr/bin/env ts-node
import "dotenv/config";
import { readFileSync } from "fs";
import { resolve } from "path";
import { ethers } from "./hardhat-runtime";
import { getBasketManager, parseDryRunFlag, requireAddressEnv } from "./basket-helpers";

type RoleKey = "TREASURY_ROLE" | "ORACLE_MANAGER_ROLE" | "RESERVE_AUDITOR_ROLE";

interface RolesConfig {
  readonly TREASURY_ROLE?: string;
  readonly ORACLE_MANAGER_ROLE?: string;
  readonly RESERVE_AUDITOR_ROLE?: string;
}

interface GovernanceConfig {
  readonly defaultAdmin?: string;
  readonly roles?: RolesConfig;
  readonly revokeDeployer?: boolean;
  readonly acceptPendingAdmin?: boolean;
}

interface CliOptions {
  readonly configPath: string;
  readonly dryRun: boolean;
}

function loadConfig(path: string): GovernanceConfig {
  const absolute = resolve(path);
  const content = readFileSync(absolute, "utf8");
  return JSON.parse(content) as GovernanceConfig;
}

function parseCliOptions(): CliOptions {
  const argv = process.argv.slice(2);
  let configPath = process.env.GOVERNANCE_CONFIG || "config/governance/bootstrap.json";
  const dryRun = parseDryRunFlag(argv);

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if ((arg === "--config" || arg === "-c") && index + 1 < argv.length) {
      configPath = argv[++index];
    }
  }

  return { configPath, dryRun };
}

async function ensureRole(manager: any, role: RoleKey, target: string, dryRun: boolean): Promise<void> {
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

async function revokeRole(manager: any, role: RoleKey, target: string, dryRun: boolean): Promise<void> {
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

async function beginDefaultAdminTransfer(manager: any, target: string, dryRun: boolean): Promise<void> {
  const currentAdmin: string = await manager.defaultAdmin();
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
  console.log(
    `   ⏳ Default admin transfer scheduled to ${target} (tx=${tx.hash} block=${receipt?.blockNumber ?? "?"})`
  );
}

async function acceptDefaultAdmin(manager: any, signerAddress: string, dryRun: boolean): Promise<void> {
  const [pendingAdmin, schedule] = await manager.pendingDefaultAdmin();
  if (!pendingAdmin || pendingAdmin === ethers.ZeroAddress) {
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

async function main(): Promise<void> {
  const options = parseCliOptions();
  const config = loadConfig(options.configPath);
  const managerAddress = requireAddressEnv("BASKET_MANAGER");
  const [signer] = await ethers.getSigners();
  const manager = await getBasketManager(managerAddress);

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
    for (const [role, address] of Object.entries(config.roles) as [RoleKey, string][]) {
      if (!address) continue;
      await ensureRole(manager, role, address, options.dryRun);
    }
  }

  if (config.revokeDeployer) {
    console.log("\n🧹 Revoking deployer roles if present");
    for (const role of ["TREASURY_ROLE", "ORACLE_MANAGER_ROLE", "RESERVE_AUDITOR_ROLE"] as RoleKey[]) {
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

export { main };
