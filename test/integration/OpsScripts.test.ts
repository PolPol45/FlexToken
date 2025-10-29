import { expect } from "chai";
import { ethers } from "hardhat";
import type { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { MockMedianOracle__factory } from "../../typechain-types/factories/contracts/mocks/MockMedianOracle__factory";
import { MockERC20__factory } from "../../typechain-types/factories/contracts/mocks/MockERC20__factory";
import { BasketManager__factory } from "../../typechain-types/factories/contracts/baskets/BasketManager__factory";
import { BasketToken__factory } from "../../typechain-types/factories/contracts/baskets/BasketToken__factory";
import type { MockMedianOracle } from "../../typechain-types/contracts/mocks/MockMedianOracle";
import type { MockERC20 } from "../../typechain-types/contracts/mocks/MockERC20";
import type { BasketManager } from "../../typechain-types/contracts/baskets/BasketManager";
import type { BasketToken } from "../../typechain-types/contracts/baskets/BasketToken";
import { main as runSetOraclePrices } from "../../scripts/ops/set-oracle-prices";
import { main as runRegisterBaskets, DEFAULT_CONFIG } from "../../scripts/ops/register-baskets";
import { BASKETS, encodeAssetId, toWeightedAssets } from "../../scripts/ops/basket-helpers";
import { loadPriceBook } from "../../scripts/ops/oracle-seeder";
import { DEFAULT_ALLOCATIONS } from "../../scripts/ops/allocations";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const setEnv = (buffer: string[], key: string, value: string): void => {
  buffer.push(key);
  process.env[key] = value;
};

describe("Ops scripts end-to-end", function () {
  this.timeout(120000);

  let admin: HardhatEthersSigner;
  let envKeys: string[];
  let tempDir: string | undefined;
  let priceBookPath: string | undefined;

  beforeEach(async function () {
    envKeys = [];
    await ethers.provider.send("hardhat_reset", []);
    [admin] = await ethers.getSigners();

    tempDir = mkdtempSync(join(tmpdir(), "pricebook-"));
    priceBookPath = join(tempDir, "prices.json");
    const mockPrices = {
      EURUSD: { price: 1.1, decimals: 18 },
      GBPUSD: { price: 1.25, decimals: 18 },
      CHFUSD: { price: 1.05, decimals: 18 },
      SEKUSD: { price: 0.1, decimals: 18 },
      NOKUSD: { price: 0.09, decimals: 18 },
      JPYUSD: { price: 0.0065, decimals: 18 },
      CNYUSD: { price: 0.14, decimals: 18 },
      KRWUSD: { price: 0.0007, decimals: 18 },
      SGDUSD: { price: 0.75, decimals: 18 },
      BNDX: { price: 80, decimals: 18 },
      IEGA: { price: 96, decimals: 18 },
      AGGH: { price: 72, decimals: 18 },
      "2821.HK": { price: 50, decimals: 18 },
      XAUUSD: { price: 2000, decimals: 18 },
      BTCUSD: { price: 65000, decimals: 18 },
      ETHUSD: { price: 3500, decimals: 18 },
    } as const;
    writeFileSync(priceBookPath, `${JSON.stringify(mockPrices, null, 2)}\n`);
  });

  afterEach(function () {
    for (const key of envKeys) {
      delete process.env[key];
    }
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = undefined;
      priceBookPath = undefined;
    }
  });

  it("seeds oracle prices via the ops script", async function () {
    const oracleFactory = new MockMedianOracle__factory(admin);
    const oracle = await oracleFactory.deploy(admin.address);
    await oracle.waitForDeployment();
    const oracleAddress = await oracle.getAddress();

    setEnv(envKeys, "ORACLE", oracleAddress);
    if (!priceBookPath) {
      throw new Error("priceBookPath not initialised");
    }
    setEnv(envKeys, "LIVE_PRICE_MODE", "false");
    setEnv(envKeys, "ORACLE_PRICE_CONFIG", priceBookPath);

    await runSetOraclePrices();

    const priceBook = loadPriceBook(priceBookPath);
    expect(Object.keys(priceBook)).to.include.members(["EURUSD", "GBPUSD", "CHFUSD", "SEKUSD", "NOKUSD"]);

    for (const [symbol, config] of Object.entries(priceBook)) {
      expect(config.price, `missing seeded price for ${symbol}`).to.not.equal(undefined);
      const assetId = encodeAssetId(symbol);
      const priceData = await oracle.getPriceData(assetId);
      const expectedDecimals = BigInt(config.decimals ?? 18);
      const expectedPrice = ethers.parseUnits(config.price!.toString(), Number(expectedDecimals));

      expect(priceData.price).to.equal(expectedPrice);
      expect(priceData.decimals).to.equal(Number(expectedDecimals));
      expect(priceData.degraded).to.equal(false);
      expect(priceData.updatedAt).to.be.a("bigint");
      expect(priceData.updatedAt).to.be.greaterThan(0n);
    }
  });

  it("registers all baskets via the ops script", async function () {
    const baseAssetFactory = new MockERC20__factory(admin);
    const baseAsset: MockERC20 = await baseAssetFactory.deploy("Mock USD", "mUSD");
    await baseAsset.waitForDeployment();

    const oracleFactory = new MockMedianOracle__factory(admin);
    const oracle: MockMedianOracle = await oracleFactory.deploy(admin.address);
    await oracle.waitForDeployment();

    const managerFactory = new BasketManager__factory(admin);
    const manager: BasketManager = await managerFactory.deploy(
      admin.address,
      0,
      await baseAsset.getAddress(),
      await oracle.getAddress()
    );
    await manager.waitForDeployment();

    const managerAddress = await manager.getAddress();
    setEnv(envKeys, "BASKET_MANAGER", managerAddress);
    const oracleAddress = await oracle.getAddress();
    setEnv(envKeys, "ORACLE", oracleAddress);
    if (!priceBookPath) {
      throw new Error("priceBookPath not initialised");
    }
    setEnv(envKeys, "LIVE_PRICE_MODE", "false");
    setEnv(envKeys, "ORACLE_PRICE_CONFIG", priceBookPath);

    const tokenFactory = new BasketToken__factory(admin);
    const tokenAddresses: Record<string, string> = {};

    for (const basket of BASKETS) {
      const token: BasketToken = await tokenFactory.deploy(`${basket.label} Token`, basket.key, managerAddress);
      await token.waitForDeployment();
      const tokenAddress = await token.getAddress();
      tokenAddresses[basket.key] = tokenAddress;
      setEnv(envKeys, basket.tokenEnv, tokenAddress);
    }

    await runSetOraclePrices();
    await runRegisterBaskets();

    for (const basket of BASKETS) {
      const basketId = await manager.basketId(basket.region, basket.strategy);
      const state = await manager.basketState(basketId);
      expect(state.token).to.equal(tokenAddresses[basket.key]);

      const onChainConfig = await manager.basketConfig(basketId);
      expect(onChainConfig.stalenessThreshold).to.equal(DEFAULT_CONFIG.stalenessThreshold);
      expect(onChainConfig.rebalanceInterval).to.equal(DEFAULT_CONFIG.rebalanceInterval);

      const expectedAssets = toWeightedAssets(DEFAULT_ALLOCATIONS[basket.key]);
      const onChainAssets = await manager.basketAllocations(basketId);
      expect(onChainAssets.length).to.equal(expectedAssets.length);

      for (let i = 0; i < expectedAssets.length; i += 1) {
        const expected = expectedAssets[i];
        const actual = onChainAssets[i];
        expect(actual.assetId).to.equal(expected.assetId);
        expect(actual.weightBps).to.equal(expected.weightBps);
        expect(actual.isBond).to.equal(expected.isBond);
        expect(actual.accrualBps).to.equal(expected.accrualBps);
      }
    }

    // Re-run to exercise the update path
    await runRegisterBaskets();
  });
});
