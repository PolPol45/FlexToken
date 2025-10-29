import type { Abi, Address } from "viem";
import erc20AbiSource from "../abis/erc20.json" assert { type: "json" };
import basketAbiSource from "../abis/basket.json" assert { type: "json" };
import minterAbiSource from "../abis/minter.json" assert { type: "json" };

export const ERC20_ABI = erc20AbiSource as Abi;
export const BASKET_ABI = basketAbiSource as Abi;
export const MINTER_ABI = minterAbiSource as Abi;

export function createErc20Contract(address: Address) {
  return {
    address,
    abi: ERC20_ABI
  } as const;
}

export function createBasketWriteContract(address: Address) {
  return {
    address,
    abi: BASKET_ABI
  } as const;
}

export function createMinterContract(address: Address) {
  return {
    address,
    abi: MINTER_ABI
  } as const;
}
