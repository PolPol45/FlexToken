import { google, sheets_v4 } from "googleapis";
import { RateLimiter, withBackoff, DEFAULT_BACKOFF } from "./rateLimiter";
import { resolveRanges } from "./symbolMap";

const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
const sheetId = process.env.SHEET_ID;

if (!credentialsPath) {
  console.warn("⚠️  GOOGLE_APPLICATION_CREDENTIALS not set; Google Sheets fetcher will fail.");
}
if (!sheetId) {
  console.warn("⚠️  SHEET_ID not set; Google Sheets fetcher will fail.");
}

const limiter = new RateLimiter(1200);
let sheetsClient: sheets_v4.Sheets | null = null;

async function getSheetsClient(): Promise<sheets_v4.Sheets> {
  if (!credentialsPath) {
    throw new Error("GOOGLE_APPLICATION_CREDENTIALS missing");
  }
  if (!sheetId) {
    throw new Error("SHEET_ID missing");
  }
  if (sheetsClient) return sheetsClient;
  const auth = new google.auth.GoogleAuth({
    keyFile: credentialsPath,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  sheetsClient = google.sheets({ version: "v4", auth });
  return sheetsClient;
}

const parsePrice = (value: unknown): number => {
  const price = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error("invalid price");
  }
  return price;
};

const shouldRetry = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: number }).code ?? 0;
  return code === 429 || code === 503;
};

export async function fetchGoogle(symbol: string): Promise<number> {
  const client = await getSheetsClient();
  const ranges = resolveRanges(symbol.toUpperCase());
  let lastError: Error | undefined;

  for (const range of ranges) {
    try {
      const price = await withBackoff(
        () =>
          limiter.schedule(async () => {
            const resp = await client.spreadsheets.values.get({
              spreadsheetId: sheetId!,
              range,
            });
            const raw = resp.data.values?.[0]?.[0];
            if (raw === undefined || raw === null || raw === "") {
              throw new Error("empty cell");
            }
            return parsePrice(raw);
          }),
        DEFAULT_BACKOFF,
        shouldRetry,
      );
      return price;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw new Error(`Google Sheets failed for ${symbol}: ${lastError?.message ?? "no range"}`);
}

export default fetchGoogle;
