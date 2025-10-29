"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateCompositePrice = validateCompositePrice;
const GoogleFinanceChecker_1 = require("./GoogleFinanceChecker");
const EcbForexFeed_1 = require("./EcbForexFeed");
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
async function validateCompositePrice(symbolInput, providerPrice) {
    const upperSymbol = symbolInput.toUpperCase();
    const messages = [];
    let status = "ok";
    const google = await (0, GoogleFinanceChecker_1.checkWithGoogle)(upperSymbol, providerPrice);
    const unsupportedGoogle = google.error === "unsupported symbol";
    if (!google.ok) {
        if (unsupportedGoogle) {
            messages.push(`Google Finance does not support ${upperSymbol}, skipping source`);
        }
        else {
            const warning = google.alert ?? google.error ?? `Google Finance check did not confirm ${upperSymbol}`;
            messages.push(warning);
            status = google.alert ? "warning" : status;
        }
    }
    else {
        const diffMsg = `Google diff ${google.diffPct?.toFixed(2)}%`;
        messages.push(diffMsg);
    }
    const ecbQuote = (0, EcbForexFeed_1.getEcbQuote)(upperSymbol);
    let ecbSummary;
    if (ecbQuote) {
        const diffPct = Math.abs(providerPrice - ecbQuote.price) / ecbQuote.price * 100;
        ecbSummary = {
            price: ecbQuote.price,
            diffPct,
            timestamp: ecbQuote.timestamp,
            threshold: FX_DIFF_THRESHOLD,
        };
        if (diffPct > FX_DIFF_THRESHOLD) {
            messages.push(`ECB reference deviates ${diffPct.toFixed(2)}% (provider ${providerPrice} vs ECB ${ecbQuote.price})`);
            status = "error";
        }
        else {
            messages.push(`ECB reference ok (diff ${diffPct.toFixed(2)}%, threshold ${FX_DIFF_THRESHOLD}%)`);
        }
    }
    else {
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
