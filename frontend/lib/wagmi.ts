import { http } from "wagmi";
import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { QueryClient } from "@tanstack/react-query";
import { SUPPORTED_CHAINS } from "./chains";
import { env } from "./env";

const transports = SUPPORTED_CHAINS.reduce<Record<number, ReturnType<typeof http>>>((acc, chain) => {
  acc[chain.id] = http(env.NEXT_PUBLIC_RPC_URL);
  return acc;
}, {});

export const wagmiConfig = getDefaultConfig({
  appName: "FlexToken",
  projectId: env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID,
  chains: SUPPORTED_CHAINS,
  transports,
  ssr: true
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});
