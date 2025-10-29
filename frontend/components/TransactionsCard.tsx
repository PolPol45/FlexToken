"use client";

import Link from "next/link";
import { useTxStore } from "@/lib/store/txStore";

export function TransactionsCard() {
  const transactions = useTxStore((state) => state.transactions);

  if (transactions.length === 0) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow">
      <h2 className="text-lg font-semibold text-white">Recent activity</h2>
      <ul className="mt-4 space-y-3 text-sm text-slate-300">
        {transactions.map((tx) => (
          <li key={tx.hash} className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium text-slate-100">{tx.label}</p>
              <p className="text-xs text-slate-400">{new Date(tx.timestamp).toLocaleString()}</p>
            </div>
            <div className="flex items-center gap-3 text-xs uppercase">
              <span
                className={`rounded-full px-2 py-1 font-semibold ${
                  tx.status === "confirmed"
                    ? "bg-emerald-500/20 text-emerald-200"
                    : tx.status === "failed"
                      ? "bg-rose-500/20 text-rose-200"
                      : "bg-sky-500/20 text-sky-200"
                }`}
              >
                {tx.status}
              </span>
              {tx.explorerUrl ? (
                <Link href={tx.explorerUrl} target="_blank" className="hover:underline">
                  Etherscan ↗
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
