"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TxStatus = "pending" | "confirmed" | "failed";

export interface TxEntry {
  hash: string;
  label: string;
  status: TxStatus;
  timestamp: number;
  explorerUrl?: string;
}

interface TxState {
  transactions: TxEntry[];
  addTx: (entry: TxEntry) => void;
  updateTx: (hash: string, status: TxStatus) => void;
  clear: () => void;
}

const MAX_TX = 8;

export const useTxStore = create<TxState>()(
  persist(
    (set) => ({
      transactions: [],
      addTx: (entry) =>
        set((state) => {
          const filtered = state.transactions.filter((item) => item.hash !== entry.hash);
          return {
            transactions: [entry, ...filtered].slice(0, MAX_TX)
          };
        }),
      updateTx: (hash, status) =>
        set((state) => ({
          transactions: state.transactions.map((item) =>
            item.hash === hash
              ? {
                  ...item,
                  status
                }
              : item
          )
        })),
      clear: () => set({ transactions: [] })
    }),
    {
      name: "flextoken-tx-store"
    }
  )
);
