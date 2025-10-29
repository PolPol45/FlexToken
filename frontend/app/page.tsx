"use client";

import { useEffect, useMemo, useState } from "react";
import { useAccount, useChainId } from "wagmi";
import { formatUnits } from "viem";
import toast from "react-hot-toast";
import { ConnectCard } from "@/components/ConnectCard";
import { BalancesCard } from "@/components/BalancesCard";
import { AcquireCard } from "@/components/AcquireCard";
import { TransactionsCard } from "@/components/TransactionsCard";
import { ConfigCard } from "@/components/ConfigCard";
import { useBalances } from "@/lib/hooks/useBalances";
import { useAllowance } from "@/lib/hooks/useAllowance";
import { useApprove } from "@/lib/hooks/useApprove";
import { useBuy } from "@/lib/hooks/useBuy";
import { useMint } from "@/lib/hooks/useMint";
import { useQuote } from "@/lib/hooks/useQuote";
import { MAX_UINT256, formatTokenAmount, parseTokenAmount } from "@/lib/format";
import { env } from "@/lib/env";
import { sepoliaChain } from "@/lib/chains";
import { useConfigStore } from "@/lib/store/configStore";
import { useAdminStore } from "@/lib/store/adminStore";

export default function DashboardPage() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const isCorrectChain = chainId === sepoliaChain.id;
  const { musd, basket, isLoading: balancesLoading, refetch: refetchBalances } = useBalances();
  const { musdAddress, basketAddress, minterAddress } = useConfigStore((state) => ({
    musdAddress: state.musdAddress,
    basketAddress: state.basketAddress,
    minterAddress: state.minterAddress
  }));
  const { tokens, selectedTokenId } = useConfigStore((state) => ({
    tokens: state.tokens,
    selectedTokenId: state.selectedTokenId
  }));
  const fallbackFromConfig = useConfigStore((state) => state.fallbackRate);
  const adminFallback = useAdminStore((state) => state.fallbackRate);
  const spenderAddress = (minterAddress ?? basketAddress) as `0x${string}` | undefined;
  const { allowance, isLoading: allowanceLoading, refetch: refetchAllowance } = useAllowance(spenderAddress);
  const { approve, isPending: isApproving } = useApprove(spenderAddress);
  const { buy, isPending: isBuying } = useBuy();
  const { mint, isPending: isMinting } = useMint();

  const [amountInput, setAmountInput] = useState("");
  const [recipient, setRecipient] = useState<string>("");

  useEffect(() => {
    if (address && !recipient) {
      setRecipient(address);
    }
    if (!address) {
      setRecipient("");
    }
  }, [address, recipient]);

  const musdDecimals = musd?.decimals ?? 18;
  const basketDecimals = basket?.decimals ?? 18;
  const musdSymbol = musd?.symbol ?? "mUSD";
  const basketSymbol = basket?.symbol ?? "BASK";
  const basketLabel = useMemo(() => tokens.find((token) => token.id === selectedTokenId)?.label, [tokens, selectedTokenId]);
  const isConfigReady = Boolean(musdAddress && basketAddress);

  const parsedAmount = useMemo(() => {
    if (!amountInput.trim()) return undefined;
    try {
      return parseTokenAmount(amountInput, musdDecimals);
    } catch (error) {
      return undefined;
    }
  }, [amountInput, musdDecimals]);

  const allowanceFormatted = isConfigReady
    ? `${formatTokenAmount(allowance, musdDecimals, 4)} ${musdSymbol}`
    : "—";

  const isMinterFlow = Boolean(minterAddress);
  const { quote, isLoading: quoteLoading } = useQuote(isMinterFlow ? parsedAmount : undefined);
  const fallbackRate = adminFallback ?? fallbackFromConfig ?? env.fallbackRate;

  const needsApproval = Boolean(
    parsedAmount && parsedAmount > 0n && allowance < parsedAmount && !allowanceLoading
  );

  const isProcessing = isMinterFlow ? isBuying : isMinting;

  const handleApproveExact = async () => {
    if (!parsedAmount || parsedAmount <= 0n) {
      toast.error("Enter a valid amount before approving");
      return;
    }
    if (!isConfigReady || !spenderAddress) {
      toast.error("Select a basket in the contract configuration panel before approving");
      return;
    }
    const receipt = await approve(parsedAmount, "Approve mUSD (exact)");
    if (receipt) {
      await refetchAllowance?.();
    }
  };

  const handleApproveInfinite = async () => {
    if (!isConfigReady || !spenderAddress) {
      toast.error("Select a basket in the contract configuration panel before approving");
      return;
    }
    const receipt = await approve(MAX_UINT256, "Approve mUSD (∞)");
    if (receipt) {
      await refetchAllowance?.();
    }
  };

  const handleSubmit = async () => {
    if (!isConnected) {
      toast.error("Connect your wallet to continue");
      return;
    }
    if (!isCorrectChain) {
      toast.error("Switch to the Sepolia network to continue");
      return;
    }
    if (!isConfigReady) {
      toast.error("Select a basket in the contract configuration panel before continuing");
      return;
    }
    if (!parsedAmount || parsedAmount <= 0n) {
      toast.error("Enter a valid amount");
      return;
    }
    if (!address) {
      toast.error("Wallet unavailable");
      return;
    }

    const to = recipient.match(/^0x[a-fA-F0-9]{40}$/u)
      ? (recipient as `0x${string}`)
      : (address as `0x${string}`);

    try {
      if (isMinterFlow) {
        const receipt = await buy(parsedAmount, to);
        if (receipt) {
          await Promise.all([refetchAllowance?.(), refetchBalances?.()]);
          setAmountInput("");
        }
      } else {
        const receipt = await mint(parsedAmount, to);
        if (receipt) {
          await Promise.all([refetchAllowance?.(), refetchBalances?.()]);
          setAmountInput("");
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error(message);
    }
  };

  const handleMax = () => {
    if (!musd?.balance) return;
    setAmountInput(formatUnits(musd.balance, musdDecimals));
  };

  return (
    <main className="flex flex-col gap-6">
      <ConnectCard />
      <ConfigCard />
      <BalancesCard
        address={address}
        musd={musd}
        basket={basket}
        isLoading={balancesLoading || !isConfigReady}
        allowance={allowance}
        allowanceLoading={allowanceLoading}
        spenderLabel={isMinterFlow ? "Minter" : "Basket"}
        requiredAmount={parsedAmount}
      />
      <AcquireCard
        musdSymbol={musdSymbol}
        musdDecimals={musdDecimals}
        basketSymbol={basketSymbol}
        basketDecimals={basketDecimals}
        allowanceLoading={allowanceLoading}
        needsApproval={needsApproval}
        amountInput={amountInput}
        onAmountChange={setAmountInput}
        onMax={handleMax}
        quote={quote}
        quoteLoading={quoteLoading}
        fallbackRate={fallbackRate}
        mode={isMinterFlow ? "buy" : "mint"}
        onApproveInfinite={handleApproveInfinite}
        onApproveExact={handleApproveExact}
        onSubmit={handleSubmit}
        isProcessing={isProcessing}
        isApproving={isApproving}
        isConnected={isConnected}
        isCorrectChain={isCorrectChain}
        isConfigReady={isConfigReady}
        parsedAmount={parsedAmount}
        recipient={recipient}
        onRecipientChange={setRecipient}
        allowanceFormatted={allowanceFormatted}
        tokenLabel={basketLabel}
      />
      <TransactionsCard />
    </main>
  );
}
