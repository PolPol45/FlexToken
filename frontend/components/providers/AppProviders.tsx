"use client";

import { PropsWithChildren, useEffect, useState } from "react";
import { WagmiProvider } from "wagmi";
import { RainbowKitProvider, darkTheme, lightTheme } from "@rainbow-me/rainbowkit";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { wagmiConfig, queryClient } from "@/lib/wagmi";
import { SUPPORTED_CHAINS } from "@/lib/chains";

export function AppProviders({ children }: PropsWithChildren) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <WagmiProvider config={wagmiConfig} reconnectOnMount>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          chains={SUPPORTED_CHAINS}
          modalSize="compact"
          theme={{
            lightMode: lightTheme({ accentColor: "#22d3ee", accentColorForeground: "#0f172a" }),
            darkMode: darkTheme({ accentColor: "#22d3ee" })
          }}
        >
          {mounted ? children : null}
          <Toaster position="top-right" toastOptions={{ duration: 5000 }} />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
