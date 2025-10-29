#!/usr/bin/env ts-node
import "dotenv/config";
import { createHash } from "crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "fs";
import { dirname, resolve } from "path";
import { ethers } from "./hardhat-runtime";
import {
  BASKETS,
  BasketKey,
  getBasketDefinition,
  getBasketId,
  getBasketManager,
  parseDryRunFlag,
  requireAddressEnv,
} from "./basket-helpers";

interface ProofEntryConfig {
  readonly basket: BasketKey;
  readonly file: string;
  readonly uri?: string;
  readonly register?: boolean;
  readonly sign?: boolean;
}

interface ProofBatchConfig {
  readonly proofs: ProofEntryConfig[];
  readonly output?: string;
  readonly register?: boolean;
  readonly sign?: boolean;
}

interface CliOptions {
  readonly configPath: string;
  readonly outputOverride?: string;
  readonly registerOverride?: boolean;
  readonly signOverride?: boolean;
  readonly dryRun: boolean;
  readonly signerPrivateKey?: string;
}

interface ProofResult {
  readonly basket: BasketKey;
  readonly basketId: bigint;
  readonly file: string;
  readonly hash: string;
  readonly uri?: string;
  readonly registered: boolean;
  readonly txHash?: string;
  readonly signature?: string;
}

function loadConfig(path: string): ProofBatchConfig {
  const absolute = resolve(path);
  const content = readFileSync(absolute, "utf8");
  const parsed = JSON.parse(content) as ProofBatchConfig;
  if (!Array.isArray(parsed?.proofs) || parsed.proofs.length === 0) {
    throw new Error(`Config ${absolute} must contain at least one proof entry`);
  }
  for (const entry of parsed.proofs) {
    if (!entry?.basket || !entry?.file) {
      throw new Error(`Invalid proof entry in ${absolute}. Required fields: basket, file`);
    }
    if (!BASKETS.some((item) => item.key === entry.basket)) {
      throw new Error(`Unsupported basket key ${entry.basket} in ${absolute}`);
    }
  }
  return parsed;
}

function parseCliOptions(): CliOptions {
  const argv = process.argv.slice(2);
  let configPath = process.env.PROOF_BATCH_CONFIG || "config/proofs/batch.json";
  let outputOverride: string | undefined;
  let registerOverride: boolean | undefined;
  let signOverride: boolean | undefined;
  let signerPrivateKey = process.env.AUDITOR_PK || process.env.RESERVE_AUDITOR_PK;
  const dryRun = parseDryRunFlag(argv);

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if ((arg === "--config" || arg === "-c") && index + 1 < argv.length) {
      configPath = argv[++index];
    } else if ((arg === "--output" || arg === "-o") && index + 1 < argv.length) {
      outputOverride = argv[++index];
    } else if (arg === "--register") {
      registerOverride = true;
    } else if (arg === "--no-register") {
      registerOverride = false;
    } else if (arg === "--sign") {
      signOverride = true;
    } else if (arg === "--no-sign") {
      signOverride = false;
    } else if ((arg === "--signer-pk" || arg === "--auditor-pk") && index + 1 < argv.length) {
      signerPrivateKey = argv[++index];
    }
  }

  return {
    configPath,
    outputOverride,
    registerOverride,
    signOverride,
    signerPrivateKey,
    dryRun,
  };
}

function computeProofHash(filePath: string): string {
  const content = readFileSync(filePath);
  const digest = createHash("sha256").update(content).digest("hex");
  return `0x${digest}`;
}

function resolveOutputPath(pathFromConfig?: string): string {
  const defaultDir = resolve("reports/proofs");
  if (!pathFromConfig) {
    const timestamp = new Date().toISOString().replace(/:/g, "-");
    return resolve(defaultDir, `proof-batch-${timestamp}.json`);
  }
  return resolve(pathFromConfig);
}

async function main(): Promise<void> {
  const options = parseCliOptions();
  const config = loadConfig(options.configPath);
  const managerAddress = requireAddressEnv("BASKET_MANAGER");
  const manager = await getBasketManager(managerAddress);
  const dryRun = options.dryRun;

  const wallet = options.signOverride === false
    ? undefined
    : options.signerPrivateKey
      ? new ethers.Wallet(options.signerPrivateKey, ethers.provider)
      : undefined;

  if (wallet && dryRun) {
    console.log("ℹ️  Dry-run: signatures will be produced locally but not broadcast");
  }

  const shouldRegisterBatch = options.registerOverride ?? config.register ?? false;
  const shouldSignBatch = options.signOverride ?? config.sign ?? Boolean(wallet);

  const outputPath = resolveOutputPath(options.outputOverride ?? config.output);
  const summary: ProofResult[] = [];

  for (const entry of config.proofs) {
    const definition = getBasketDefinition(entry.basket);
    const basketId = await getBasketId(manager, definition);
    const filePath = resolve(entry.file);
    const hash = computeProofHash(filePath);
    const register = options.registerOverride ?? entry.register ?? shouldRegisterBatch;
    const sign = options.signOverride ?? entry.sign ?? shouldSignBatch;
    const uri = entry.uri ?? `ipfs://proofs/${definition.key.toLowerCase()}-${hash.slice(2, 10)}`;

    console.log(`\n🧾 Proof for ${definition.key} (basketId=${basketId})`);
    console.log(`   File: ${filePath}`);
    console.log(`   Hash: ${hash}`);
    console.log(`   URI:  ${uri}`);

    let txHash: string | undefined;
    if (register && !dryRun) {
      const tx = await manager.registerProof(Number(basketId), hash, uri);
      const receipt = await tx.wait();
      txHash = tx.hash;
      console.log(`   ✅ Registered on-chain (tx=${tx.hash}, block=${receipt?.blockNumber ?? "?"})`);
    } else if (register && dryRun) {
      console.log("   [dry-run] Would register proof on-chain");
    }

    let signature: string | undefined;
    if (sign && wallet) {
      const sanitizedLabel = `AsiaFlex Proof ${hash}`.replace(/[:]/g, "-");
      const message = ethers.solidityPackedKeccak256(
        ["string", "bytes32", "uint8"],
        [sanitizedLabel, hash, Number(basketId)]
      );
      signature = await wallet.signMessage(ethers.getBytes(message));
      console.log(`   ✍️  Signature (wallet ${wallet.address}): ${signature}`);
    } else if (sign && !wallet) {
      console.warn("   ⚠️  Signing requested but no signer private key provided");
    }

    summary.push({
      basket: definition.key,
      basketId,
      file: filePath,
      hash,
      uri,
      registered: Boolean(register && !dryRun),
      txHash,
      signature,
    });
  }

  const directory = dirname(outputPath);
  if (!existsSync(directory)) {
    mkdirSync(directory, { recursive: true });
  }
  writeFileSync(outputPath, JSON.stringify({ generatedAt: new Date().toISOString(), proofs: summary }, null, 2));
  console.log(`\n📝 Proof batch summary written to ${outputPath}`);
}

if (require.main === module) {
  main().catch((error) => {
    console.error("manage-proofs failed:", error);
    process.exit(1);
  });
}

export { main };
