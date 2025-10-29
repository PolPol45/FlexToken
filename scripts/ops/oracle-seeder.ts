import { readFileSync } from "fs";
import { resolve } from "path";
import { ethers } from "./hardhat-runtime";
import { encodeAssetId } from "./basket-helpers";

export type PriceEntry = {
  price?: number | string;
  readonly decimals?: number;
  readonly source?: string;
  readonly yahooTicker?: string;
  readonly googleTicker?: string;
  readonly polygonTicker?: string;
  readonly twelveTicker?: string;
  readonly fmpTicker?: string;
  readonly alphaTicker?: string;
  readonly invertChainlink?: boolean;
};

export type PriceBook = Record<string, PriceEntry>;

export interface SeedOracleOptions {
  readonly oracleAddress: string;
  readonly signerAddress?: string;
  readonly symbols: readonly string[];
  readonly priceBook: PriceBook;
  readonly timestamp?: number;
  readonly dryRun?: boolean;
}

type OracleWithRoles = {
  FEED_ROLE(): Promise<string>;
  hasRole(role: string, account: string): Promise<boolean>;
  setPrice(assetId: string, price: bigint, timestamp: number, decimals: number, degraded: boolean): Promise<unknown>;
};

export function loadPriceBook(path: string): PriceBook {
  const absolute = resolve(path);
  const raw = readFileSync(absolute, "utf8");
  const parsed = JSON.parse(raw) as Record<string, PriceEntry>;
  const normalized: PriceBook = {};
  for (const [symbol, entry] of Object.entries(parsed)) {
    const upper = symbol.toUpperCase();
    const priceValue = entry?.price;
    const hasPrice = typeof priceValue === "number" || typeof priceValue === "string";
    normalized[upper] = {
      price: hasPrice ? (typeof priceValue === "number" ? priceValue.toString() : priceValue.trim()) : undefined,
      decimals: typeof entry?.decimals === "number" ? entry.decimals : 18,
      source: entry?.source,
      yahooTicker: typeof entry?.yahooTicker === "string" ? entry.yahooTicker : undefined,
      googleTicker: typeof entry?.googleTicker === "string" ? entry.googleTicker : undefined,
      polygonTicker: typeof entry?.polygonTicker === "string" ? entry.polygonTicker : undefined,
      twelveTicker: typeof entry?.twelveTicker === "string" ? entry.twelveTicker : undefined,
      fmpTicker: typeof entry?.fmpTicker === "string" ? entry.fmpTicker : undefined,
      alphaTicker: typeof entry?.alphaTicker === "string" ? entry.alphaTicker : undefined,
      invertChainlink: entry?.invertChainlink === true,
    };
  }
  return normalized;
}

export async function seedOraclePrices({
  oracleAddress,
  signerAddress,
  symbols,
  priceBook,
  timestamp,
  dryRun,
}: SeedOracleOptions): Promise<string[]> {
  const signer = (await ethers.getSigners())[0];
  const oracle = new ethers.Contract(
    oracleAddress,
    [
      "function FEED_ROLE() view returns (bytes32)",
      "function hasRole(bytes32 role, address account) view returns (bool)",
      "function setPrice(bytes32 assetId, uint256 price, uint256 updatedAt, uint8 decimals, bool degraded)",
    ],
    signer
  ) as unknown as OracleWithRoles;

  const feedRole = await oracle.FEED_ROLE();
  const caller = signerAddress ?? signer.address;
  const hasRole = await oracle.hasRole(feedRole, caller);
  if (!hasRole && !dryRun) {
    throw new Error(`Account ${caller} is missing FEED_ROLE on oracle ${oracleAddress}`);
  }

  const now = timestamp ?? Math.floor(Date.now() / 1000);
  const seeded: string[] = [];

  const normalizePriceString = (value: string, decimals: number): string => {
    const [intPart, fractional = ""] = value.split(".");
    if (fractional.length <= decimals) {
      return value;
    }
    const trimmed = fractional.slice(0, decimals);
    return trimmed.length > 0 ? `${intPart}.${trimmed}` : intPart;
  };

  for (const symbol of symbols) {
    const upper = symbol.toUpperCase();
    const entry = priceBook[upper];
    if (!entry || entry.price === undefined) {
      throw new Error(`Missing resolved price for ${upper} in provided price book`);
    }
    const decimals = entry.decimals ?? 18;
    const priceStringRaw = typeof entry.price === "number" ? entry.price.toString() : entry.price;
    const priceString = normalizePriceString(priceStringRaw, decimals);
    const scaled = (() => {
      try {
        return ethers.parseUnits(priceString, decimals);
      } catch (error) {
        throw new Error(
          `Failed to scale price ${priceString} for ${upper} with decimals=${decimals}. ` +
            "Consider rounding or adjusting the decimals in config/oracle/aggregators.sepolia.json."
        );
      }
    })();
    if (dryRun) {
      console.log(`[dry-run] setPrice ${upper}=${entry.price} decimals=${decimals} source=${entry.source ?? "n/a"}`);
      seeded.push(upper);
      continue;
    }
    const tx = (await oracle.setPrice(encodeAssetId(upper), scaled, now, decimals, false)) as { hash: string };
    console.log(`Seeded ${upper} price=${entry.price} (tx=${tx.hash})`);
    seeded.push(upper);
  }

  return seeded;
}
