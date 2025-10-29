#!/usr/bin/env ts-node
import "dotenv/config";
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { basename, resolve } from "path";
import { ethers } from "hardhat";

function usage(): never {
  console.error("Usage: npx ts-node scripts/ops/hash-proof.ts --file <path> [--register basketId] [--uri <uri>]");
  process.exit(1);
}

function parseArgs() {
  const argv = process.argv.slice(2);
  let file = "";
  let basketId: number | undefined;
  let uri: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--file" && argv[i + 1]) {
      file = argv[++i];
    } else if (arg === "--register" && argv[i + 1]) {
      basketId = Number(argv[++i]);
    } else if (arg === "--uri" && argv[i + 1]) {
      uri = argv[++i];
    } else {
      console.error(`Unknown argument ${arg}`);
      usage();
    }
  }

  if (!file) usage();
  return { file, basketId, uri };
}

async function main(): Promise<void> {
  const { file, basketId, uri } = parseArgs();
  const absolute = resolve(file);
  const buffer = readFileSync(absolute);
  const hash = createHash("sha256").update(buffer).digest("hex");
  const hashBytes32 = `0x${hash}`;

  console.log(`📄 File: ${absolute}`);
  console.log(`🔐 SHA256: ${hashBytes32}`);

  if (basketId !== undefined) {
    const managerAddr = process.env.BASKET_MANAGER ?? "";
    if (!/^0x[a-fA-F0-9]{40}$/.test(managerAddr)) {
      throw new Error("Missing/invalid BASKET_MANAGER env for on-chain registration");
    }
    const proofUri = uri ?? `ipfs://proofs/${basename(absolute)}`;
    const [signer] = await ethers.getSigners();
    const manager = await ethers.getContractAt("BasketManager", managerAddr, signer);
    console.log(`📤 Registering proof on BasketManager ${managerAddr} (basketId=${basketId})…`);
    const tx = await manager.registerProof(basketId, hashBytes32, proofUri);
    const receipt = await tx.wait();
    console.log(
      `✅ Proof registered. tx=${tx.hash} block=${receipt?.blockNumber ?? "?"} gasUsed=${receipt?.gasUsed?.toString()}`
    );
  }
}

main().catch((error) => {
  console.error("hash-proof failed:", error);
  process.exit(1);
});
