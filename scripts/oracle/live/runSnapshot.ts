import { oracleFeeds } from "./oracleFeeds";
import getPrice, { FeedAttempt } from "./getPrice";

const OK = "✅";
const WARN = "⚠️";
const FAIL = "❌";

const formatAttempts = (attempts: FeedAttempt[]): string =>
  attempts
    .map((attempt) => {
      if (attempt.success) return `${OK} ${attempt.provider}`;
      return `${WARN} ${attempt.provider}${attempt.error ? ` (${attempt.error.split("\n")[0]})` : ""}`;
    })
    .join("  →  ");

async function main(): Promise<void> {
  const symbols = Object.keys(oracleFeeds);
  const rows: string[] = [];
  let hasFailure = false;

  for (const symbol of symbols) {
    try {
      const result = await getPrice(symbol);
      rows.push(
        `${symbol.padEnd(10)} ${result.price.toFixed(6).padStart(16)}  via ${result.provider.padEnd(7)}  ${formatAttempts(
          result.attempts,
        )}`,
      );
    } catch (error) {
      hasFailure = true;
      const attempts = (error as Error & { attempts?: FeedAttempt[] }).attempts ?? [];
      const status =
        attempts.length > 0
          ? formatAttempts(attempts)
          : `${FAIL} ${oracleFeeds[symbol].join(" → ")} (no attempts recorded)`;
      rows.push(`${symbol.padEnd(10)} ${"error".padStart(16)}  via ------  ${status}  ${(error as Error).message}`);
    }
  }

  console.log("\n=== Live Price Snapshot ===");
  rows.forEach((row) => console.log(row));
  console.log();

  if (hasFailure) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Snapshot failed:", error);
  process.exitCode = 1;
});
