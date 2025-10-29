import "dotenv/config";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { ethers } from "./hardhat-runtime";
import { BASKETS, getBasketDefinition, getBasketId, getBasketManager, requireAddressEnv } from "./basket-helpers";

interface CliOptions {
  readonly network: string;
  readonly output: string;
  readonly fromBlock?: number;
  readonly toBlock?: number;
  readonly format: "json" | "csv";
}

type NavEntry = {
  basket: string;
  basketId: number;
  nav: string;
  timestamp: number;
  txHash: string;
  blockNumber: number;
};

function parseArgs(): CliOptions {
  const argv = process.argv.slice(2);
  let network = process.env.HARDHAT_NETWORK ?? "sepolia";
  let output = process.env.NAV_EXPORT_OUTPUT ?? `reports/nav/${network}-${Date.now()}.json`;
  let fromBlock: number | undefined;
  let toBlock: number | undefined;
  let format: "json" | "csv" = (process.env.NAV_EXPORT_FORMAT as "json" | "csv") ?? "json";

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if ((arg === "--network" || arg === "-n") && argv[index + 1]) {
      network = argv[++index];
      output = `reports/nav/${network}-${Date.now()}.json`;
    } else if ((arg === "--output" || arg === "-o") && argv[index + 1]) {
      output = argv[++index];
    } else if (arg === "--from-block" && argv[index + 1]) {
      fromBlock = Number(argv[++index]);
    } else if (arg === "--to-block" && argv[index + 1]) {
      toBlock = Number(argv[++index]);
    } else if (arg === "--format" && argv[index + 1]) {
      const candidate = argv[++index].toLowerCase();
      format = candidate === "csv" ? "csv" : "json";
    }
  }

  return { network, output, fromBlock, toBlock, format };
}

function ensureDirectory(filePath: string): void {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

async function main(): Promise<void> {
  const { network, output, fromBlock, toBlock, format } = parseArgs();
  process.env.HARDHAT_NETWORK = network;

  const managerAddress = requireAddressEnv("BASKET_MANAGER");
  const manager = await getBasketManager(managerAddress);
  const provider = ethers.provider;

  const definitionMap = new Map<number, ReturnType<typeof getBasketDefinition>>();
  for (const basket of BASKETS) {
    const id = Number(await getBasketId(manager, basket));
    definitionMap.set(id, basket);
  }

  const navEntries: NavEntry[] = [];
  const toBlockResolved = toBlock ?? (await provider.getBlockNumber());
  const fromBlockResolved = fromBlock ?? Math.max(0, toBlockResolved - 500_000);

  const filter = manager.filters.NAVRefreshed();
  const logs = await manager.queryFilter(filter, fromBlockResolved, toBlockResolved);

  for (const log of logs) {
    const basketId = Number(log.args?.basketId ?? 0);
    const nav = log.args?.nav ?? 0n;
    const timestamp = Number(log.args?.timestamp ?? 0n);
    const definition = definitionMap.get(basketId);
    if (!definition) {
      continue;
    }
    const entry: NavEntry = {
      basket: definition.key,
      basketId,
      nav: nav.toString(),
      timestamp,
      txHash: log.transactionHash,
      blockNumber: log.blockNumber,
    };
    navEntries.push(entry);
  }

  ensureDirectory(resolve(output));

  if (format === "json") {
    const payload = {
      generatedAt: new Date().toISOString(),
      network,
      manager: managerAddress,
      fromBlock: fromBlockResolved,
      toBlock: toBlockResolved,
      entries: navEntries,
    };
    writeFileSync(resolve(output), `${JSON.stringify(payload, null, 2)}\n`);
  } else {
    const header = "basket,basketId,nav,timestamp,txHash,blockNumber";
    const rows = navEntries.map(
      (entry) =>
        `${entry.basket},${entry.basketId},${entry.nav},${entry.timestamp},${entry.txHash},${entry.blockNumber}`
    );
    writeFileSync(resolve(output), `${[header, ...rows].join("\n")}\n`);
  }

  console.log(
    `✅ NAV history exported (${navEntries.length} rows) to ${resolve(output)} [${fromBlockResolved}-${toBlockResolved}]`
  );
}

if (require.main === module) {
  main().catch((error) => {
    console.error("export-nav-history failed:", error);
    process.exitCode = 1;
  });
}

export { main };
