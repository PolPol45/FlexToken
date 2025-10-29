import { checkWithGoogle, GoogleCheckResult } from "./GoogleFinanceChecker";
import { getEcbQuote } from "./EcbForexFeed";

export type CompositeStatus = "ok" | "warning" | "error";

export interface CompositePriceCheck {
  readonly symbol: string;
  readonly providerPrice: number;
  readonly status: CompositeStatus;
  readonly google?: GoogleCheckResult;
  readonly ecb?: {
    readonly price: number;
    readonly diffPct: number;
    readonly timestamp: string;
    readonly threshold: number;
  };
  readonly messages: string[];
}

const FX_DIFF_THRESHOLD = 2.5; // %
const NON_FX_WHITELIST = new Set([
  "XAUUSD",
  "BTCUSD",
  "ETHUSD",
  "BNDX",
  "IEGA",
  "AGGH",
  "2821.HK",
]);

export async function validateCompositePrice(symbolInput: string, providerPrice: number): Promise<CompositePriceCheck> {
  const upperSymbol = symbolInput.toUpperCase();
  const messages: string[] = [];
  let status: CompositeStatus = "ok";

  const google = await checkWithGoogle(upperSymbol, providerPrice);
  const unsupportedGoogle = google.error === "unsupported symbol";
  if (!google.ok) {
    if (unsupportedGoogle) {
      messages.push(`Google Finance does not support ${upperSymbol}, skipping source`);
    } else {
      const warning = google.alert ?? google.error ?? `Google Finance check did not confirm ${upperSymbol}`;
      messages.push(warning);
      status = google.alert ? "warning" : status;
    }
  } else {
    const diffMsg = `Google diff ${google.diffPct?.toFixed(2)}%`;
    messages.push(diffMsg);
  }

  const ecbQuote = getEcbQuote(upperSymbol);
  let ecbSummary: CompositePriceCheck["ecb"] | undefined;
  if (ecbQuote) {
    const diffPct = Math.abs(providerPrice - ecbQuote.price) / ecbQuote.price * 100;
    ecbSummary = {
      price: ecbQuote.price,
      diffPct,
      timestamp: ecbQuote.timestamp,
      threshold: FX_DIFF_THRESHOLD,
    };
    if (diffPct > FX_DIFF_THRESHOLD) {
      messages.push(
        `ECB reference deviates ${diffPct.toFixed(2)}% (provider ${providerPrice} vs ECB ${ecbQuote.price})`
      );
      status = "error";
    } else {
      messages.push(
        `ECB reference ok (diff ${diffPct.toFixed(2)}%, threshold ${FX_DIFF_THRESHOLD}%)`
      );
    }
  } else {
    messages.push("No ECB reference price available");
    if (NON_FX_WHITELIST.has(upperSymbol)) {
      messages.push("Using oracle price for non-FX asset without secondary reference");
    }
  }

  if (!google.ok && !ecbQuote && !unsupportedGoogle && !NON_FX_WHITELIST.has(upperSymbol)) {
    status = "error";
  }

  return {
    symbol: upperSymbol,
    providerPrice,
    status,
    google,
    ecb: ecbSummary,
    messages,
  };
}
