export type ProviderTickerMap = Record<string, string[]>;
export type GoogleRangeMap = Record<string, string[]>;

export const yahooTickers: ProviderTickerMap = {
  EURUSD: ["EURUSD=X"],
  GBPUSD: ["GBPUSD=X"],
  CHFUSD: ["CHFUSD=X"],
  SEKUSD: ["SEKUSD=X"],
  NOKUSD: ["NOKUSD=X"],
  JPYUSD: ["JPYUSD=X"],
  CNYUSD: ["CNYUSD=X"],
  KRWUSD: ["KRWUSD=X"],
  SGDUSD: ["SGDUSD=X"],
  PLNUSD: ["PLNUSD=X", "PLN=X"], // alternative
  INRUSD: ["INRUSD=X", "INR=X"],
  BNDX: ["BNDX"],
  IEGA: ["IEGA.AS", "IEGA.MI"],
  AGGH: ["AGGH.L", "AGGH.AS"],
  "2821.HK": ["2821.HK"],
  XAUUSD: ["XAUUSD=X"],
  BTCUSD: ["BTC-USD"],
  ETHUSD: ["ETH-USD"],
};

export const twelveTickers: ProviderTickerMap = {
  EURUSD: ["EUR/USD"],
  GBPUSD: ["GBP/USD"],
  CHFUSD: ["CHF/USD"],
  SEKUSD: ["SEK/USD"],
  NOKUSD: ["NOK/USD"],
  JPYUSD: ["JPY/USD"],
  CNYUSD: ["CNY/USD"],
  KRWUSD: ["KRW/USD"],
  SGDUSD: ["SGD/USD"],
  PLNUSD: ["PLN/USD"],
  INRUSD: ["INR/USD"],
  BNDX: ["BNDX"],
  IEGA: ["IEGA:XAMS", "IEGA:BIT"],
  AGGH: ["AGGH:XAMS", "AGGH:LSE"],
  "2821.HK": ["2821:HK"],
  XAUUSD: ["XAU/USD"],
  BTCUSD: ["BTC/USD"],
  ETHUSD: ["ETH/USD"],
};

export const alphaMappings: Record<
  string,
  | { kind: "fx"; from: string; to: string }
  | { kind: "crypto"; symbol: string; market: string }
  | { kind: "commodity"; from: string; to: string }
  | { kind: "equity"; symbol: string }
> = {
  EURUSD: { kind: "fx", from: "EUR", to: "USD" },
  GBPUSD: { kind: "fx", from: "GBP", to: "USD" },
  CHFUSD: { kind: "fx", from: "CHF", to: "USD" },
  SEKUSD: { kind: "fx", from: "SEK", to: "USD" },
  NOKUSD: { kind: "fx", from: "NOK", to: "USD" },
  JPYUSD: { kind: "fx", from: "JPY", to: "USD" },
  CNYUSD: { kind: "fx", from: "CNY", to: "USD" },
  KRWUSD: { kind: "fx", from: "KRW", to: "USD" },
  SGDUSD: { kind: "fx", from: "SGD", to: "USD" },
  PLNUSD: { kind: "fx", from: "PLN", to: "USD" },
  INRUSD: { kind: "fx", from: "INR", to: "USD" },
  XAUUSD: { kind: "commodity", from: "XAU", to: "USD" },
  BTCUSD: { kind: "crypto", symbol: "BTC", market: "USD" },
  ETHUSD: { kind: "crypto", symbol: "ETH", market: "USD" },
  BNDX: { kind: "equity", symbol: "BNDX" },
  IEGA: { kind: "equity", symbol: "IEGA.AS" },
  AGGH: { kind: "equity", symbol: "AGGH.L" },
  "2821.HK": { kind: "equity", symbol: "2821.HK" },
};

/**
 * Map each symbol to one or more sheet ranges containing GOOGLEFINANCE formulas.
 * The sheet must contain cells with the corresponding formulas.
 */
export const googleRanges: GoogleRangeMap = {
  EURUSD: ["Prices!B2"],
  GBPUSD: ["Prices!B3"],
  CHFUSD: ["Prices!B4"],
  SEKUSD: ["Prices!B5"],
  NOKUSD: ["Prices!B6"],
  JPYUSD: ["Prices!B7"],
  CNYUSD: ["Prices!B8"],
  KRWUSD: ["Prices!B9"],
  SGDUSD: ["Prices!B10"],
  PLNUSD: ["Prices!B11"],
  INRUSD: ["Prices!B12"],
  BNDX: ["Prices!B13"],
  IEGA: ["Prices!B14"],
  AGGH: ["Prices!B15"],
  "2821.HK": ["Prices!B16"],
  XAUUSD: ["Prices!B17"],
  BTCUSD: ["Prices!B18"],
  ETHUSD: ["Prices!B19"],
};

export function resolveTicker(map: ProviderTickerMap, symbol: string): string[] {
  const entries = map[symbol.toUpperCase()];
  if (!entries || entries.length === 0) {
    throw new Error(`No ticker mapping for ${symbol}`);
  }
  return entries;
}

export function resolveRanges(symbol: string): string[] {
  const ranges = googleRanges[symbol.toUpperCase()];
  if (!ranges || ranges.length === 0) {
    throw new Error(`No Google Sheet range defined for ${symbol}`);
  }
  return ranges;
}
