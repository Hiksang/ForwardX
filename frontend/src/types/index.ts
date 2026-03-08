import type { Address } from "viem";

export interface ForwardPosition {
  marketId: `0x${string}`;
  notional: bigint;
  forwardRate: bigint;
  maturityTime: bigint;
  collateral: bigint;
  counterparty: Address;
  originalOwner: Address;
  isLong: boolean;
  settled: boolean;
  locked: boolean;
}

export interface PositionWithId extends ForwardPosition {
  tokenId: bigint;
  owner: Address;
  pairedTokenId: bigint;
  pairedOwner: Address;
  /** The side the offer creator originally chose (preserved from contract) */
  creatorIsLong: boolean;
}

export interface FXRates {
  rates: {
    KRW: number;
    JPY: number;
    EUR: number;
    SAMSUNG: number;
    GOOGLE: number;
  };
  base: string;
  date: string;
}

export type PositionStatus = "pending" | "active" | "settled" | "matured";

export function getPositionStatus(pos: ForwardPosition): PositionStatus {
  if (pos.settled) return "settled";
  if (pos.counterparty === "0x0000000000000000000000000000000000000000")
    return "pending";
  if (BigInt(Math.floor(Date.now() / 1000)) >= pos.maturityTime)
    return "matured";
  return "active";
}
