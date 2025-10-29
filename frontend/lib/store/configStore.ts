"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Address } from "viem";
import { env, initialAddresses } from "@/lib/env";

interface ConfigState {
  tokens: typeof env.tokens;
  selectedTokenId?: string;
  musdAddress?: Address;
  basketAddress?: Address;
  minterAddress?: Address;
  fallbackRate?: number;
  setFallbackRate: (rate?: number) => void;
  selectToken: (tokenId: string) => void;
  resetToEnv: () => void;
}

export const useConfigStore = create<ConfigState>()(
  persist(
    (set) => ({
      tokens: env.tokens,
      selectedTokenId: env.tokens[0]?.id,
      musdAddress: initialAddresses.musdAddress,
      basketAddress: initialAddresses.basketAddress,
      minterAddress: initialAddresses.minterAddress,
      fallbackRate: env.fallbackRate,
      setFallbackRate: (rate) => set({ fallbackRate: rate }),
      selectToken: (tokenId) =>
        set((state) => {
          const tokens = state.tokens.length > 0 ? state.tokens : env.tokens;
          const token = tokens.find((item) => item.id === tokenId);
          if (!token) {
            return {};
          }
          return {
            selectedTokenId: tokenId,
            basketAddress: token.basketAddress,
            minterAddress: token.minterAddress,
            musdAddress: token.musdAddress ?? initialAddresses.musdAddress
          };
        }),
      resetToEnv: () =>
        set({
          tokens: env.tokens,
          selectedTokenId: env.tokens[0]?.id,
          musdAddress: initialAddresses.musdAddress,
          basketAddress: initialAddresses.basketAddress,
          minterAddress: initialAddresses.minterAddress,
          fallbackRate: env.fallbackRate
        })
    }),
    {
      name: "flextoken-config-store",
      version: 2,
      partialize: (state) => ({
        selectedTokenId: state.selectedTokenId,
        fallbackRate: state.fallbackRate
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const { tokens } = env;
        const persistedId = state.selectedTokenId ?? tokens[0]?.id;
        const selectedToken = tokens.find((item) => item.id === persistedId) ?? tokens[0];
        state.tokens = tokens;
        state.selectedTokenId = selectedToken?.id;
        state.musdAddress = selectedToken?.musdAddress ?? initialAddresses.musdAddress;
        state.basketAddress = selectedToken?.basketAddress ?? initialAddresses.basketAddress;
        state.minterAddress = selectedToken?.minterAddress ?? initialAddresses.minterAddress;
      }
    }
  )
);
