"use client";

import { useCallback } from "react";
import toast from "react-hot-toast";
import { waitForTransactionReceipt } from "wagmi/actions";
import { useWriteContract } from "wagmi";
import { useTxStore } from "@/lib/store/txStore";
import { explorerTxUrl } from "@/lib/chains";
import { wagmiConfig } from "@/lib/wagmi";
import { TxToast } from "@/components/TxToast";
import { useConfigStore } from "@/lib/store/configStore";
import { ERC20_ABI } from "@/lib/contracts";

export function useApprove(spender?: `0x${string}`) {
  const { writeContractAsync, isPending } = useWriteContract();
  const addTx = useTxStore((state) => state.addTx);
  const updateTx = useTxStore((state) => state.updateTx);
  const musdAddress = useConfigStore((state) => state.musdAddress);

  const approve = useCallback(
    async (amount: bigint, description = "Approve mUSD") => {
      if (!spender) {
        throw new Error("Missing spender address");
      }
      if (!musdAddress) {
        toast.error("mUSD address is not available for the selected basket");
        return undefined;
      }
      let txHash: `0x${string}` | undefined;
      try {
        const hash = await writeContractAsync({
          address: musdAddress,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [spender, amount]
        });
        txHash = hash;
        toast.loading("Approval in progress…", { id: hash });
        addTx({ hash, label: description, status: "pending", timestamp: Date.now(), explorerUrl: explorerTxUrl(hash) });

        const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
        toast.dismiss(hash);
        toast.custom(() => <TxToast hash={hash} status="confirmed" message="Approval confirmed" />, {
          id: `${hash}-status`
        });
        updateTx(hash, "confirmed");
        return receipt;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const userRejected = /User rejected/i.test(message);
        if (txHash) {
          toast.dismiss(txHash);
          updateTx(txHash, "failed");
          toast.custom(() => <TxToast hash={txHash!} status="failed" message={message} />, {
            id: `${txHash}-status`
          });
        } else if (userRejected) {
          toast.error("Signature rejected");
        } else {
          toast.error(message);
        }
        return undefined;
      }
    },
    [addTx, musdAddress, spender, updateTx, writeContractAsync]
  );

  return {
    approve,
    isPending
  };
}
