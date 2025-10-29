"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const hardhat_runtime_1 = require("./hardhat-runtime");
const basketIds_1 = require("./basketIds");
const basket_helpers_1 = require("./basket-helpers");
const ERC20_ABI = [
    "function decimals() view returns (uint8)",
    "function balanceOf(address) view returns (uint256)",
    "function allowance(address,address) view returns (uint256)",
    "function approve(address,uint256) returns (bool)",
];
function parseArgs() {
    const argv = process.argv.slice(2);
    let basket = "";
    let amount = "";
    let network = process.env.HARDHAT_NETWORK || "sepolia";
    let dryRun = (0, basket_helpers_1.parseDryRunFlag)(argv);
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        if (a === "--dry-run" || a === "--dryRun") {
            dryRun = true;
            continue;
        }
        if (a === "--basket" && i + 1 < argv.length) {
            basket = argv[++i];
        }
        else if (a === "--amount" && i + 1 < argv.length) {
            amount = argv[++i];
        }
        else if (a === "--network" && i + 1 < argv.length) {
            network = argv[++i];
        }
    }
    if (!basket || !amount) {
        console.error("Usage: npx ts-node scripts/ops/mint.ts --basket EUFX --amount 100 --network sepolia");
        process.exit(1);
    }
    return { basket: basket.toUpperCase(), amount, network, dryRun };
}
function envVarForBasket(b) {
    switch (b) {
        case "EUFX":
            return "TOK_EUFX";
        case "ASFX":
            return "TOK_ASFX";
        case "EUBOND":
            return "TOK_EUBOND";
        case "ASBOND":
            return "TOK_ASBOND";
        case "EUAS":
            return "TOK_EUAS";
        default:
            throw new Error(`Unsupported basket ${b}`);
    }
}
async function main() {
    const { basket, amount, network, dryRun } = parseArgs();
    const managerAddress = (0, basket_helpers_1.requireAddressEnv)("BASKET_MANAGER");
    const tokenEnvName = envVarForBasket(basket);
    const tokenEnvVal = (0, basket_helpers_1.requireAddressEnv)(tokenEnvName);
    // Set network via HARDHAT_NETWORK env for provider selection
    process.env.HARDHAT_NETWORK = network;
    const [signer] = await hardhat_runtime_1.ethers.getSigners();
    const manager = await hardhat_runtime_1.ethers.getContractAt("BasketManager", managerAddress, signer);
    const id = basketIds_1.BASKET_ID[basket];
    if (id === undefined) {
        throw new Error(`Unknown basket identifier for key ${basket}`);
    }
    const state = await manager.basketState(id);
    if (state.token.toLowerCase() !== tokenEnvVal.toLowerCase()) {
        throw new Error(`Basket token mismatch on-chain ${state.token} != env ${tokenEnvVal}`);
    }
    const basketToken = await hardhat_runtime_1.ethers.getContractAt("BasketToken", state.token, signer);
    const baseAssetAddr = await manager.baseAsset();
    const baseAsset = new hardhat_runtime_1.ethers.Contract(baseAssetAddr, ERC20_ABI, signer);
    const baseDecimals = await baseAsset.decimals();
    const tokenDecimalsBig = await basketToken.decimals();
    const tokenDecimals = Number(tokenDecimalsBig);
    const baseAmount = hardhat_runtime_1.ethers.parseUnits(amount, baseDecimals);
    const proofHashEnv = process.env.MINT_PROOF_HASH ?? process.env.PROOF_HASH;
    if (!proofHashEnv) {
        throw new Error("Missing proof hash. Export MINT_PROOF_HASH/PROOF_HASH with the attestation registered on BasketManager.");
    }
    if (!hardhat_runtime_1.ethers.isHexString(proofHashEnv, 32)) {
        throw new Error(`Invalid proof hash ${proofHashEnv}. Expected 32-byte hex string.`);
    }
    const proofHash = proofHashEnv;
    console.log(`Minting ${basket} with base amount ${amount} (decimals ${baseDecimals})`);
    const balance = await baseAsset.balanceOf(signer.address);
    console.log(`Signer base balance: ${hardhat_runtime_1.ethers.formatUnits(balance, baseDecimals)}`);
    const allowance = await baseAsset.allowance(signer.address, managerAddress);
    console.log(`Allowance to manager: ${hardhat_runtime_1.ethers.formatUnits(allowance, baseDecimals)}`);
    if (allowance < baseAmount) {
        if (dryRun) {
            console.log(`[dry-run] Would approve ${hardhat_runtime_1.ethers.formatUnits(baseAmount, baseDecimals)} to manager ${managerAddress}`);
        }
        else {
            console.log(`Approving ${hardhat_runtime_1.ethers.formatUnits(baseAmount, baseDecimals)} to manager ${managerAddress}`);
            const approveTx = await baseAsset.approve(managerAddress, baseAmount);
            console.log(`Approve tx: ${approveTx.hash}`);
            await approveTx.wait();
        }
    }
    if (balance < baseAmount) {
        throw new Error(`Insufficient base balance: have ${hardhat_runtime_1.ethers.formatUnits(balance, baseDecimals)}, need ${amount}`);
    }
    // derive region and strategy from numeric id
    const regionVal = Math.floor(Number(id) / 3);
    const strategyVal = Number(id) % 3;
    const previewTokens = await manager.mint.staticCall(regionVal, strategyVal, baseAmount, 0, signer.address, proofHash);
    console.log(`Preview tokens: ${hardhat_runtime_1.ethers.formatUnits(previewTokens, tokenDecimals)}`);
    if (dryRun) {
        (0, basket_helpers_1.logDryRunNotice)();
        console.log(`[dry-run] Would call BasketManager.mint for basket ${basket}`);
        return;
    }
    const tx = await manager.mint(regionVal, strategyVal, baseAmount, 0, signer.address, proofHash);
    console.log(`Mint tx: ${tx.hash}`);
    const receipt = await tx.wait();
    if (receipt) {
        console.log(`Confirmed in block ${receipt.blockNumber}, gasUsed ${receipt.gasUsed?.toString()}`);
    }
    else {
        console.log(`Transaction sent, no receipt available`);
    }
    const tokenBalance = await basketToken.balanceOf(signer.address);
    console.log(`Beneficiary ${signer.address} ${basket} balance: ${hardhat_runtime_1.ethers.formatUnits(tokenBalance, tokenDecimals)}`);
}
if (require.main === module) {
    main().catch((err) => {
        console.error("Mint failed:", err);
        process.exitCode = 1;
    });
}
