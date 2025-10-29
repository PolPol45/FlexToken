"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useAccount } from "wagmi";
import { env } from "@/lib/env";
import { useAdminStore } from "@/lib/store/adminStore";

export default function AdminPage() {
  const { address } = useAccount();
  const fallbackRate = useAdminStore((state) => state.fallbackRate);
  const setFallbackRate = useAdminStore((state) => state.setFallbackRate);
  const registerAirdrop = useAdminStore((state) => state.registerAirdrop);
  const lastAirdropAt = useAdminStore((state) => state.lastAirdropAt);
  const currentFallback = fallbackRate ?? env.fallbackRate;
  const [draftRate, setDraftRate] = useState(currentFallback?.toString() ?? "");

  useEffect(() => {
    setDraftRate(currentFallback?.toString() ?? "");
  }, [currentFallback]);

  const isAdmin = env.NEXT_PUBLIC_ADMIN && address?.toLowerCase() === env.NEXT_PUBLIC_ADMIN.toLowerCase();

  if (!isAdmin) {
    return (
      <main className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
        <p>Admin access only.</p>
      </main>
    );
  }

  const handleFallbackSave = () => {
    const value = Number(draftRate);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter a valid numeric value");
      return;
    }
    setFallbackRate(value);
    toast.success("Fallback rate updated locally");
  };

  const handleAirdrop = () => {
    registerAirdrop();
    toast.success("Test airdrop recorded (UI only)");
  };

  return (
    <main className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <h1 className="text-lg font-semibold text-white">Admin tools</h1>
      <div className="space-y-3">
        <button
          type="button"
          onClick={handleAirdrop}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
        >
          Trigger test airdrop
        </button>
        {lastAirdropAt ? (
          <p className="text-xs text-slate-400">
            Last recorded action: {new Date(lastAirdropAt).toLocaleString()}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <label className="block text-sm text-slate-300">Fallback rate (UI only)</label>
        <div className="flex gap-2">
          <input
            type="number"
            step="0.0001"
            value={draftRate}
            onChange={(event) => setDraftRate(event.target.value)}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
          <button
            type="button"
            onClick={handleFallbackSave}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Save
          </button>
        </div>
        {currentFallback ? (
          <p className="text-xs text-slate-400">Current fallback: {currentFallback}</p>
        ) : null}
      </div>
      <p className="text-xs text-slate-500">
        Admin actions are simulated client-side and never touch on-chain contracts.
      </p>
    </main>
  );
}
