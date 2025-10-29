import "dotenv/config";
import { resolve } from "path";
import { readFileSync } from "fs";
import { ethers } from "./hardhat-runtime";
import { requireAddressEnv, parseDryRunFlag } from "./basket-helpers";
import { seedOraclePrices } from "./oracle-seeder";

type AggregatorEntry = {
  aggregator: string;
  pair?: string;
  decimals?: number;
  invert?: boolean;
  heartbeat?: number;
};

type AggregatorConfig = Record<string, AggregatorEntry>;

interface CliOptions {
  readonly network: string;
  readonly configPath: string;
  readonly dryRun: boolean;
  readonly timestamp?: number;
  readonly deploymentPath?: string;
  readonly oracleOverride?: string;
  readonly examplePath?: string;
}

const AGGREGATOR_ABI = [
  "function decimals() view returns (uint8)",
  "function latestRoundData() view returns (uint80 roundId,int256 answer,uint256 startedAt,uint256 updatedAt,uint80 answeredInRound)",
] as const;

function parseCliOptions(): CliOptions {
  const argv = process.argv.slice(2);
  let network = process.env.HARDHAT_NETWORK ?? "sepolia";
  let configPath = process.env.ORACLE_AGGREGATOR_CONFIG ?? `config/oracle/aggregators.${network}.json`;
  let timestamp: number | undefined;
  let deploymentPath = process.env.DEPLOYMENT_FILE;
  let oracleOverride = process.env.ORACLE;
  let examplePath: string | undefined;
  const dryRun = parseDryRunFlag(argv);

  for (let idx = 0; idx < argv.length; idx += 1) {
    const arg = argv[idx];
    if ((arg === "--network" || arg === "-n") && idx + 1 < argv.length) {
      network = argv[++idx];
      configPath = `config/oracle/aggregators.${network}.json`;
    } else if ((arg === "--config" || arg === "-c") && idx + 1 < argv.length) {
      configPath = argv[++idx];
    } else if (arg === "--timestamp" && idx + 1 < argv.length) {
      timestamp = Number(argv[++idx]);
    } else if ((arg === "--deployment" || arg === "--deployment-file") && idx + 1 < argv.length) {
      deploymentPath = argv[++idx];
    } else if ((arg === "--oracle" || arg === "--oracle-address") && idx + 1 < argv.length) {
      oracleOverride = argv[++idx];
    } else if ((arg === "--example" || arg === "--example-file") && idx + 1 < argv.length) {
      examplePath = argv[++idx];
    }
  }

  return { network, configPath, dryRun, timestamp, deploymentPath, oracleOverride, examplePath };
}

function loadAggregatorConfig(path: string): AggregatorConfig {
  const absolute = resolve(path);
  const raw = readFileSync(absolute, "utf8");
  const parsed = JSON.parse(raw) as AggregatorConfig;
  return Object.fromEntries(
    Object.entries(parsed).map(([symbol, entry]) => [
      symbol.toUpperCase(),
      {
        aggregator: entry.aggregator,
        pair: entry.pair ?? symbol.toUpperCase(),
        decimals: entry.decimals,
        invert: entry.invert ?? false,
        heartbeat: entry.heartbeat,
      },
    ])
  );
}

function resolveNetwork(): string {
  return process.env.HARDHAT_NETWORK ?? process.env.DEFAULT_NETWORK ?? "hardhat";
}

function loadDeployment(path: string) {
  try {
    const { readFileSync } = require("fs") as typeof import("fs");
    const content = readFileSync(path, "utf8");
    return JSON.parse(content);
  } catch (error) {
    console.warn(`⚠️  Unable to read deployment file ${path}: ${(error as Error).message}`);
    return undefined;
  }
}

function resolveOracle(options: CliOptions): string | undefined {
  if (options.oracleOverride) {
    return options.oracleOverride;
  }
  const network = resolveNetwork();
  const deploymentPath =
    options.deploymentPath ?? process.env.DEPLOYMENT_FILE ?? resolve(`deployments/${network}.json`);
  const deployment = loadDeployment(deploymentPath);
  const candidate = deployment?.addresses?.MedianOracle;
  if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate)) {
    return candidate;
  }
  const examplePath = options.examplePath ?? resolve(`deployments/${network}.example.json`);
  const exampleDeployment = loadDeployment(examplePath);
  const exampleCandidate = exampleDeployment?.addresses?.MedianOracle;
  if (exampleCandidate && /^0x[a-fA-F0-9]{40}$/.test(exampleCandidate)) {
    return exampleCandidate;
  }
  return process.env.ORACLE;
}

async function fetchAggregatorPrice(entry: AggregatorEntry) {
  if (!ethers.isAddress(entry.aggregator)) {
    throw new Error(`Invalid aggregator address ${entry.aggregator}`);
  }
  const contract = new ethers.Contract(entry.aggregator, AGGREGATOR_ABI, ethers.provider);
  const result = await contract.latestRoundData();
  const decimals = entry.decimals ?? Number(await contract.decimals());
  const updatedAt = Number(result.updatedAt);
  if (entry.heartbeat && updatedAt > 0) {
    const ageSeconds = Math.floor(Date.now() / 1000) - updatedAt;
    if (ageSeconds > entry.heartbeat) {
      throw new Error(`Aggregator ${entry.aggregator} stale (${ageSeconds}s > heartbeat ${entry.heartbeat}s)`);
    }
  }
  const rawAnswer = result.answer as bigint;
  if (rawAnswer === 0n) {
    throw new Error(`Aggregator ${entry.aggregator} returned zero answer`);
  }
  const base = 10n ** BigInt(decimals);
  let scaledAnswer: bigint;
  if (entry.invert) {
    scaledAnswer = (base * base) / rawAnswer;
  } else {
    scaledAnswer = rawAnswer;
  }
  const value = ethers.formatUnits(scaledAnswer, decimals);
  return { value, decimals, updatedAt };
}

async function main(): Promise<void> {
  const options = parseCliOptions();
  process.env.HARDHAT_NETWORK = options.network;

  const config = loadAggregatorConfig(options.configPath);
  const oracleAddress = resolveOracle(options);
  if (!oracleAddress) {
    throw new Error("Missing oracle address. Set ORACLE env or provide deployments file.");
  }
  process.env.ORACLE = oracleAddress;
  const oracleCode = await ethers.provider.getCode(oracleAddress);
  if (!oracleCode || oracleCode === "0x") {
    throw new Error(
      `Oracle ${oracleAddress} non è deployato su ${options.network}. Imposta un indirizzo valido (ORACLE) o aggiorna deployments/<network>.json.`
    );
  }
  requireAddressEnv("ORACLE");

  const priceBook: Record<string, { price: string; decimals: number; source: string }> = {};
  for (const [symbol, entry] of Object.entries(config)) {
    const { value, decimals, updatedAt } = await fetchAggregatorPrice(entry);
    priceBook[symbol] = {
      price: value,
      decimals,
      source: entry.pair ?? symbol,
    };
    console.log(
      `Aggregator ${symbol} -> ${value} (decimals ${decimals}) updatedAt=${updatedAt} aggregator=${entry.aggregator}`
    );
  }

  await seedOraclePrices({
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

export { main };
