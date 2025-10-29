import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { getAddress } from "ethers";
import { ethers } from "./hardhat-runtime";
import { BASKETS, getBasketId, getBasketManager, parseDryRunFlag } from "./basket-helpers";
import type { BasketDefinition } from "./basket-helpers";

interface CliOptions {
  readonly network: string;
  readonly output: string;
  readonly dryRun: boolean;
  readonly managerOverride?: string;
  readonly deploymentPath?: string;
  readonly examplePath?: string;
}

type DeploymentJson = {
  network: string;
  chainId: number | string;
  timestamp: string;
  deployer: string;
  addresses: {
    BasketManager: string;
    BaseReserveAsset: string;
    MedianOracle: string;
    BasketTokens: Record<string, string>;
  };
  config: {
    baseAsset: {
      symbol: string;
      decimals: number;
    };
    baskets: Record<
      string,
      {
        region: string;
        strategy: string;
        stalenessThreshold: number;
        rebalanceInterval: number;
        weights: Record<string, number>;
      }
    >;
  };
  roles: Record<string, string[]>;
  verification: {
    verified: boolean;
    etherscanLinks: Record<string, string>;
  };
};

const ROLE_NAMES = ["TREASURY_ROLE", "ORACLE_MANAGER_ROLE", "RESERVE_AUDITOR_ROLE"] as const;

function parseCliOptions(): CliOptions {
  const argv = process.argv.slice(2);
  const dryRun = parseDryRunFlag(argv);
  let network = process.env.HARDHAT_NETWORK ?? "sepolia";
  let output = process.env.DEPLOYMENT_OUTPUT ?? `deployments/${network}.json`;
  let managerOverride = process.env.BASKET_MANAGER;
  let deploymentPath = process.env.DEPLOYMENT_FILE;
  let examplePath: string | undefined;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if ((arg === "--network" || arg === "-n") && index + 1 < argv.length) {
      network = argv[++index];
      output = `deployments/${network}.json`;
    } else if ((arg === "--output" || arg === "-o") && index + 1 < argv.length) {
      output = argv[++index];
    } else if ((arg === "--manager" || arg === "-m") && index + 1 < argv.length) {
      managerOverride = argv[++index];
    } else if ((arg === "--deployment" || arg === "--deployment-file") && index + 1 < argv.length) {
      deploymentPath = argv[++index];
    } else if ((arg === "--example" || arg === "--example-file") && index + 1 < argv.length) {
      examplePath = argv[++index];
    }
  }

  return { network, output, dryRun, managerOverride, deploymentPath, examplePath };
}

