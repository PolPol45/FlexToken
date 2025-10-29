import type { Chain } from "viem";
import { sepolia as baseSepolia } from "viem/chains";
import { env } from "./env";

export const sepoliaChain: Chain = {
  ...baseSepolia,
  rpcUrls: {
    ...baseSepolia.rpcUrls,
    default: {
      http: [env.NEXT_PUBLIC_RPC_URL],
      webSocket: baseSepolia.rpcUrls.default.webSocket
    },
    public: {
      http: [env.NEXT_PUBLIC_RPC_URL],
      webSocket: baseSepolia.rpcUrls.public?.webSocket ?? baseSepolia.rpcUrls.default.webSocket
    }
  }
};

export const SUPPORTED_CHAINS = [sepoliaChain];

export const explorerBaseUrl = "https://sepolia.etherscan.io";

export const explorerTxUrl = (hash: string) => `${explorerBaseUrl}/tx/${hash}`;
