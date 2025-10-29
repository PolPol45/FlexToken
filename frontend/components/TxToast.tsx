"use client";

import { explorerTxUrl } from "@/lib/chains";

interface TxToastProps {
  hash: string;
  status: "pending" | "confirmed" | "failed";
  message: string;
}

export function TxToast({ hash, status, message }: TxToastProps) {
  const statusStyles: Record<TxToastProps["status"], string> = {
    pending: "bg-sky-500/20 text-sky-200 border border-sky-500/40",
    confirmed: "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40",
    failed: "bg-rose-600/20 text-rose-100 border border-rose-500/50"
  };

  return (
    <div className={`w-72 rounded-lg px-4 py-3 text-sm shadow-lg backdrop-blur ${statusStyles[status]}`}>
      <p className="font-semibold">{message}</p>
      <p className="mt-1 truncate text-xs opacity-80" aria-label="Transaction hash">
        {hash}
      </p>
      <a
        href={explorerTxUrl(hash)}
        target="_blank"
        rel="noreferrer"
        className="mt-2 inline-flex text-xs font-medium underline"
      >
        View on Etherscan ↗
      </a>
    </div>
  );
}
