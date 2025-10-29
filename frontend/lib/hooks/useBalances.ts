"use client";

import { useMemo } from "react";
import { useAccount, useReadContracts } from "wagmi";
import { createErc20Contract } from "@/lib/contracts";
import { useConfigStore } from "@/lib/store/configStore";

export interface TokenBalance {
  symbol: string;
  decimals: number;
  balance: bigint;
}

interface UseBalancesResult {
  musd?: TokenBalance;
  basket?: TokenBalance;
  isLoading: boolean;
  refetch?: () => Promise<unknown>;
}

export function useBalances(): UseBalancesResult {
  const { address } = useAccount();
  const { musdAddress, basketAddress } = useConfigStore((state) => ({
    musdAddress: state.musdAddress,
    basketAddress: state.basketAddress
  }));

  const isConfigured = Boolean(address && musdAddress && basketAddress);

  const { data, isLoading, refetch } = useReadContracts({
    contracts: isConfigured
      ? [
          { ...createErc20Contract(musdAddress!), functionName: "symbol" as const },
          { ...createErc20Contract(musdAddress!), functionName: "decimals" as const },
          { ...createErc20Contract(musdAddress!), functionName: "balanceOf" as const, args: [address!] },
          { ...createErc20Contract(basketAddress!), functionName: "symbol" as const },
          { ...createErc20Contract(basketAddress!), functionName: "decimals" as const },
          { ...createErc20Contract(basketAddress!), functionName: "balanceOf" as const, args: [address!] }
        ]
      : [],
    query: {
      enabled: isConfigured,
      refetchInterval: 20_000
    }
  });

  return useMemo(() => {
    if (!isConfigured || !data) {
      return { isLoading, refetch: refetch as () => Promise<unknown> };
    }

    const [musdSymbol, musdDecimals, musdBalance, basketSymbol, basketDecimals, basketBalance] = data;

    const musd: TokenBalance = {
      symbol: (musdSymbol?.result as string | undefined) ?? "mUSD",
      decimals: Number(musdDecimals?.result ?? 18),
      balance: (musdBalance?.result as bigint | undefined) ?? 0n
    };

    const basket: TokenBalance = {
      symbol: (basketSymbol?.result as string | undefined) ?? "BASKET",
      decimals: Number(basketDecimals?.result ?? 18),
      balance: (basketBalance?.result as bigint | undefined) ?? 0n
    };

    return {
      musd,
      basket,
      isLoading,
      refetch: refetch as () => Promise<unknown>
    };
  }, [data, isConfigured, isLoading, refetch]);
}
