"use client";

import { useCallback } from "react";
import toast from "react-hot-toast";
import { simulateContract, waitForTransactionReceipt } from "wagmi/actions";
import { useWriteContract } from "wagmi";
import { explorerTxUrl } from "@/lib/chains";
import { BASKET_ABI } from "@/lib/contracts";
import { wagmiConfig } from "@/lib/wagmi";
import { useTxStore } from "@/lib/store/txStore";
import { TxToast } from "@/components/TxToast";
import { useConfigStore } from "@/lib/store/configStore";

export function useMint() {
  const { writeContractAsync, isPending } = useWriteContract();
  const addTx = useTxStore((state) => state.addTx);
  const updateTx = useTxStore((state) => state.updateTx);
  const basketAddress = useConfigStore((state) => state.basketAddress);

  const mint = useCallback(
    async (amount: bigint, recipient?: `0x${string}`) => {
      if (!basketAddress) {
        toast.error("Basket token address is not available for the selected basket");
        return undefined;
      }
      let txHash: `0x${string}` | undefined;
      try {
        const attempts: Array<readonly [bigint, ...(string | `0x${string}`)[]]> = recipient
          ? [[amount, recipient], [amount]]
          : [[amount]];

        let request: Parameters<typeof writeContractAsync>[0] | null = null;
        let lastError: unknown;

        for (const args of attempts) {
          try {
            const simulation = await simulateContract(wagmiConfig, {
              address: basketAddress,
              abi: BASKET_ABI,
              functionName: "mint",
              args: args as readonly unknown[]
            });
            request = simulation.request;
            break;
          } catch (error) {
            lastError = error;
          }
        }

        if (!request) {
          throw lastError ?? new Error("Unable to simulate mint call");
        }

        const hash = await writeContractAsync(request);
        txHash = hash;
        toast.loading("Mint in progress…", { id: hash });
        addTx({ hash, label: "Mint BasketToken", status: "pending", timestamp: Date.now(), explorerUrl: explorerTxUrl(hash) });

        const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
        toast.dismiss(hash);
        toast.custom(() => <TxToast hash={hash} status="confirmed" message="Mint confirmed" />, {
          id: `${hash}-status`
        });
        updateTx(hash, "confirmed");
        return receipt;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/User rejected/i.test(message)) {
          toast.error("Transaction rejected");
        } else if (txHash) {
          toast.dismiss(txHash);
          updateTx(txHash, "failed");
          toast.custom(() => <TxToast hash={txHash!} status="failed" message={message} />, {
            id: `${txHash}-status`
          });
        } else {
          toast.error(message);
        }
        return undefined;
      }
    },
    [addTx, basketAddress, updateTx, writeContractAsync]
  );

  return {
    mint,
    isPending
  };
}
