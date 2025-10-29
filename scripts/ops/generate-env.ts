#!/usr/bin/env ts-node
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join, resolve } from "path";

interface CliOptions {
  readonly profile: string;
  readonly output: string;
  readonly overwrite: boolean;
}

function parseArgs(): CliOptions {
  const argv = process.argv.slice(2);
  let profile = "local";
  let output = ".env.generated";
  let overwrite = false;

  for (let i = 0; i < argv.length; i += 1) {
    const current = argv[i];
    if ((current === "--profile" || current === "-p") && argv[i + 1]) {
      profile = argv[++i];
    } else if ((current === "--output" || current === "-o") && argv[i + 1]) {
      output = argv[++i];
    } else if (current === "--overwrite") {
      overwrite = true;
    } else {
      console.error(`Argomento non riconosciuto: ${current}`);
      console.error("Uso: npx ts-node scripts/ops/generate-env.ts --profile staging --output .env.staging");
      process.exit(1);
    }
  }

  return { profile, output, overwrite };
}

function formatEnvLine(key: string, value: unknown): string {
  if (typeof value === "string") {
    return `${key}=${value}`;
  }
  if (value === null || value === undefined) {
    return `${key}=`;
  }
  return `${key}=${JSON.stringify(value)}`;
}

async function main(): Promise<void> {
  const { profile, output, overwrite } = parseArgs();
  const secretsDir = resolve("secrets");
  const secretsFile = join(secretsDir, `${profile}.json`);

  if (!existsSync(secretsFile)) {
    console.error(`File secrets non trovato: ${secretsFile}`);
    console.error("Crea secrets/<profile>.json con le coppie chiave/valore da iniettare nello .env");
    process.exit(1);
  }

  const content = readFileSync(secretsFile, "utf8");
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(content);
  } catch (error) {
    console.error(`Impossibile parsare ${secretsFile}: ${(error as Error).message}`);
    process.exit(1);
    return;
  }

  const outputPath = resolve(output);
  if (existsSync(outputPath) && !overwrite) {
    console.error(`File ${outputPath} esiste già. Usa --overwrite per sovrascrivere.`);
    process.exit(1);
  }

  const lines = Object.entries(parsed).map(([key, value]) => formatEnvLine(key, value));
  const dir = dirname(outputPath);
  if (dir && !existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
  writeFileSync(outputPath, `${lines.join("\n")}\n`);

  console.log(`✅ File .env generato: ${outputPath}`);
  console.log("Controlla il contenuto prima di copiarlo in produzione.");
}

main().catch((error) => {
  console.error("generate-env failed:", error);
  process.exit(1);
});
