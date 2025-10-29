"use client";

import { zeroAddress } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { ERC20_ABI } from "@/lib/contracts";
import { useConfigStore } from "@/lib/store/configStore";

export function useAllowance(spender?: `0x${string}`) {
  const { address } = useAccount();
  const musdAddress = useConfigStore((state) => state.musdAddress);

  const { data, isLoading, refetch, isRefetching } = useReadContract({
    address: musdAddress ?? zeroAddress,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: [address ?? zeroAddress, spender ?? zeroAddress],
    query: {
      enabled: Boolean(address && spender && musdAddress),
      refetchInterval: 30_000
    }
  });

  return {
    allowance: musdAddress ? ((data as bigint | undefined) ?? 0n) : 0n,
    isLoading: isLoading || isRefetching,
    refetch
  };
}
