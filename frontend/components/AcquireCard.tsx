"use client";

import { useMemo } from "react";
import { z } from "zod";
import { clsx } from "clsx";
import { formatTokenAmount } from "@/lib/format";

interface AcquireCardProps {
  musdSymbol: string;
  basketSymbol: string;
  tokenLabel?: string;
  musdDecimals: number;
  basketDecimals: number;
  allowanceLoading: boolean;
  needsApproval: boolean;
  amountInput: string;
  onAmountChange: (value: string) => void;
  onMax: () => void;
  quote?: bigint;
  quoteLoading: boolean;
  fallbackRate?: number;
  mode: "buy" | "mint";
  onApproveInfinite: () => Promise<void>;
  onApproveExact: () => Promise<void>;
  onSubmit: () => Promise<void>;
  isProcessing: boolean;
  isApproving: boolean;
  isConnected: boolean;
  isCorrectChain: boolean;
  isConfigReady: boolean;
  parsedAmount?: bigint;
  recipient: string;
  onRecipientChange: (value: string) => void;
  allowanceFormatted: string;
}

const recipientSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/u, "Recipient address is not valid")
  .optional();

export function AcquireCard(props: AcquireCardProps) {
  const {
    musdSymbol,
    basketSymbol,
    musdDecimals,
    basketDecimals,
    allowanceLoading,
    needsApproval,
    amountInput,
    onAmountChange,
    onMax,
    quote,
    quoteLoading,
    fallbackRate,
    mode,
    onApproveInfinite,
    onApproveExact,
    onSubmit,
    isProcessing,
    isApproving,
    isConnected,
    isCorrectChain,
    isConfigReady,
    parsedAmount,
    recipient,
    onRecipientChange,
    allowanceFormatted,
    tokenLabel
  } = props;

  const preview = useMemo(() => {
    if (quote !== undefined) {
      return formatTokenAmount(quote, basketDecimals, 4);
    }
    if (fallbackRate !== undefined && parsedAmount !== undefined) {
      const scaled = Number(parsedAmount) / 10 ** musdDecimals;
      const value = scaled * fallbackRate;
      return value.toFixed(3);
    }
    return "—";
  }, [quote, basketDecimals, fallbackRate, parsedAmount, musdDecimals]);

  const amountNumeric = useMemo(() => {
    if (!parsedAmount) return 0;
    return Number(parsedAmount) / 10 ** musdDecimals;
  }, [parsedAmount, musdDecimals]);

  const amountError = useMemo(() => {
    if (!amountInput.trim()) return "Enter an amount";
    if (amountNumeric <= 0) return "Amount must be greater than zero";
    return null;
  }, [amountInput, amountNumeric]);

  const recipientError = useMemo(() => {
    try {
      if (!recipient) return null;
      recipientSchema.parse(recipient);
      return null;
    } catch (error) {
      if (error instanceof z.ZodError) {
        return error.issues[0]?.message ?? "Recipient address is not valid";
      }
      return "Recipient address is not valid";
    }
  }, [recipient]);

  const ctaDisabled =
    !isConnected ||
    !isCorrectChain ||
    !isConfigReady ||
    !parsedAmount ||
    parsedAmount <= 0n ||
    Boolean(amountError) ||
    Boolean(recipientError) ||
    isProcessing ||
    allowanceLoading ||
    (needsApproval && !allowanceLoading && !isApproving);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-white">Acquire {tokenLabel ?? basketSymbol}</h2>
        <p className="text-sm text-slate-400">
          Swap {musdSymbol} for {basketSymbol}
          {tokenLabel ? ` (${tokenLabel})` : ""} using the {mode === "buy" ? "Minter" : "Basket"} contract.
        </p>
      </div>
      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="flex items-center justify-between text-sm text-slate-300">
            Amount in {musdSymbol}
            <button
              type="button"
              className="text-xs font-medium text-sky-400 hover:text-sky-300"
              onClick={onMax}
            >
              Max
            </button>
          </span>
          <input
            type="number"
            min="0"
            inputMode="decimal"
            value={amountInput}
            onChange={(event) => onAmountChange(event.target.value)}
            placeholder={`0.0 ${musdSymbol}`}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-base text-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
          {amountError ? <span className="mt-1 block text-xs text-amber-300">{amountError}</span> : null}
        </label>

        <label className="block">
          <span className="text-sm text-slate-300">Recipient (optional)</span>
          <input
            type="text"
            value={recipient}
            onChange={(event) => onRecipientChange(event.target.value)}
            placeholder="0x..."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
          />
          {recipientError ? <span className="mt-1 block text-xs text-amber-300">{recipientError}</span> : null}
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/40 px-4 py-3 text-sm text-slate-300">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Estimated output</p>
            <p className="text-base font-semibold text-slate-50">
              {quoteLoading ? "Calculating…" : `${preview} ${basketSymbol}`}
            </p>
          </div>
          <div className="text-right text-xs text-slate-400">
            <p>Current allowance: {allowanceFormatted}</p>
          </div>
        </div>

        {!isConnected ? (
          <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            Connect your wallet to continue.
          </div>
        ) : null}
        {isConnected && !isCorrectChain ? (
          <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            Switch to the Sepolia network in your wallet to continue.
          </div>
        ) : null}
        {!isConfigReady ? (
          <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            Select a basket in the "Contract configuration" section before proceeding.
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          {needsApproval ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onApproveExact}
                disabled={
                  isApproving || !isConnected || !isCorrectChain || !isConfigReady || !parsedAmount || parsedAmount <= 0n
                }
                className={clsx(
                  "rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700",
                  (isApproving || !isConnected || !isCorrectChain || !parsedAmount || parsedAmount <= 0n) &&
                    "cursor-not-allowed opacity-60"
                )}
              >
                {isApproving ? "Approving…" : "Approve exact"}
              </button>
              <button
                type="button"
                onClick={onApproveInfinite}
                disabled={isApproving || !isConnected || !isCorrectChain || !isConfigReady}
                className={clsx(
                  "rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700",
                  (isApproving || !isConnected || !isCorrectChain) && "cursor-not-allowed opacity-60"
                )}
              >
                {isApproving ? "Approving…" : "Approve unlimited"}
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onSubmit}
            disabled={ctaDisabled || needsApproval}
            className={clsx(
              "rounded-lg bg-sky-500 px-6 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400",
              (ctaDisabled || needsApproval) && "cursor-not-allowed opacity-60"
            )}
          >
            {isProcessing ? "Submitting…" : mode === "buy" ? `Buy ${basketSymbol}` : `Mint ${basketSymbol}`}
          </button>
        </div>
      </div>
    </div>
  );
}