async function fetchBasketAllocation(manager: any, basket: BasketDefinition) {
  const basketId = await getBasketId(manager, basket);
  const config = await manager.basketConfig(basketId);
  const state = await manager.basketState(basketId);
  const allocations = await manager.basketAllocations(basketId);
  const weights: Record<string, number> = {};

  allocations.forEach((item: any) => {
    let symbol: string;
    try {
      symbol = ethers.decodeBytes32String(item.assetId);
    } catch (error) {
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
    token: state.token as string,
  };
}

async function gatherRoles(manager: any) {
  const roles: Record<string, string[]> = {};
  const roleMap = new Map<string, string>();
  for (const roleName of ROLE_NAMES) {
    const roleHex = await manager[roleName]();
    roleMap.set(roleHex, roleName);
  }

  const roleGrantedFilter = manager.filters.RoleGranted();
  const logs = await manager.queryFilter(roleGrantedFilter, 0, "latest");
  for (const log of logs) {
    const roleHex = log.args?.role as string;
    const account = log.args?.account as string;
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
      const currentAdmin: string = await manager.defaultAdmin();
      if (currentAdmin && currentAdmin !== ethers.ZeroAddress) {
        if (!roles.DEFAULT_ADMIN_ROLE) {
          roles.DEFAULT_ADMIN_ROLE = [];
        }
        if (!roles.DEFAULT_ADMIN_ROLE.some((addr) => addr.toLowerCase() === currentAdmin.toLowerCase())) {
          roles.DEFAULT_ADMIN_ROLE.push(currentAdmin);
        }
      }
    } catch (error) {
      console.warn(`⚠️  Unable to resolve defaultAdmin: ${(error as Error).message}`);
    }
  }

  return roles;
}

function isAddress(value: string | undefined): value is string {
  if (!value) return false;
  try {
    getAddress(value);
    return true;
  } catch {
    return false;
  }
}

function tryLoadJson(path?: string): any | undefined {
  if (!path) return undefined;
  try {
    const resolved = resolve(path);
    if (!existsSync(resolved)) return undefined;
    const raw = readFileSync(resolved, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`⚠️  Unable to read ${path}: ${(error as Error).message}`);
    return undefined;
  }
}

function resolveManagerAddress(options: CliOptions): string {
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

  const deploymentCandidate =
    tryLoadJson(options.deploymentPath) ||
    tryLoadJson(`deployments/${network}.json`) ||
    tryLoadJson(options.examplePath) ||
    tryLoadJson(`deployments/${network}.example.json`);
  const managerFromDeployment = deploymentCandidate?.addresses?.BasketManager;
  if (isAddress(managerFromDeployment)) {
    return managerFromDeployment;
  }

  throw new Error(
    "Missing BasketManager address. Imposta BASKET_MANAGER (o BASKET_MANAGER_<NETWORK>) oppure genera deployments/<network>.json."
  );
}

async function main(): Promise<void> {
  const options = parseCliOptions();
  const { network, output, dryRun } = options;
  process.env.HARDHAT_NETWORK = network;

  const managerAddress = resolveManagerAddress(options);
  process.env.BASKET_MANAGER = managerAddress;
  const provider = ethers.provider;
  const deployedCode = await provider.getCode(managerAddress);
  if (!deployedCode || deployedCode === "0x") {
    throw new Error(
      `BasketManager ${managerAddress} non è presente su ${network}. Aggiorna BASKET_MANAGER oppure deploya il contratto prima di esportare.`
    );
  }

  const manager = await getBasketManager(managerAddress);
  const rawChainId = (await provider.getNetwork()).chainId;
  const chainId = typeof rawChainId === "bigint" ? Number(rawChainId) : rawChainId;
  const [deployer] = await ethers.getSigners();

  const baseAssetAddress: string = await manager.baseAsset();
  const baseAsset = await ethers.getContractAt("IERC20Metadata", baseAssetAddress);
  const baseSymbol = await baseAsset.symbol();
  const baseDecimals = Number(await baseAsset.decimals());

  const priceOracle = await manager.priceOracle();

  const basketsConfig: DeploymentJson["config"]["baskets"] = {};
  const basketTokens: Record<string, string> = {};

  for (const basket of BASKETS) {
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

  const deployment: DeploymentJson = {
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

  const absoluteOutput = resolve(output);
  if (dryRun) {
    console.log(JSON.stringify(deployment, null, 2));
    return;
  }

  const dir = dirname(absoluteOutput);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(absoluteOutput, `${JSON.stringify(deployment, null, 2)}\n`);
  console.log(`✅ Deployment snapshot written to ${absoluteOutput}`);

  if (absoluteOutput.endsWith(".json") && absoluteOutput.includes("/deployments/")) {
    try {
      const examplePath = `${absoluteOutput.replace(/\.json$/, ".example.json")}`;
      writeFileSync(examplePath, `${JSON.stringify(deployment, null, 2)}\n`);
      console.log(`ℹ️  Example file refreshed at ${examplePath}`);
    } catch (error) {
      console.warn(`⚠️  Unable to mirror example file: ${(error as Error).message}`);
    }
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("export-deployment failed:", error);
    process.exitCode = 1;
  });
}

export { main };
