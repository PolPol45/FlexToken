import { z } from "zod";
import { isAddress as isViemAddress } from "viem";
import type { Address } from "viem";

const addressSchema = z
  .string()
  .regex(/^0x[a-fA-F0-9]{40}$/u, { message: "Must be a valid 20-byte hex address" });

const optionalAddress = addressSchema.optional();

const envSchema = z.object({
  NEXT_PUBLIC_RPC_URL: z.string().url({ message: "RPC URL must be a valid URL" }),
  NEXT_PUBLIC_MUSD_ADDRESS: optionalAddress,
  NEXT_PUBLIC_BASKET_ADDRESS: optionalAddress,
  NEXT_PUBLIC_MINTER_ADDRESS: optionalAddress,
  NEXT_PUBLIC_TOKENS: z.string().optional(),
  NEXT_PUBLIC_FALLBACK_RATE: z
    .string()
    .optional()
    .refine((value) => !value || !Number.isNaN(Number(value)), {
      message: "Fallback rate must be numeric"
    }),
  NEXT_PUBLIC_ADMIN: optionalAddress,
  NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: z
    .string()
    .min(1, { message: "WalletConnect project id is required" })
});

type EnvSchema = z.infer<typeof envSchema>;

const rawEnv = {
  NEXT_PUBLIC_RPC_URL: process.env.NEXT_PUBLIC_RPC_URL,
  NEXT_PUBLIC_MUSD_ADDRESS: process.env.NEXT_PUBLIC_MUSD_ADDRESS,
  NEXT_PUBLIC_BASKET_ADDRESS: process.env.NEXT_PUBLIC_BASKET_ADDRESS,
  NEXT_PUBLIC_MINTER_ADDRESS: process.env.NEXT_PUBLIC_MINTER_ADDRESS,
  NEXT_PUBLIC_TOKENS: process.env.NEXT_PUBLIC_TOKENS,
  NEXT_PUBLIC_FALLBACK_RATE: process.env.NEXT_PUBLIC_FALLBACK_RATE,
  NEXT_PUBLIC_ADMIN: process.env.NEXT_PUBLIC_ADMIN,
  NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
};

const parsed = envSchema.safeParse(rawEnv);

const envData: EnvSchema = parsed.success
  ? parsed.data
  : {
      NEXT_PUBLIC_RPC_URL: rawEnv.NEXT_PUBLIC_RPC_URL ?? "",
      NEXT_PUBLIC_MUSD_ADDRESS: rawEnv.NEXT_PUBLIC_MUSD_ADDRESS,
      NEXT_PUBLIC_BASKET_ADDRESS: rawEnv.NEXT_PUBLIC_BASKET_ADDRESS,
      NEXT_PUBLIC_MINTER_ADDRESS: rawEnv.NEXT_PUBLIC_MINTER_ADDRESS,
      NEXT_PUBLIC_TOKENS: rawEnv.NEXT_PUBLIC_TOKENS,
      NEXT_PUBLIC_FALLBACK_RATE: rawEnv.NEXT_PUBLIC_FALLBACK_RATE,
      NEXT_PUBLIC_ADMIN: rawEnv.NEXT_PUBLIC_ADMIN,
      NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: rawEnv.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? ""
    };

const tokenDefinitionSchema = z.object({
  id: z.string().min(1, { message: "Token id is required" }),
  label: z.string().min(1, { message: "Token label is required" }),
  basketAddress: addressSchema,
  minterAddress: optionalAddress,
  musdAddress: optionalAddress
});

const tokenListSchema = z.array(tokenDefinitionSchema);

export interface TokenConfig {
  id: string;
  label: string;
  basketAddress: Address;
  minterAddress?: Address;
  musdAddress?: Address;
}

function parseTokenList(raw?: string) {
  if (!raw) {
    return { tokens: [] as TokenConfig[], errors: [] as string[] };
  }
  try {
    const json = JSON.parse(raw);
    const result = tokenListSchema.safeParse(json);
    if (!result.success) {
      const issues = result.error.issues.map(
        (issue) => `NEXT_PUBLIC_TOKENS${issue.path.length ? `.${issue.path.join(".")}` : ""}: ${issue.message}`
      );
      return { tokens: [] as TokenConfig[], errors: issues };
    }

    const tokens: TokenConfig[] = result.data.map((item) => ({
      id: item.id,
      label: item.label,
      basketAddress: item.basketAddress as Address,
      minterAddress: item.minterAddress ? (item.minterAddress as Address) : undefined,
      musdAddress: item.musdAddress ? (item.musdAddress as Address) : undefined
    }));

    return { tokens, errors: [] as string[] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      tokens: [] as TokenConfig[],
      errors: [`NEXT_PUBLIC_TOKENS: ${message}`]
    };
  }
}

const tokenParseResult = parseTokenList(rawEnv.NEXT_PUBLIC_TOKENS);
const envTokens = tokenParseResult.tokens;

export const env = {
  ...envData,
  tokens: envTokens,
  isReady: parsed.success,
  fallbackRate: envData.NEXT_PUBLIC_FALLBACK_RATE ? Number(envData.NEXT_PUBLIC_FALLBACK_RATE) : undefined
};

export const envErrors = parsed.success ? [] : parsed.error.issues;
const baseMissingKeys = envErrors
  .map((issue) => issue.path.join("."))
  .filter((item, index, array) => item && array.indexOf(item) === index);

export function toAddress(value?: string | null): Address | undefined {
  if (!value) return undefined;
  return isViemAddress(value) ? (value as Address) : undefined;
}

export const initialAddresses = {
  musdAddress: toAddress(envTokens[0]?.musdAddress ?? env.NEXT_PUBLIC_MUSD_ADDRESS),
  basketAddress: toAddress(envTokens[0]?.basketAddress ?? env.NEXT_PUBLIC_BASKET_ADDRESS),
  minterAddress: toAddress(envTokens[0]?.minterAddress ?? env.NEXT_PUBLIC_MINTER_ADDRESS)
};

export const tokenConfigErrors = tokenParseResult.errors;
export const missingConfigKeys = [...baseMissingKeys, ...tokenConfigErrors];
export const isEnvValid = parsed.success && tokenConfigErrors.length === 0;
