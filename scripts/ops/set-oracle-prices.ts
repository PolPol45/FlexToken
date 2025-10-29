import "dotenv/config";
import { resolve } from "path";
import { writeFileSync } from "fs";
import { requireAddressEnv } from "./basket-helpers";
import { ethers } from "./hardhat-runtime";
import { loadPriceBook, seedOraclePrices } from "./oracle-seeder";
import type { PriceEntry } from "./oracle-seeder";
import { fetchPriceWithPipeline } from "./providers/live-price-pipeline";

interface CliOptions {
  readonly dryRun: boolean;
  readonly configPath: string;
  readonly timestamp?: number;
  readonly deploymentPath?: string;
  readonly oracleOverride?: string;
  readonly examplePath?: string;
  readonly useLivePipeline: boolean;
  readonly aggregatorConfigPath?: string;
}

const DEFAULT_CONFIG = resolve("config/oracle/prices.sepolia.json");

function parseArgs(): CliOptions {
  const argv = process.argv.slice(2);
  let dryRun = process.env.DRY_RUN === "true";
  let configPath = process.env.ORACLE_PRICE_CONFIG ?? DEFAULT_CONFIG;
  let timestamp: number | undefined;
  let deploymentPath = process.env.DEPLOYMENT_FILE;
  let oracleOverride = process.env.ORACLE;
  let examplePath: string | undefined;
  let useLivePipeline = (process.env.LIVE_PRICE_MODE ?? "true").toLowerCase() === "true";
  let aggregatorConfigPath = process.env.ORACLE_AGGREGATOR_CONFIG;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--dry-run" || arg === "--dryRun") {
      dryRun = true;
    } else if ((arg === "--price-book" || arg === "--priceBook") && index + 1 < argv.length) {
      configPath = argv[++index];
    } else if (arg === "--timestamp" && index + 1 < argv.length) {
      timestamp = Number(argv[++index]);
    } else if ((arg === "--deployment" || arg === "--deployment-file") && index + 1 < argv.length) {
      deploymentPath = argv[++index];
    } else if ((arg === "--oracle" || arg === "--oracle-address") && index + 1 < argv.length) {
      oracleOverride = argv[++index];
    } else if ((arg === "--example" || arg === "--example-file") && index + 1 < argv.length) {
      examplePath = argv[++index];
    } else if (arg === "--live" || arg === "--use-live") {
      useLivePipeline = true;
    } else if (arg === "--no-live" || arg === "--no-use-live") {
      useLivePipeline = false;
    } else if ((arg === "--aggregators" || arg === "--aggregator-config") && index + 1 < argv.length) {
      aggregatorConfigPath = argv[++index];
    }
  }

  if (!aggregatorConfigPath) {
    const inferredNetwork = process.env.HARDHAT_NETWORK ?? process.env.DEFAULT_NETWORK ?? "sepolia";
    aggregatorConfigPath = `config/oracle/aggregators.${inferredNetwork}.json`;
  }

  return {
    dryRun,
    configPath,
    timestamp,
    deploymentPath,
    oracleOverride,
    examplePath,
    useLivePipeline,
    aggregatorConfigPath,
  };
}

function resolveNetwork(): string {
  return process.env.HARDHAT_NETWORK ?? process.env.DEFAULT_NETWORK ?? "hardhat";
}

function resolveOracleAddress(options: CliOptions): string | undefined {
  if (options.oracleOverride) {
    return options.oracleOverride;
  }
  const network = resolveNetwork();
  const deploymentFile =
    options.deploymentPath ?? process.env.DEPLOYMENT_FILE ?? resolve(`deployments/${network}.json`);
  try {
    const deployment = loadDeployment(deploymentFile);
    const candidate = deployment?.addresses?.MedianOracle;
    if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate)) {
      return candidate;
    }
  } catch {
    // ignore
  }
  const exampleFile = options.examplePath ?? resolve(`deployments/${network}.example.json`);
  try {
    const exampleDeployment = loadDeployment(exampleFile);
    const candidate = exampleDeployment?.addresses?.MedianOracle;
    if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate)) {
      return candidate;
    }
  } catch {
    // ignore
  }
  const envCandidate = process.env.ORACLE;
  return envCandidate;
}

