"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
require("dotenv/config");
const hardhat_1 = require("hardhat");
async function main() {
    const manager = process.env.BASKET_MANAGER;
    if (!manager) {
        console.log("BASKET_MANAGER not set in env. Provide it or we'll deploy a new manager.");
        return;
    }
    const provider = hardhat_1.ethers.provider;
    const code = await provider.getCode(manager);
    console.log(`Manager: ${manager}`);
    console.log(`Code size: ${code === "0x" ? 0 : code.length / 2}`);
    const balance = await provider.getBalance(manager);
    console.log(`Balance: ${hardhat_1.ethers.formatEther(balance)} ETH`);
    try {
        // attempt to call basketState(0) to see if ABI matches
        const managerContract = await hardhat_1.ethers.getContractAt("BasketManager", manager);
        const state = await managerContract.basketState(0);
        console.log("basketState(0).token:", state.token);
    }
    catch (err) {
        console.error("basketState call failed:", err.message);
    }
}
if (require.main === module) {
    main()
        .then(() => process.exit(0))
        .catch((e) => {
        console.error(e);
        process.exit(1);
    });
}
