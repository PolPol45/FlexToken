"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AdminState {
  fallbackRate?: number;
  setFallbackRate: (value: number) => void;
  lastAirdropAt?: number;
  registerAirdrop: () => void;
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set) => ({
      fallbackRate: undefined,
      lastAirdropAt: undefined,
      setFallbackRate: (value) => set({ fallbackRate: value }),
      registerAirdrop: () => set({ lastAirdropAt: Date.now() })
    }),
    {
      name: "flextoken-admin-store"
    }
  )
);
