import { formatUnits, parseUnits } from "viem";

export const ZERO = 0n;

export function formatTokenAmount(value: bigint | undefined, decimals: number, precision = 4): string {
  if (value === undefined) return "-";
  const formatted = formatUnits(value, decimals);
  const [integer, fraction = ""] = formatted.split(".");
  if (precision === 0 || fraction.length === 0) {
    return integer;
  }
  const trimmed = fraction.slice(0, precision).replace(/0+$/u, "");
  return trimmed.length > 0 ? `${integer}.${trimmed}` : integer;
}

export function parseTokenAmount(input: string, decimals: number): bigint {
  if (!input.trim()) {
    throw new Error("Amount is required");
  }
  const sanitized = input.replace(/,/gu, "");
  return parseUnits(sanitized, decimals);
}

export function formatAddress(address?: string, size = 4): string {
  if (!address) return "-";
  return `${address.slice(0, size + 2)}…${address.slice(-size)}`;
}

export const MAX_UINT256 = (1n << 256n) - 1n;
