"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useChains, useChainId, useSwitchChain } from "wagmi";
import { sepoliaChain } from "@/lib/chains";

export function ConnectCard() {
  const currentChainId = useChainId();
  const { switchChain, isPending } = useSwitchChain();
  const chains = useChains();
  const isOnSepolia = currentChainId === sepoliaChain.id;

  const sepoliaInConfig = chains.some((chain) => chain.id === sepoliaChain.id);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-white">FlexToken</h1>
          <p className="text-sm text-slate-300">Connect your wallet to get started.</p>
          <p className="mt-2 text-xs text-slate-400">Current chain: {currentChainId ?? "—"}</p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <ConnectButton showBalance={false} />
          {!isOnSepolia && sepoliaInConfig ? (
            <button
              type="button"
              className="rounded-md bg-sky-500 px-3 py-1.5 text-sm font-medium text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => switchChain({ chainId: sepoliaChain.id })}
              disabled={isPending}
              aria-label="Switch to Sepolia"
            >
              {isPending ? "Switching…" : "Switch to Sepolia"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
