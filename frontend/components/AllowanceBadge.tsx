"use client";

import { formatTokenAmount } from "@/lib/format";

interface AllowanceBadgeProps {
  allowance: bigint;
  decimals: number;
  symbol: string;
  spenderLabel: string;
  isSufficient: boolean;
}

export function AllowanceBadge({ allowance, decimals, symbol, spenderLabel, isSufficient }: AllowanceBadgeProps) {
  return (
    <div
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition ${
        isSufficient
          ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
          : "border-amber-500/60 bg-amber-500/10 text-amber-200"
      }`}
    >
      <span className="mr-1.5 h-2 w-2 rounded-full bg-current" aria-hidden />
      Allowance → {spenderLabel}: {formatTokenAmount(allowance, decimals, 4)} {symbol}
    </div>
  );
}
