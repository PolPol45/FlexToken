"use client";

import { useCallback } from "react";
import toast from "react-hot-toast";
import { simulateContract, waitForTransactionReceipt } from "wagmi/actions";
import { useWriteContract } from "wagmi";
import { explorerTxUrl } from "@/lib/chains";
import { wagmiConfig } from "@/lib/wagmi";
import { useTxStore } from "@/lib/store/txStore";
import { TxToast } from "@/components/TxToast";
import { useConfigStore } from "@/lib/store/configStore";
import { MINTER_ABI } from "@/lib/contracts";

export function useBuy() {
  const { writeContractAsync, isPending } = useWriteContract();
  const addTx = useTxStore((state) => state.addTx);
  const updateTx = useTxStore((state) => state.updateTx);
  const minterAddress = useConfigStore((state) => state.minterAddress);

  const buy = useCallback(
    async (amount: bigint, recipient: `0x${string}`) => {
      if (!minterAddress) {
        toast.error("This basket does not expose a minter contract");
        return undefined;
      }
      let txHash: `0x${string}` | undefined;
      try {
        const simulation = await simulateContract(wagmiConfig, {
          address: minterAddress,
          abi: MINTER_ABI,
          functionName: "buyWithMUSD",
          args: [amount, recipient]
        });

        const hash = await writeContractAsync(simulation.request);
        txHash = hash;
        toast.loading("Purchase in progress…", { id: hash });
        addTx({ hash, label: "Buy BasketToken", status: "pending", timestamp: Date.now(), explorerUrl: explorerTxUrl(hash) });

        const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
        toast.dismiss(hash);
        toast.custom(() => <TxToast hash={hash} status="confirmed" message="Purchase confirmed" />, {
          id: `${hash}-status`
        });
        updateTx(hash, "confirmed");
        return receipt;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (/User rejected/i.test(message)) {
          toast.error("Transaction rejected");
        } else {
          if (txHash) {
            toast.dismiss(txHash);
            updateTx(txHash, "failed");
            toast.custom(() => <TxToast hash={txHash!} status="failed" message={message} />, {
              id: `${txHash}-status`
            });
          } else {
            toast.error(message);
          }
        }
        return undefined;
      }
    },
    [addTx, minterAddress, updateTx, writeContractAsync]
  );

  return {
    buy,
    isPending
  };
}
