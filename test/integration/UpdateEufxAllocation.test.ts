import { expect } from "chai";
import { ethers } from "hardhat";
import { BasketManager__factory } from "../../typechain-types/factories/contracts/baskets/BasketManager__factory";
import { BasketToken__factory } from "../../typechain-types/factories/contracts/baskets/BasketToken__factory";
import { MockMedianOracle__factory } from "../../typechain-types/factories/contracts/mocks/MockMedianOracle__factory";
import { MockERC20__factory } from "../../typechain-types/factories/contracts/mocks/MockERC20__factory";
import type { BasketManager } from "../../typechain-types/contracts/baskets/BasketManager";
import { buildCanonicalAssets, main as runUpdateEufx } from "../../scripts/ops/update-eufx-allocation";
import { encodeAssetId } from "../../scripts/ops/basket-helpers";

describe("update-eufx-allocation script", function () {
  this.timeout(90_000);

  beforeEach(async function () {
    await ethers.provider.send("hardhat_reset", []);
  });

  afterEach(function () {
    delete process.env.BASKET_MANAGER;
  });

  it("updates EUFX allocation to the canonical structure", async function () {
    const [admin] = await ethers.getSigners();
    const baseAsset = await new MockERC20__factory(admin).deploy("Mock USD", "mUSD");
    await baseAsset.waitForDeployment();

    const oracle = await new MockMedianOracle__factory(admin).deploy(admin.address);
    await oracle.waitForDeployment();

    const manager: BasketManager = await new BasketManager__factory(admin).deploy(
      admin.address,
      0,
      await baseAsset.getAddress(),
      await oracle.getAddress()
    );
    await manager.waitForDeployment();

    const token = await new BasketToken__factory(admin).deploy("EUFX Token", "EUFX", await manager.getAddress());
    await token.waitForDeployment();

    // Register EUFX with a simplified stale allocation (without SEK/NOK)
    const staleAllocation = [
      { assetId: encodeAssetId("EURUSD"), weightBps: 6000, isBond: false, accrualBps: 0 },
      { assetId: encodeAssetId("GBPUSD"), weightBps: 4000, isBond: false, accrualBps: 0 },
    ];
    await manager.registerBasket(0, 0, await token.getAddress(), staleAllocation, {
      stalenessThreshold: 3600,
      rebalanceInterval: 86_400,
    });

    process.env.BASKET_MANAGER = await manager.getAddress();

    await runUpdateEufx();

    const onChainAssets = await manager.basketAllocations(0);
    const canonical = buildCanonicalAssets();

    expect(onChainAssets.length).to.equal(canonical.length);
    const encodedOnChain = onChainAssets.map((asset) => asset.assetId);
    const encodedCanonical = canonical.map((asset) => asset.assetId);
    expect(encodedOnChain).to.deep.equal(encodedCanonical);

    for (let index = 0; index < canonical.length; index += 1) {
      const expected = canonical[index];
      const actual = onChainAssets[index];
      expect(actual.weightBps).to.equal(expected.weightBps);
      expect(actual.isBond).to.equal(expected.isBond);
      expect(actual.accrualBps).to.equal(expected.accrualBps);
    }
  });
});
