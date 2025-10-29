#!/usr/bin/env ts-node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const fs_1 = require("fs");
const path_1 = require("path");
function parseArgs() {
    const argv = process.argv.slice(2);
    let profile = "local";
    let output = ".env.generated";
    let overwrite = false;
    for (let i = 0; i < argv.length; i += 1) {
        const current = argv[i];
        if ((current === "--profile" || current === "-p") && argv[i + 1]) {
            profile = argv[++i];
        }
        else if ((current === "--output" || current === "-o") && argv[i + 1]) {
            output = argv[++i];
        }
        else if (current === "--overwrite") {
            overwrite = true;
        }
        else {
            console.error(`Argomento non riconosciuto: ${current}`);
            console.error("Uso: npx ts-node scripts/ops/generate-env.ts --profile staging --output .env.staging");
            process.exit(1);
        }
    }
    return { profile, output, overwrite };
}
function formatEnvLine(key, value) {
    if (typeof value === "string") {
        return `${key}=${value}`;
    }
    if (value === null || value === undefined) {
        return `${key}=`;
    }
    return `${key}=${JSON.stringify(value)}`;
}
async function main() {
    const { profile, output, overwrite } = parseArgs();
    const secretsDir = (0, path_1.resolve)("secrets");
    const secretsFile = (0, path_1.join)(secretsDir, `${profile}.json`);
    if (!(0, fs_1.existsSync)(secretsFile)) {
        console.error(`File secrets non trovato: ${secretsFile}`);
        console.error("Crea secrets/<profile>.json con le coppie chiave/valore da iniettare nello .env");
        process.exit(1);
    }
    const content = (0, fs_1.readFileSync)(secretsFile, "utf8");
    let parsed;
    try {
        parsed = JSON.parse(content);
    }
    catch (error) {
        console.error(`Impossibile parsare ${secretsFile}: ${error.message}`);
        process.exit(1);
        return;
    }
    const outputPath = (0, path_1.resolve)(output);
    if ((0, fs_1.existsSync)(outputPath) && !overwrite) {
        console.error(`File ${outputPath} esiste già. Usa --overwrite per sovrascrivere.`);
        process.exit(1);
    }
    const lines = Object.entries(parsed).map(([key, value]) => formatEnvLine(key, value));
    const dir = (0, path_1.dirname)(outputPath);
    if (dir && !(0, fs_1.existsSync)(dir)) {
        (0, fs_1.mkdirSync)(dir, { recursive: true });
    }
    (0, fs_1.writeFileSync)(outputPath, `${lines.join("\n")}\n`);
    console.log(`✅ File .env generato: ${outputPath}`);
    console.log("Controlla il contenuto prima di copiarlo in produzione.");
}
main().catch((error) => {
    console.error("generate-env failed:", error);
    process.exit(1);
});
