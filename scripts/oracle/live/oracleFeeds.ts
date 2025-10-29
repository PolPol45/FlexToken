export type FeedName = "Yahoo" | "Twelve" | "Google" | "Alpha";

export const oracleFeeds: Record<string, FeedName[]> = {
  // FX
  EURUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  GBPUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  CHFUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  SEKUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  NOKUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  JPYUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  CNYUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  KRWUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  SGDUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  PLNUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  INRUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  // ETF
  BNDX: ["Yahoo", "Twelve", "Google", "Alpha"],
  IEGA: ["Yahoo", "Twelve", "Google", "Alpha"],
  AGGH: ["Yahoo", "Twelve", "Google", "Alpha"],
  "2821.HK": ["Yahoo", "Twelve", "Google", "Alpha"],
  // Commodity
  XAUUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  // Crypto
  BTCUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
  ETHUSD: ["Yahoo", "Twelve", "Google", "Alpha"],
};
