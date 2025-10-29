"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const hardhat_runtime_1 = require("../ops/hardhat-runtime");
const MockERC20__factory_1 = require("../../typechain-types/factories/contracts/mocks/MockERC20__factory");
const MockMedianOracle__factory_1 = require("../../typechain-types/factories/contracts/mocks/MockMedianOracle__factory");
const BasketManager__factory_1 = require("../../typechain-types/factories/contracts/baskets/BasketManager__factory");
async function main() {
    const [deployer] = await hardhat_runtime_1.ethers.getSigners();
    const admin = deployer.address;
    const adminDelayEnv = process.env.ADMIN_DELAY_SECONDS ? Number(process.env.ADMIN_DELAY_SECONDS) : undefined;
    const adminDelay = adminDelayEnv && adminDelayEnv > 0 ? adminDelayEnv : 2 * 24 * 60 * 60; // default 2 days
    const baseAssetFactory = new MockERC20__factory_1.MockERC20__factory(deployer);
    const baseAsset = await baseAssetFactory.deploy("Mock USD", "mUSD");
    await baseAsset.waitForDeployment();
    const baseAssetAddress = await baseAsset.getAddress();
    await (await baseAsset.mint(deployer.address, hardhat_runtime_1.ethers.parseUnits("1000000", 18))).wait();
    const oracleFactory = new MockMedianOracle__factory_1.MockMedianOracle__factory(deployer);
    const oracle = await oracleFactory.deploy(admin);
    await oracle.waitForDeployment();
    const oracleAddress = await oracle.getAddress();
    const managerFactory = new BasketManager__factory_1.BasketManager__factory(deployer);
    const manager = await managerFactory.deploy(admin, adminDelay, baseAssetAddress, oracleAddress);
    await manager.waitForDeployment();
    const managerAddress = await manager.getAddress();
    const now = Math.floor(Date.now() / 1000);
    await (await oracle.setPrice(bytes32FromString("EURUSD"), hardhat_runtime_1.ethers.parseUnits("1", 18), now, 18, false)).wait();
    console.log("BASKET_MANAGER=" + managerAddress);
    console.log("BASE_ASSET=" + baseAssetAddress);
    console.log("ORACLE=" + oracleAddress);
}
function bytes32FromString(value) {
    return hardhat_runtime_1.ethers.id(value).slice(0, 66);
}
if (require.main === module) {
    main().catch((error) => {
        console.error("Deployment failed:", error);
        process.exitCode = 1;
    });
}
