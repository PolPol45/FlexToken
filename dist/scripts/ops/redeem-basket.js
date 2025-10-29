"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const hardhat_runtime_1 = require("./hardhat-runtime");
const basket_helpers_1 = require("./basket-helpers");
const ERC20_ABI = ["function decimals() view returns (uint8)", "function balanceOf(address) view returns (uint256)"];
function readEnv(name) {
    return process.env[name] ?? process.env[name.toUpperCase()];
}
function resolveConfig() {
    const basketKeyInput = readEnv("REDEEM_BASKET_KEY") ?? readEnv("BASKET_KEY") ?? readEnv("BASKET") ?? "";
    const amount = readEnv("REDEEM_TOKEN_AMOUNT") ?? readEnv("TOKEN_AMOUNT");
    const minBase = readEnv("REDEEM_MIN_BASE") ?? readEnv("MIN_BASE") ?? "0";
    const recipient = readEnv("REDEEM_RECIPIENT") ?? readEnv("RECIPIENT");
    if (!basketKeyInput) {
        throw new Error(`Missing basket key. Set REDEEM_BASKET_KEY (one of ${basket_helpers_1.BASKETS.map((item) => item.key).join(", ")}).`);
    }
    if (!amount) {
        throw new Error("Missing token amount. Set REDEEM_TOKEN_AMOUNT (human-readable units).");
    }
    const key = basketKeyInput.toUpperCase();
    if (!basket_helpers_1.BASKETS.some((item) => item.key === key)) {
        throw new Error(`Unknown basket key ${basketKeyInput}. Supported keys: ${basket_helpers_1.BASKETS.map((item) => item.key).join(", ")}`);
    }
    return {
        basketKey: key,
        amount,
        minBase,
        recipient,
    };
}
async function main() {
    const { basketKey, amount, minBase, recipient } = resolveConfig();
    const basket = (0, basket_helpers_1.getBasketDefinition)(basketKey);
    const managerAddress = (0, basket_helpers_1.requireAddressEnv)("BASKET_MANAGER");
    const tokenAddress = (0, basket_helpers_1.requireAddressEnv)(basket.tokenEnv);
    const dryRun = (0, basket_helpers_1.parseDryRunFlag)();
    const [signer] = await hardhat_runtime_1.ethers.getSigners();
    const network = await hardhat_runtime_1.ethers.provider.getNetwork();
    const manager = await (0, basket_helpers_1.getBasketManager)(managerAddress);
    const basketId = await (0, basket_helpers_1.getBasketId)(manager, basket);
    const state = await manager.basketState(basketId);
    if (state.token === hardhat_runtime_1.ethers.ZeroAddress) {
        throw new Error(`Basket ${basket.key} is not registered yet.`);
    }
    if (state.token.toLowerCase() !== tokenAddress.toLowerCase()) {
        console.warn(`⚠️  BasketManager token ${state.token} differs from ${tokenAddress} (env ${basket.tokenEnv})`);
    }
    const baseAssetAddress = await manager.baseAsset();
    const basketToken = await hardhat_runtime_1.ethers.getContractAt("BasketToken", state.token);
    const baseAsset = new hardhat_runtime_1.ethers.Contract(baseAssetAddress, ERC20_ABI, signer);
    const tokenDecimals = await basketToken.decimals();
    const baseDecimals = await baseAsset.decimals();
    const tokenAmount = hardhat_runtime_1.ethers.parseUnits(amount, tokenDecimals);
    const minBaseAmount = hardhat_runtime_1.ethers.parseUnits(minBase, baseDecimals);
    const payout = recipient ?? signer.address;
    console.log(`🔄 Redeeming ${basket.key} basket token`);
    console.log(`🌐 Network: ${network.name} (${network.chainId})`);
    console.log(`👤 Signer: ${signer.address}`);
    console.log(`🏦 BasketManager: ${managerAddress}`);
    console.log(`🎯 Recipient: ${payout}`);
    console.log(`🎟️  Token amount: ${hardhat_runtime_1.ethers.formatUnits(tokenAmount, tokenDecimals)}`);
    console.log(`💵 Min base amount: ${hardhat_runtime_1.ethers.formatUnits(minBaseAmount, baseDecimals)}`);
    if (dryRun) {
        (0, basket_helpers_1.logDryRunNotice)();
    }
    const tokenBalanceBefore = await basketToken.balanceOf(signer.address);
    const recipientBalanceBefore = await baseAsset.balanceOf(payout);
    console.log(`🎟️  Signer ${basket.key} balance: ${hardhat_runtime_1.ethers.formatUnits(tokenBalanceBefore, tokenDecimals)}`);
    console.log(`💰 Recipient base balance: ${hardhat_runtime_1.ethers.formatUnits(recipientBalanceBefore, baseDecimals)}`);
    const preview = await manager.redeem.staticCall(basket.region, basket.strategy, tokenAmount, minBaseAmount, payout);
    console.log(`🔍 Preview base out: ${hardhat_runtime_1.ethers.formatUnits(preview, baseDecimals)} (nav-driven estimate)`);
    if (dryRun) {
        console.log(`[dry-run] Would call BasketManager.redeem for ${basket.key}`);
        return;
    }
    const tx = await manager.redeem(basket.region, basket.strategy, tokenAmount, minBaseAmount, payout);
    console.log(`🚀 Redeem transaction sent: ${tx.hash}`);
    const receipt = await tx.wait();
    console.log(`✅ Redeem confirmed in block ${receipt?.blockNumber ?? "unknown"}`);
    const tokenBalanceAfter = await basketToken.balanceOf(signer.address);
    const recipientBalanceAfter = await baseAsset.balanceOf(payout);
    console.log(`🎟️  Signer ${basket.key} balance (post): ${hardhat_runtime_1.ethers.formatUnits(tokenBalanceAfter, tokenDecimals)}`);
    console.log(`💰 Recipient base balance (post): ${hardhat_runtime_1.ethers.formatUnits(recipientBalanceAfter, baseDecimals)}`);
}
if (require.main === module) {
    main().catch((error) => {
        console.error("❌ Redeem failed:", error);
        process.exitCode = 1;
    });
}
