#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const path_1 = require("path");
const hardhat_1 = require("hardhat");
function usage() {
    console.error("Usage: npx ts-node scripts/ops/hash-proof.ts --file <path> [--register basketId] [--uri <uri>]");
    process.exit(1);
}
function parseArgs() {
    const argv = process.argv.slice(2);
    let file = "";
    let basketId;
    let uri;
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--file" && argv[i + 1]) {
            file = argv[++i];
        }
        else if (arg === "--register" && argv[i + 1]) {
            basketId = Number(argv[++i]);
        }
        else if (arg === "--uri" && argv[i + 1]) {
            uri = argv[++i];
        }
        else {
            console.error(`Unknown argument ${arg}`);
            usage();
        }
    }
    if (!file)
        usage();
    return { file, basketId, uri };
}
async function main() {
    const { file, basketId, uri } = parseArgs();
    const absolute = (0, path_1.resolve)(file);
    const buffer = (0, fs_1.readFileSync)(absolute);
    const hash = (0, crypto_1.createHash)("sha256").update(buffer).digest("hex");
    const hashBytes32 = `0x${hash}`;
    console.log(`📄 File: ${absolute}`);
    console.log(`🔐 SHA256: ${hashBytes32}`);
    if (basketId !== undefined) {
        const managerAddr = process.env.BASKET_MANAGER ?? "";
        if (!/^0x[a-fA-F0-9]{40}$/.test(managerAddr)) {
            throw new Error("Missing/invalid BASKET_MANAGER env for on-chain registration");
        }
        const proofUri = uri ?? `ipfs://proofs/${(0, path_1.basename)(absolute)}`;
        const [signer] = await hardhat_1.ethers.getSigners();
        const manager = await hardhat_1.ethers.getContractAt("BasketManager", managerAddr, signer);
        console.log(`📤 Registering proof on BasketManager ${managerAddr} (basketId=${basketId})…`);
        const tx = await manager.registerProof(basketId, hashBytes32, proofUri);
        const receipt = await tx.wait();
        console.log(`✅ Proof registered. tx=${tx.hash} block=${receipt?.blockNumber ?? "?"} gasUsed=${receipt?.gasUsed?.toString()}`);
    }
}
main().catch((error) => {
    console.error("hash-proof failed:", error);
    process.exit(1);
});
