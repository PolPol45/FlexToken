#!/usr/bin/env ts-node
import "dotenv/config";
import { readFileSync } from "fs";
import { resolve } from "path";
import { parse } from "yaml";
import { main as mintBasket } from "./mint-basket";
import { main as redeemBasket } from "./redeem-basket";
import { main as refreshNav } from "./refresh-nav";
import { main as registerBaskets } from "./register-baskets";
import { main as updateEufx } from "./update-eufx-allocation";
import { main as monitorStatus } from "./monitor-status";

type MintOperation = {
  action: "mint";
  basket: string;
  amount: string | number;
  minTokens?: string | number;
  beneficiary?: string;
  proofHash?: string;
  dryRun?: boolean;
};

type RedeemOperation = {
  action: "redeem";
  basket: string;
  amount: string | number;
  minBase?: string | number;
  recipient?: string;
  dryRun?: boolean;
};

type RefreshOperation = {
  action: "refresh-nav";
};

type RegisterOperation = {
  action: "register-baskets";
  autoSeedOracle?: boolean;
};

type UpdateAllocationOperation = {
  action: "update-eufx";
};

type MonitorOperation = {
  action: "monitor";
  outputJson?: boolean;
  outputFile?: string;
  metricsEndpoint?: string;
};

type SetEnvOperation = {
  action: "set-env";
  values: Record<string, string>;
};

type Operation =
  | MintOperation
  | RedeemOperation
  | RefreshOperation
  | RegisterOperation
  | UpdateAllocationOperation
  | MonitorOperation
  | SetEnvOperation;

type Playbook = {
  network?: string;
  environment?: Record<string, string>;
  operations: Operation[];
};

type EnvSnapshot = Record<string, string | undefined>;

function applyEnv(vars: Record<string, string | undefined>): EnvSnapshot {
  const snapshot: EnvSnapshot = {};
  for (const [key, value] of Object.entries(vars)) {
    snapshot[key] = process.env[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  return snapshot;
}

function restoreEnv(snapshot: EnvSnapshot): void {
  for (const [key, value] of Object.entries(snapshot)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

function toStringValue(value: string | number | undefined, fallback?: string): string | undefined {
  if (value === undefined) return fallback;
  if (typeof value === "number") return value.toString();
  return value;
}

async function runOperation(operation: Operation): Promise<void> {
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
        await mintBasket();
      } finally {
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
        await redeemBasket();
      } finally {
        restoreEnv(envSnapshot);
      }
      return;
    }
    case "refresh-nav": {
      await refreshNav();
      return;
    }
    case "register-baskets": {
      const envSnapshot = applyEnv({
        AUTO_SEED_ORACLE: operation.autoSeedOracle ? "true" : undefined,
      });
      try {
        await registerBaskets();
      } finally {
        restoreEnv(envSnapshot);
      }
      return;
    }
    case "update-eufx": {
      await updateEufx();
      return;
    }
    case "monitor": {
      const envSnapshot = applyEnv({
        LOG_FORMAT: operation.outputJson ? "json" : process.env.LOG_FORMAT,
        MONITOR_OUTPUT_FILE: operation.outputFile,
        MONITOR_METRICS_ENDPOINT: operation.metricsEndpoint,
      });
      try {
        await monitorStatus();
      } finally {
        restoreEnv(envSnapshot);
      }
      return;
    }
    default: {
      const exhaustive: never = operation;
      throw new Error(`Unsupported action ${(exhaustive as Operation).action}`);
    }
  }
}

async function main(): Promise<void> {
  const configPath = resolve(process.argv[2] ?? process.env.PLAYBOOK ?? "playbooks/default.yaml");
  const fileContent = readFileSync(configPath, "utf8");
  const playbook = parse(fileContent) as Playbook;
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

export { main };
