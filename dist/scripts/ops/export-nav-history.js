"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const fs_1 = require("fs");
const path_1 = require("path");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
function parseArgs() {
    const argv = process.argv.slice(2);
    let network = process.env.HARDHAT_NETWORK ?? "sepolia";
    let output = process.env.NAV_EXPORT_OUTPUT ?? `reports/nav/${network}-${Date.now()}.json`;
    let fromBlock;
    let toBlock;
    let format = process.env.NAV_EXPORT_FORMAT ?? "json";
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if ((arg === "--network" || arg === "-n") && argv[index + 1]) {
            network = argv[++index];
            output = `reports/nav/${network}-${Date.now()}.json`;
        }
        else if ((arg === "--output" || arg === "-o") && argv[index + 1]) {
            output = argv[++index];
        }
        else if (arg === "--from-block" && argv[index + 1]) {
            fromBlock = Number(argv[++index]);
        }
        else if (arg === "--to-block" && argv[index + 1]) {
            toBlock = Number(argv[++index]);
        }
        else if (arg === "--format" && argv[index + 1]) {
            const candidate = argv[++index].toLowerCase();
            format = candidate === "csv" ? "csv" : "json";
        }
    }
    return { network, output, fromBlock, toBlock, format };
}
function ensureDirectory(filePath) {
    const dir = (0, path_1.dirname)(filePath);
    if (!(0, fs_1.existsSync)(dir)) {
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    }
}
async function main() {
    const { network, output, fromBlock, toBlock, format } = parseArgs();
    process.env.HARDHAT_NETWORK = network;
    const managerAddress = (0, basket_helpers_1.requireAddressEnv)("BASKET_MANAGER");
    const manager = await (0, basket_helpers_1.getBasketManager)(managerAddress);
    const provider = hardhat_runtime_1.ethers.provider;
    const definitionMap = new Map();
    for (const basket of basket_helpers_1.BASKETS) {
        const id = Number(await (0, basket_helpers_1.getBasketId)(manager, basket));
        definitionMap.set(id, basket);
    }
    const navEntries = [];
    const toBlockResolved = toBlock ?? (await provider.getBlockNumber());
    const fromBlockResolved = fromBlock ?? Math.max(0, toBlockResolved - 500000);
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
        const entry = {
            basket: definition.key,
            basketId,
            nav: nav.toString(),
            timestamp,
            txHash: log.transactionHash,
            blockNumber: log.blockNumber,
        };
        navEntries.push(entry);
    }
    ensureDirectory((0, path_1.resolve)(output));
    if (format === "json") {
        const payload = {
            generatedAt: new Date().toISOString(),
            network,
            manager: managerAddress,
            fromBlock: fromBlockResolved,
            toBlock: toBlockResolved,
            entries: navEntries,
        };
        (0, fs_1.writeFileSync)((0, path_1.resolve)(output), `${JSON.stringify(payload, null, 2)}\n`);
    }
    else {
        const header = "basket,basketId,nav,timestamp,txHash,blockNumber";
        const rows = navEntries.map((entry) => `${entry.basket},${entry.basketId},${entry.nav},${entry.timestamp},${entry.txHash},${entry.blockNumber}`);
        (0, fs_1.writeFileSync)((0, path_1.resolve)(output), `${[header, ...rows].join("\n")}\n`);
    }
    console.log(`✅ NAV history exported (${navEntries.length} rows) to ${(0, path_1.resolve)(output)} [${fromBlockResolved}-${toBlockResolved}]`);
}
if (require.main === module) {
    main().catch((error) => {
        console.error("export-nav-history failed:", error);
        process.exitCode = 1;
    });
}
