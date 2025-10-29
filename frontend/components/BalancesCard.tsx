"use client";

import { AllowanceBadge } from "@/components/AllowanceBadge";
import { formatTokenAmount } from "@/lib/format";
import type { TokenBalance } from "@/lib/hooks/useBalances";

interface BalancesCardProps {
  address?: string;
  musd?: TokenBalance;
  basket?: TokenBalance;
  isLoading: boolean;
  allowance: bigint;
  allowanceLoading: boolean;
  spenderLabel: string;
  requiredAmount?: bigint;
}

export function BalancesCard({
  address,
  musd,
  basket,
  isLoading,
  allowance,
  allowanceLoading,
  spenderLabel,
  requiredAmount
}: BalancesCardProps) {
  const musdDecimals = musd?.decimals ?? 18;
  const musdSymbol = musd?.symbol ?? "mUSD";
  const basketSymbol = basket?.symbol ?? "BASK";
  const basketDecimals = basket?.decimals ?? 18;
  const musdBalance = musd?.balance ?? 0n;
  const basketBalance = basket?.balance ?? 0n;

  const isAllowanceSufficient = requiredAmount !== undefined ? allowance >= requiredAmount : allowance > 0n;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow">
      <h2 className="text-lg font-semibold text-white">Your balance</h2>
      <p className="text-xs text-slate-400">Wallet: {address ?? "—"}</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
          <p className="text-sm text-slate-400">{musdSymbol}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-50">
            {!isLoading ? formatTokenAmount(musdBalance, musdDecimals, 4) : "—"}
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
          <p className="text-sm text-slate-400">{basketSymbol}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-50">
            {!isLoading ? formatTokenAmount(basketBalance, basketDecimals, 4) : "—"}
          </p>
        </div>
      </div>
      <div className="mt-4">
        {allowanceLoading ? (
          <div className="h-8 w-64 animate-pulse rounded-full bg-slate-800" />
        ) : (
          <AllowanceBadge
            allowance={allowance}
            decimals={musdDecimals}
            symbol={musdSymbol}
            spenderLabel={spenderLabel}
            isSufficient={isAllowanceSufficient}
          />
        )}
      </div>
    </div>
  );
}
