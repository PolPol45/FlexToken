import "dotenv/config";
import { ethers } from "hardhat";
import { MockMedianOracle__factory } from "../../typechain-types/factories/contracts/mocks/MockMedianOracle__factory";
import type { MockMedianOracle } from "../../typechain-types/contracts/mocks/MockMedianOracle";

interface CliOptions {
  readonly mode: "mock" | "managed";
  readonly admin?: string;
  readonly attach?: string;
}

function parseArgs(): CliOptions {
  const argv = process.argv.slice(2);
  let mode: "mock" | "managed" = (process.env.ORACLE_MODE as "mock" | "managed") ?? "mock";
  let admin = process.env.ORACLE_ADMIN;
  let attach = process.env.ORACLE_ATTACH ?? process.env.ORACLE;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--managed") {
      mode = "managed";
    } else if (arg === "--mock") {
      mode = "mock";
    } else if ((arg === "--admin" || arg === "-a") && argv[i + 1]) {
      admin = argv[++i];
    } else if ((arg === "--attach" || arg === "-t") && argv[i + 1]) {
      attach = argv[++i];
    }
  }

  return { mode, admin, attach };
}

async function main(): Promise<void> {
  const { mode, admin, attach } = parseArgs();
  const [deployer] = await ethers.getSigners();

  if (mode === "managed") {
    if (!attach || !ethers.isAddress(attach)) {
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

  const oracleFactory = new MockMedianOracle__factory(deployer);
  const oracle: MockMedianOracle = await oracleFactory.deploy(resolvedAdmin);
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

export { main };
