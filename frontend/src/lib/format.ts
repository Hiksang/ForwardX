import { formatUnits } from "viem";
import { USDC_DECIMALS } from "./constants";

export function formatUSDC(amount: bigint): string {
  return Number(formatUnits(amount, USDC_DECIMALS)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatRate(rate: bigint): string {
  return Number(formatUnits(rate, 18)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPnL(pnl: number): string {
  // Normalize -0 to 0 to avoid "+-0.00" display
  const val = Object.is(pnl, -0) ? 0 : pnl;
  const sign = val >= 0 ? "+" : "";
  return `${sign}${val.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateUnrealizedPnL(
  notional: bigint,
  forwardRate: bigint,
  currentRate: number,
  isLong: boolean
): number {
  if (currentRate <= 0 || forwardRate === 0n) return 0;
  const currentRate18 = BigInt(Math.round(currentRate * 1e18));
  if (currentRate18 === 0n) return 0;
  // Linear formula: PnL = N × (S_T - F₀) / F₀
  const rateDiff = currentRate18 - forwardRate;
  const pnl = (notional * rateDiff) / forwardRate;
  const pnlNumber = Number(pnl) / 1e6;
  return isLong ? pnlNumber : -pnlNumber;
}

export function shortenAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "Matured";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}
