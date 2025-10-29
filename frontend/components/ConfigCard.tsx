"use client";

import { useMemo, type ChangeEvent } from "react";
import toast from "react-hot-toast";
import { useConfigStore } from "@/lib/store/configStore";
import { formatAddress } from "@/lib/format";

export function ConfigCard() {
  const { tokens, selectedTokenId, musdAddress, basketAddress, minterAddress, selectToken, resetToEnv } =
    useConfigStore((state) => ({
      tokens: state.tokens,
      selectedTokenId: state.selectedTokenId,
      musdAddress: state.musdAddress,
      basketAddress: state.basketAddress,
      minterAddress: state.minterAddress,
      selectToken: state.selectToken,
      resetToEnv: state.resetToEnv
    }));

  const activeToken = useMemo(
    () => tokens.find((token) => token.id === selectedTokenId),
    [selectedTokenId, tokens]
  );

  const handleTokenChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    if (!value) return;
    selectToken(value);
    const nextToken = tokens.find((token) => token.id === value);
    if (nextToken) {
      toast.success(`Selected ${nextToken.label}`);
    } else {
      toast.error("Unable to locate token configuration");
    }
  };

  const hasTokens = tokens.length > 0;
  const hasFallbackAddresses = Boolean(musdAddress || basketAddress || minterAddress);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 shadow">
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">Contract configuration</h2>
          <p className="mt-1 text-sm text-slate-300">
            FlexToken loads basket and minter addresses from the environment. Choose which basket you want to operate
            with below.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetToEnv();
            toast.success("Configuration restored");
          }}
          className="self-start rounded-md px-3 py-1 text-xs font-semibold text-sky-400 transition hover:text-sky-300"
        >
          Reset
        </button>
      </div>

      {hasTokens ? (
        <div className="mt-4 space-y-5">
          <div>
            <label className="text-xs uppercase text-slate-400">Basket token</label>
            <select
              value={selectedTokenId ?? tokens[0]?.id ?? ""}
              onChange={handleTokenChange}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            >
              {tokens.map((token) => (
                <option key={token.id} value={token.id}>
                  {token.label}
                </option>
              ))}
            </select>
            {activeToken ? (
              <p className="mt-1 text-xs text-slate-400">
                Interacting with: <strong>{activeToken.label}</strong>
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <AddressTile label="mUSD address" value={musdAddress} />
            <AddressTile label="Basket address" value={basketAddress} />
            <AddressTile label="Minter address" value={minterAddress} fallback="— (direct mint flow)" />
          </div>
        </div>
      ) : hasFallbackAddresses ? (
        <div className="mt-4">
          <div className="grid gap-4 md:grid-cols-3">
            <AddressTile label="mUSD address" value={musdAddress} />
            <AddressTile label="Basket address" value={basketAddress} />
            <AddressTile label="Minter address" value={minterAddress} fallback="— (direct mint flow)" />
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Addresses were loaded from legacy environment variables. Add <code>NEXT_PUBLIC_TOKENS</code> to manage
            multiple baskets from the interface.
          </p>
        </div>
      ) : (
        <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
          No basket tokens were provided. Add a <code>NEXT_PUBLIC_TOKENS</code> entry in <code>.env.local</code> with at
          least one basket configuration or supply the legacy <code>NEXT_PUBLIC_BASKET_ADDRESS</code>.
        </div>
      )}
    </div>
  );
}

interface AddressTileProps {
  label: string;
  value?: `0x${string}`;
  fallback?: string;
}

function AddressTile({ label, value, fallback = "Not set" }: AddressTileProps) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-2 break-words text-sm text-slate-100">
        {value ? (
          <span title={value} className="font-mono text-xs text-slate-200">
            {formatAddress(value, 6)}
          </span>
        ) : (
          fallback
        )}
      </p>
    </div>
  );
}
