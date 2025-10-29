"use client";

import { useReadContract } from "wagmi";
import { MINTER_ABI } from "@/lib/contracts";
import { useConfigStore } from "@/lib/store/configStore";

interface QuoteResult {
  quote?: bigint;
  isLoading: boolean;
  error: unknown;
}

export function useQuote(amount?: bigint): QuoteResult {
  const minterAddress = useConfigStore((state) => state.minterAddress);

  if (!minterAddress) {
    return { quote: undefined, isLoading: false, error: undefined };
  }

  const enabled = Boolean(amount !== undefined && amount > 0n);

  const { data, isLoading, error } = useReadContract({
    address: minterAddress,
    abi: MINTER_ABI,
    functionName: "quoteMUSDForBasket",
    args: [amount ?? 0n],
    query: {
      enabled
    }
  });

  return {
    quote: (data as bigint | undefined) ?? undefined,
    isLoading,
    error
  };
}
