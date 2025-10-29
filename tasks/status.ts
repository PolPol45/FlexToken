import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { task } from "hardhat/config";

const BASKETS = [
  { key: "EUFX", region: 0, strategy: 0 },
  { key: "ASFX", region: 1, strategy: 0 },
  { key: "EUBOND", region: 0, strategy: 1 },
  { key: "ASBOND", region: 1, strategy: 1 },
  { key: "EUAS", region: 2, strategy: 2 },
] as const;

function readManagerFromDeployments(network: string): string | undefined {
  const file = join(process.cwd(), "deployments", `${network}.json`);
  if (!existsSync(file)) return undefined;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    const candidate: string | undefined = parsed?.addresses?.BasketManager;
    if (candidate && /^0x[a-fA-F0-9]{40}$/.test(candidate) && candidate !== "0x0000000000000000000000000000000000000000") {
      return candidate;
    }
  } catch (error) {
    console.warn(`Impossibile leggere ${file}: ${(error as Error).message}`);
  }
  return undefined;
}

function resolveManagerAddress(hre: any, override?: string): string {
  const network = hre.network.name;
  const upper = network.toUpperCase();
  const candidates = [
    override,
    process.env.BASKET_MANAGER,
    process.env[`BASKET_MANAGER_${upper}`],
    readManagerFromDeployments(network),
  ].filter((value): value is string => !!value);

  if (candidates.length === 0) {
    throw new Error(
      `Imposta BASKET_MANAGER, BASKET_MANAGER_${upper} oppure popola deployments/${network}.json (campo addresses.BasketManager).`
    );
  }

  const managerAddress = candidates[0]!;
  if (!/^0x[a-fA-F0-9]{40}$/.test(managerAddress)) {
    throw new Error(`Indirizzo BasketManager non valido: ${managerAddress}`);
  }
  return managerAddress;
}

task("status:manager", "Mostra lo stato dei basket (token, NAV, proof)")
  .addOptionalParam("manager", "Indirizzo del BasketManager (override BASKET_MANAGER)")
  .setAction(async ({ manager: managerOverride }, hre) => {
    const managerAddress = resolveManagerAddress(hre, managerOverride);
    const manager = await hre.ethers.getContractAt("BasketManager", managerAddress);
    console.log(`Manager: ${managerAddress}`);

    for (const basket of BASKETS) {
      let id: bigint;
      try {
        id = await manager.basketId(basket.region, basket.strategy);
      } catch (error) {
        console.warn(`⚠️  Impossibile ottenere basketId per ${basket.key}: ${(error as Error).message}`);
        continue;
      }
      let state;
      try {
        state = await manager.basketState(id);
      } catch (error) {
        console.warn(`⚠️  Impossibile leggere basketState per ${basket.key} (${id}): ${(error as Error).message}`);
        continue;
      }
      const config = await manager.basketConfig(id);
      const [nav, timestamp] = await manager.getNAV(id);
      console.log(`\n[${basket.key}] basketId=${id}`);
      console.log(` token: ${state.token}`);
      console.log(` nav:   ${nav.toString()} (timestamp=${timestamp})`);
      console.log(` proof: ${state.latestProofHash} consumed? ${await manager.consumedProofs(state.latestProofHash)}`);
      console.log(
        ` config: staleness=${config.stalenessThreshold.toString()} rebalance=${config.rebalanceInterval.toString()}`
      );
    }
  });