function loadDeployment(path: string) {
  try {
    const { readFileSync } = require("fs") as typeof import("fs");
    if (!readFileSync) return undefined;
    const content = readFileSync(path, "utf8");
    return JSON.parse(content);
  } catch (error) {
    console.warn(`⚠️  Unable to read deployment file ${path}: ${(error as Error).message}`);
    return undefined;
  }
}

async function main(): Promise<void> {
  const options = parseArgs();
  const oracleAddress = resolveOracleAddress(options);
  const priceBook = loadPriceBook(options.configPath);
  const symbols = Object.keys(priceBook);
  console.log(`Loaded ${symbols.length} symbols from ${options.configPath}`);

  if (options.useLivePipeline) {
    console.log("🔍 Fetching live prices via TwelveData → Yahoo → Google → Polygon → Chainlink");
    for (const symbol of symbols) {
      const entry: PriceEntry = priceBook[symbol] ?? {};
      const pipelineResult = await fetchPriceWithPipeline({
        symbol,
        twelveTicker: entry.twelveTicker,
        yahooTicker: entry.yahooTicker,
        googleTicker: entry.googleTicker,
        polygonTicker: entry.polygonTicker,
        fmpTicker: entry.fmpTicker,
        alphaTicker: entry.alphaTicker,
        chainlinkConfigPath: options.aggregatorConfigPath,
        invertChainlink: entry.invertChainlink,
      });
      if (!pipelineResult) {
        if (entry.price !== undefined) {
          console.warn(
            `   ⚠️  Live price unavailable for ${symbol}; reusing cached price ${entry.price} (source=${entry.source ?? "n/a"})`
          );
          continue;
        }
        throw new Error(
          `Unable to fetch live price for ${symbol}. Configure yahooTicker/fmpTicker/alphaTicker/twelveTicker/polygonTicker or a Chainlink aggregator in config/oracle/prices.<network>.json and config/oracle/aggregators.<network>.json.`
        );
      }
      priceBook[symbol] = {
        ...entry,
        price: pipelineResult.price,
        decimals: pipelineResult.decimals,
        source: pipelineResult.provider,
      };
      console.log(`   ${symbol} <- ${pipelineResult.provider} price=${pipelineResult.price}`);
    }
  }

  if (options.useLivePipeline && !options.dryRun) {
    const serialized: Record<string, unknown> = {};
    for (const [symbol, entry] of Object.entries(priceBook)) {
      serialized[symbol] = {
        price: entry.price !== undefined ? Number(entry.price) : undefined,
        decimals: entry.decimals,
        source: entry.source,
        twelveTicker: entry.twelveTicker,
        yahooTicker: entry.yahooTicker,
        googleTicker: entry.googleTicker,
        polygonTicker: entry.polygonTicker,
        fmpTicker: entry.fmpTicker,
        alphaTicker: entry.alphaTicker,
        invertChainlink: entry.invertChainlink,
      };
    }
    writeFileSync(options.configPath, `${JSON.stringify(serialized, null, 2)}\n`);
  }

  if (!oracleAddress) {
    console.log("No oracle address resolved; printing payload only.");
    symbols.forEach((symbol) => {
      const entry = priceBook[symbol];
      console.log(` - ${symbol} => ${entry.price} (decimals ${entry.decimals ?? 18}, source=${entry.source ?? "n/a"})`);
    });
    return;
  }

  process.env.ORACLE = oracleAddress;
  const oracleCode = await ethers.provider.getCode(oracleAddress);
  if (!oracleCode || oracleCode === "0x") {
    throw new Error(
      `Oracle ${oracleAddress} non è deployato su ${resolveNetwork()}. Imposta un indirizzo valido o aggiorna deployments/<network>.json.`
    );
  }

  requireAddressEnv("ORACLE");
  await seedOraclePrices({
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

export { main };
