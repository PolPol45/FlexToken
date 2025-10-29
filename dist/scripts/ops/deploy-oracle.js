"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const hardhat_1 = require("hardhat");
const MockMedianOracle__factory_1 = require("../../typechain-types/factories/contracts/mocks/MockMedianOracle__factory");
function parseArgs() {
    const argv = process.argv.slice(2);
    let mode = process.env.ORACLE_MODE ?? "mock";
    let admin = process.env.ORACLE_ADMIN;
    let attach = process.env.ORACLE_ATTACH ?? process.env.ORACLE;
    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        if (arg === "--managed") {
            mode = "managed";
        }
        else if (arg === "--mock") {
            mode = "mock";
        }
        else if ((arg === "--admin" || arg === "-a") && argv[i + 1]) {
            admin = argv[++i];
        }
        else if ((arg === "--attach" || arg === "-t") && argv[i + 1]) {
            attach = argv[++i];
        }
    }
    return { mode, admin, attach };
}
async function main() {
    const { mode, admin, attach } = parseArgs();
    const [deployer] = await hardhat_1.ethers.getSigners();
    if (mode === "managed") {
        if (!attach || !hardhat_1.ethers.isAddress(attach)) {
            throw new Error("Managed mode requires a valid --attach <oracleAddress>");
        }
        console.log("🔗 Using existing oracle in managed mode");
        console.log(`ADMIN_ACCOUNT=${admin ?? "<unchanged>"}`);
        console.log(`ORACLE=${attach}`);
        console.log("➡️  Configure Chainlink/ECB feeds via npm run ops:oracle:chainlink");
        return;
    }
    const resolvedAdmin = admin ?? deployer.address;
    console.log(`Deploying MockMedianOracle with admin ${resolvedAdmin}`);
    const oracleFactory = new MockMedianOracle__factory_1.MockMedianOracle__factory(deployer);
    const oracle = await oracleFactory.deploy(resolvedAdmin);
    await oracle.waitForDeployment();
    const oracleAddress = await oracle.getAddress();
    console.log(`ORACLE=${oracleAddress}`);
    console.log(`DEPLOYER=${deployer.address}`);
    const feedRole = await oracle.FEED_ROLE();
    const hasRole = await oracle.hasRole(feedRole, deployer.address);
    console.log(`Deployer has FEED_ROLE: ${hasRole}`);
}
if (require.main === module) {
    main().catch((error) => {
        console.error("deploy-oracle failed:", error);
        process.exitCode = 1;
    });
}
