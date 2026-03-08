"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { parseUnits, formatUnits } from "viem";
import { useAMM } from "@/hooks/useAMM";
import { erc20Abi, routerAbi } from "@/lib/contracts";
import { formatUSDC } from "@/lib/format";
import { TxButton } from "@/components/shared/TxButton";
import { useToast } from "@/components/shared/Toast";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";

const WAD = 10n ** 18n;

function formatWad(val: bigint): string {
  return Number(formatUnits(val, 18)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

type Mode = "trade" | "mint" | "liquidity" | "redeem";

export type MarketLabels = { symbol: string; fLabel: string; sfLabel: string };

const MARKET_LABELS: Record<string, MarketLabels> = {
  KRW: { symbol: "KRW", fLabel: "fKRW", sfLabel: "sfKRW" },
  JPY: { symbol: "JPY", fLabel: "fJPY", sfLabel: "sfJPY" },
  EUR: { symbol: "EUR", fLabel: "fEUR", sfLabel: "sfEUR" },
  SAMSUNG: { symbol: "SAMSUNG", fLabel: "fSAMSUNG", sfLabel: "sfSAMSUNG" },
  GOOGLE: { symbol: "GOOGLE", fLabel: "fGOOGLE", sfLabel: "sfGOOGLE" },
};

export function ActionPanel({ amm, market = "KRW" }: { amm: ReturnType<typeof useAMM>; market?: string }) {
  const [mode, setMode] = useState<Mode>("trade");
  const labels = MARKET_LABELS[market] || MARKET_LABELS.KRW;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {(["trade", "mint", "liquidity", "redeem"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${
              mode === m
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {m === "trade" ? "Swap" : m === "mint" ? "Mint" : m === "liquidity" ? "LP" : "Redeem"}
          </button>
        ))}
      </div>

      <div className="p-5">
        {mode === "trade" && <TradePanel amm={amm} labels={labels} />}
        {mode === "mint" && <MintPanel amm={amm} labels={labels} />}
        {mode === "liquidity" && <LiquidityPanel amm={amm} labels={labels} />}
        {mode === "redeem" && <RedeemPanel amm={amm} labels={labels} />}
      </div>
    </div>
  );
}

// ─── Token Input ───

function TokenInput({
  label,
  balance,
  balanceLabel,
  value,
  onChange,
  onMax,
  decimals = 18,
}: {
  label: string;
  balance?: bigint;
  balanceLabel?: string;
  value: string;
  onChange: (v: string) => void;
  onMax?: () => void;
  decimals?: number;
}) {
  const displayBal =
    balance !== undefined
      ? decimals === 6
        ? formatUSDC(balance)
        : formatWad(balance)
      : "—";

  return (
    <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-gray-500">{label}</span>
        <span className="flex items-center gap-1.5 text-xs text-gray-400">
          {balanceLabel || "Balance"}: {displayBal}
          {onMax && (
            <button
              onClick={onMax}
              className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-semibold hover:bg-blue-100"
            >
              Max
            </button>
          )}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className="flex-1 bg-transparent text-xl font-mono font-semibold text-gray-900 outline-none placeholder:text-gray-300"
        />
      </div>
    </div>
  );
}

// ─── Arrow Divider ───

function ArrowDivider() {
  return (
    <div className="flex justify-center -my-2 relative z-10">
      <div className="w-8 h-8 bg-white border border-gray-200 rounded-lg flex items-center justify-center shadow-sm">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
          <path d="M7 2v10M4 9l3 3 3-3" />
        </svg>
      </div>
    </div>
  );
}

// ─── Token Selector (custom dropdown for Swap) ───

type SwapToken = "usdc" | "fToken" | "sfToken";

const TOKEN_STYLES: Record<SwapToken, { dot: string; bg: string; border: string; text: string; activeBg: string }> = {
  usdc: { dot: "bg-blue-400", bg: "bg-white", border: "border-gray-200", text: "text-gray-900", activeBg: "bg-blue-50" },
  fToken: { dot: "bg-emerald-500", bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", activeBg: "bg-emerald-50" },
  sfToken: { dot: "bg-violet-500", bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-700", activeBg: "bg-violet-50" },
};

function SwapTokenSelector({ value, onChange, exclude, names }: {
  value: SwapToken; onChange: (t: SwapToken) => void; exclude: SwapToken; names: Record<SwapToken, string>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options: SwapToken[] = (["usdc", "fToken", "sfToken"] as const).filter(t => t !== exclude);
  const style = TOKEN_STYLES[value];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-sm font-semibold transition-all hover:shadow-sm ${style.bg} ${style.border} ${style.text}`}
      >
        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${style.dot}`} />
        {names[value]}
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5"
          className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M2 3.5l3 3 3-3" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-1 z-30 w-44 bg-white rounded-xl border border-gray-200 shadow-lg py-1">
          {options.map((t) => {
            const s = TOKEN_STYLES[t];
            const selected = t === value;
            return (
              <button
                key={t}
                onClick={() => { onChange(t); setOpen(false); }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors ${selected ? s.activeBg : "hover:bg-gray-50"}`}
              >
                <span className={`w-3 h-3 rounded-full flex-shrink-0 ${s.dot} ${selected ? "ring-2 ring-offset-1 ring-blue-400" : ""}`} />
                <span className={`text-sm font-medium ${selected ? s.text : "text-gray-700"}`}>{names[t]}</span>
                {selected && (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-500 ml-auto">
                    <path d="M3 7l3 3 5-5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Trade Panel (Buy/Sell with USDC via Router) ───

function TradePanel({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const { toast } = useToast();
  const pool = amm.pool;
  const [fromToken, setFromToken] = useState<SwapToken>("usdc");
  const [toToken, setToToken] = useState<SwapToken>("fToken");
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<"idle" | "approving" | "executing">("idle");

  const tokenNames: Record<SwapToken, string> = {
    usdc: "USDC",
    fToken: labels.fLabel,
    sfToken: labels.sfLabel,
  };

  const tokenBalances: Record<SwapToken, bigint | undefined> = {
    usdc: amm.usdcBalance,
    fToken: amm.fTokenBalance,
    sfToken: amm.sfTokenBalance,
  };

  const decimals: Record<SwapToken, number> = { usdc: 6, fToken: 18, sfToken: 18 };
  const fromDec = decimals[fromToken];
  const toDec = decimals[toToken];

  const parsedAmount = (() => {
    try { return parseUnits(amount || "0", fromDec); } catch { return 0n; }
  })();

  const inputBalance = tokenBalances[fromToken];
  const insufficientBalance = inputBalance !== undefined && parsedAmount > 0n && parsedAmount > inputBalance;

  // Determine route
  const route = `${fromToken}->${toToken}` as const;
  type Route = "usdc->fToken" | "usdc->sfToken" | "fToken->usdc" | "sfToken->usdc"
    | "fToken->sfToken" | "sfToken->fToken";

  const routeLabel: Partial<Record<Route, string>> = {
    "usdc->fToken": "USDC Pool",
    "fToken->usdc": "USDC Pool",
    "usdc->sfToken": "Mint + Swap",
    "fToken->sfToken": "Forward Pool",
    "sfToken->fToken": "Forward Pool",
    "sfToken->usdc": "Forward Pool → USDC Pool",
  };

  const sameToken = fromToken === toToken;

  // Allowance check per route
  const needsApproval = useMemo(() => {
    if (parsedAmount === 0n) return false;
    switch (route as Route) {
      case "usdc->fToken":
      case "usdc->sfToken":
        return amm.usdcRouterAllowance === undefined || parsedAmount > amm.usdcRouterAllowance;
      case "fToken->usdc":
        return amm.fTokenRouterAllowance === undefined || parsedAmount > amm.fTokenRouterAllowance;
      case "sfToken->usdc":
        return amm.sfTokenRouterAllowance === undefined || parsedAmount > amm.sfTokenRouterAllowance;
      case "fToken->sfToken":
        return amm.fTokenPoolAllowance === undefined || parsedAmount > amm.fTokenPoolAllowance;
      case "sfToken->fToken":
        return amm.sfTokenPoolAllowance === undefined || parsedAmount > amm.sfTokenPoolAllowance;
      default:
        return false;
    }
  }, [route, parsedAmount, amm.usdcRouterAllowance, amm.fTokenRouterAllowance, amm.sfTokenRouterAllowance, amm.fTokenPoolAllowance, amm.sfTokenPoolAllowance]);

  // Estimated output (rough)
  const estimatedOut = useMemo(() => {
    if (parsedAmount === 0n) return "";
    switch (route as Route) {
      case "usdc->fToken":
      case "usdc->sfToken":
        return formatUnits(parsedAmount * BigInt(1e18) / BigInt(1e6), 18);
      case "fToken->usdc":
        return formatUnits(parsedAmount * BigInt(1e6) / BigInt(1e18), 6);
      case "fToken->sfToken":
      case "sfToken->fToken":
        return formatUnits(parsedAmount, 18);
      case "sfToken->usdc":
        return formatUnits(parsedAmount * BigInt(1e6) / BigInt(1e18), 6);
      default:
        return "";
    }
  }, [route, parsedAmount]);

  // Approve handler
  function doApprove() {
    setStep("approving");
    switch (route as Route) {
      case "usdc->fToken":
      case "usdc->sfToken":
        amm.approveUsdcForRouter(parsedAmount);
        break;
      case "fToken->usdc":
        amm.approveFTokenForRouter(parsedAmount);
        break;
      case "fToken->sfToken":
        amm.approveFTokenForPool(parsedAmount);
        break;
      case "sfToken->fToken":
        amm.approveSfTokenForPool(parsedAmount);
        break;
      case "sfToken->usdc":
        amm.approveSfTokenForRouter(parsedAmount);
        break;
    }
  }

  // Execute handler
  function doExecute() {
    setStep("executing");
    switch (route as Route) {
      case "usdc->fToken":
        amm.buyToken(parsedAmount, true, 0n);
        break;
      case "usdc->sfToken":
        amm.buyToken(parsedAmount, false, 0n);
        break;
      case "fToken->usdc":
        amm.sellToken(parsedAmount, true, 0n);
        break;
      case "fToken->sfToken":
        amm.swap(pool.fToken, parsedAmount, 0n);
        break;
      case "sfToken->fToken":
        amm.swap(pool.sfToken, parsedAmount, 0n);
        break;
      case "sfToken->usdc":
        amm.sellToken(parsedAmount, false, 0n);
        break;
    }
  }

  // ── Success effects ──
  useEffect(() => {
    if (amm.isApproveConfirmed && step === "approving") {
      toast("Approved!", "success");
      amm.refetchAll();
      amm.resetApprove();
      if (parsedAmount > 0n) doExecute();
    }
  }, [amm.isApproveConfirmed]);

  useEffect(() => {
    if (amm.isBuyConfirmed) {
      toast("Swap completed!", "success");
      amm.resetBuy();
      amm.refetchAll();
      setAmount("");
      setStep("idle");
    }
  }, [amm.isBuyConfirmed]);

  useEffect(() => {
    if (amm.isSellConfirmed) {
      toast("Swap completed!", "success");
      amm.resetSell();
      amm.refetchAll();
      setAmount("");
      setStep("idle");
    }
  }, [amm.isSellConfirmed]);

  useEffect(() => {
    if (amm.isSwapConfirmed) {
      toast("Swap completed!", "success");
      amm.resetSwap();
      amm.refetchAll();
      setAmount("");
      setStep("idle");
    }
  }, [amm.isSwapConfirmed]);

  // ── Error effects ──
  useEffect(() => {
    if (amm.approveError && step === "approving") {
      toast(amm.approveError.message?.slice(0, 80) || "Approve failed", "error");
      amm.resetApprove();
      setStep("idle");
    }
  }, [amm.approveError]);

  useEffect(() => {
    if (amm.buyError && step === "executing") {
      toast(amm.buyError.message?.slice(0, 80) || "Swap failed", "error");
      amm.resetBuy();
      setStep("idle");
    }
  }, [amm.buyError]);

  useEffect(() => {
    if (amm.sellError && step === "executing") {
      toast(amm.sellError.message?.slice(0, 80) || "Swap failed", "error");
      amm.resetSell();
      setStep("idle");
    }
  }, [amm.sellError]);

  useEffect(() => {
    if (amm.swapError && step === "executing") {
      toast(amm.swapError.message?.slice(0, 80) || "Swap failed", "error");
      amm.resetSwap();
      setStep("idle");
    }
  }, [amm.swapError]);

  function handleTrade() {
    if (parsedAmount === 0n) return;
    if (needsApproval) {
      doApprove();
    } else {
      doExecute();
    }
  }

  function flipTokens() {
    setFromToken(toToken);
    setToToken(fromToken);
    setAmount("");
    setStep("idle");
    amm.resetApprove();
    amm.resetBuy();
    amm.resetSell();
    amm.resetSwap();
  }

  function resetAll() {
    setAmount("");
    setStep("idle");
    amm.resetApprove();
    amm.resetBuy();
    amm.resetSell();
    amm.resetSwap();
  }

  const isPending = amm.isApproving || amm.isBuying || amm.isSelling || amm.isSwapping;
  const isConfirming = amm.isApproveConfirming || amm.isBuyConfirming || amm.isSellConfirming || amm.isSwapConfirming;
  const isConfirmed = amm.isBuyConfirmed || amm.isSellConfirmed || amm.isSwapConfirmed;

  return (
    <>
      {/* From Token */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-500">From</span>
          <span className="flex items-center gap-1.5 text-xs text-gray-400">
            Balance: {inputBalance !== undefined
              ? (fromDec === 6 ? formatUSDC(inputBalance) : formatWad(inputBalance))
              : "—"}
            <button
              onClick={() => { if (inputBalance) setAmount(formatUnits(inputBalance, fromDec)); }}
              className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded text-[10px] font-semibold hover:bg-blue-100"
            >
              Max
            </button>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setStep("idle"); amm.resetApprove(); amm.resetBuy(); amm.resetSell(); amm.resetSwap(); }}
            placeholder="0"
            className="flex-1 bg-transparent text-xl font-mono font-semibold text-gray-900 outline-none placeholder:text-gray-300 min-w-0"
          />
          <SwapTokenSelector value={fromToken} onChange={(t) => { setFromToken(t); resetAll(); }} exclude={toToken} names={tokenNames} />
        </div>
      </div>

      {/* Swap Direction Toggle */}
      <div className="flex justify-center -my-2 relative z-10">
        <button
          onClick={flipTokens}
          className="w-8 h-8 bg-white border border-gray-200 rounded-lg flex items-center justify-center shadow-sm hover:bg-gray-50 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
            <path d="M4 2v10M1 5l3-3 3 3M10 12V2M7 9l3 3 3-3" />
          </svg>
        </button>
      </div>

      {/* To Token */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-500">To</span>
          <span className="text-xs text-gray-400">
            Balance: {tokenBalances[toToken] !== undefined
              ? (toDec === 6 ? formatUSDC(tokenBalances[toToken]!) : formatWad(tokenBalances[toToken]!))
              : "—"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex-1 text-xl font-mono font-semibold text-gray-900 min-w-0">
            {estimatedOut ? `~${Number(estimatedOut).toLocaleString("en-US", { maximumFractionDigits: 4 })}` : "0"}
          </span>
          <SwapTokenSelector value={toToken} onChange={(t) => { setToToken(t); resetAll(); }} exclude={fromToken} names={tokenNames} />
        </div>
      </div>

      {/* Route info */}
      {!sameToken && (
        <div className="mt-3 p-3 rounded-lg text-xs bg-blue-50 border border-blue-200 text-blue-700">
          <div className="flex items-center justify-between">
            <span className="font-medium">Route</span>
            <span className="font-mono">{tokenNames[fromToken]} → {tokenNames[toToken]}</span>
          </div>
          <div className="flex items-center justify-between mt-1 opacity-80">
            <span>Via</span>
            <span>{routeLabel[route as Route] || "—"}</span>
          </div>
          {needsApproval && parsedAmount > 0n && (
            <div className="flex items-center justify-between mt-1 opacity-80">
              <span>Step 1</span>
              <span>Approve {tokenNames[fromToken]}</span>
            </div>
          )}
        </div>
      )}

      {insufficientBalance && (
        <p className="text-xs text-red-600 text-center mt-2">
          Insufficient {tokenNames[fromToken]} balance
        </p>
      )}

      <div className="mt-4">
        <TxButton
          onClick={handleTrade}
          isPending={isPending}
          isConfirming={isConfirming}
          isConfirmed={isConfirmed}
          label={sameToken
            ? "Select different tokens"
            : insufficientBalance
              ? `Insufficient ${tokenNames[fromToken]}`
              : needsApproval
                ? `Approve ${tokenNames[fromToken]} & Swap`
                : "Swap"
          }
          disabled={parsedAmount === 0n || insufficientBalance || inputBalance === undefined || sameToken}
        />
      </div>
    </>
  );
}

// ─── Mint Mode Dropdown ───

type MintMode = "both" | "fOnly" | "sfOnly";

const MINT_OPTIONS: { value: MintMode; dot: string; bg: string; border: string; text: string; hoverBg: string }[] = [
  { value: "both", dot: "bg-gradient-to-r from-emerald-400 to-violet-400", bg: "bg-white", border: "border-gray-200", text: "text-gray-900", hoverBg: "hover:bg-gray-50" },
  { value: "fOnly", dot: "bg-emerald-500", bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-700", hoverBg: "hover:bg-emerald-50" },
  { value: "sfOnly", dot: "bg-violet-500", bg: "bg-violet-50", border: "border-violet-200", text: "text-violet-700", hoverBg: "hover:bg-violet-50" },
];

function MintModeDropdown({ mintMode, onChange, fLabel, sfLabel }: {
  mintMode: MintMode; onChange: (m: MintMode) => void; fLabel: string; sfLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const optionLabel = (v: MintMode) =>
    v === "both" ? `${fLabel} + ${sfLabel}` : v === "fOnly" ? fLabel : sfLabel;
  const optionSub = (v: MintMode) =>
    v === "both" ? "Mint both tokens" : v === "fOnly" ? "Long position" : "Short position";

  const current = MINT_OPTIONS.find((o) => o.value === mintMode)!;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-semibold transition-all ${current.bg} ${current.border} ${current.text} hover:shadow-sm`}
      >
        <span className={`w-2.5 h-2.5 rounded-full ${current.dot}`} />
        {optionLabel(mintMode)}
        <svg
          width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5"
          className={`ml-0.5 transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="M2 3.5l3 3 3-3" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 z-20 w-56 bg-white rounded-xl border border-gray-200 shadow-lg py-1 animate-in fade-in slide-in-from-top-1 duration-150">
          {MINT_OPTIONS.map((opt) => {
            const selected = opt.value === mintMode;
            return (
              <button
                key={opt.value}
                onClick={() => { onChange(opt.value); setOpen(false); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${selected ? "bg-gray-50" : opt.hoverBg}`}
              >
                <span className={`w-3 h-3 rounded-full flex-shrink-0 ${opt.dot} ${selected ? "ring-2 ring-offset-1 ring-blue-400" : ""}`} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${selected ? opt.text : "text-gray-700"}`}>{optionLabel(opt.value)}</p>
                  <p className="text-[10px] text-gray-400">{optionSub(opt.value)}</p>
                </div>
                {selected && (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-500 flex-shrink-0">
                    <path d="M3 7l3 3 5-5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Mint Panel (Pendle-style) ───

function MintPanel({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const { toast } = useToast();
  const { address } = useAccount();
  const pool = amm.pool;
  const [mintMode, setMintMode] = useState<MintMode>("both");
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<"idle" | "approving" | "minting">("idle");
  const [collateral, setCollateral] = useState<"musdc" | "ausdc">("musdc");

  const isSingleSide = mintMode !== "both";
  const wantFToken = mintMode === "fOnly";

  const hasAusdc = pool.aUsdc !== "0x0000000000000000000000000000000000000000";
  const isAusdc = collateral === "ausdc" && hasAusdc;

  // ── Amount parsing ──
  // `amount` is always a USDC-denominated string (human-readable, 6 dec on-chain)
  const usdcCost = (() => {
    try { return parseUnits(amount || "0", 6); } catch { return 0n; }
  })();
  // For dual mint: each token = usdcCost / 2 scaled to 18 dec
  const tokenAmount = usdcCost * WAD / (2n * 1000000n);

  // ── aUSDC balance + allowance ──
  const { data: ausdcBalance } = useReadContract({
    address: pool.aUsdc,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address && hasAusdc, refetchInterval: 5_000 },
  });

  const { data: ausdcAllowance, refetch: refetchAusdcAllowance } = useReadContract({
    address: pool.aUsdc,
    abi: erc20Abi,
    functionName: "allowance",
    args: address ? [address, pool.router] : undefined,
    query: { enabled: !!address && hasAusdc },
  });

  // ── aUSDC approve ──
  const {
    writeContract: doAusdcApprove,
    data: ausdcApproveTxHash,
    isPending: isAusdcApproving,
    reset: resetAusdcApprove,
  } = useWriteContract();
  const { isLoading: isAusdcApproveConfirming, isSuccess: isAusdcApproveConfirmed } =
    useWaitForTransactionReceipt({ hash: ausdcApproveTxHash });

  // ── aUSDC mintWithAltCollateral ──
  const {
    writeContract: doAusdcMint,
    data: ausdcMintTxHash,
    isPending: isAusdcMinting,
    reset: resetAusdcMint,
  } = useWriteContract();
  const { isLoading: isAusdcMintConfirming, isSuccess: isAusdcMintConfirmed } =
    useWaitForTransactionReceipt({ hash: ausdcMintTxHash });

  // ── Allowance check ──
  const needsApproval = isSingleSide
    ? amm.usdcRouterAllowance === undefined || usdcCost > amm.usdcRouterAllowance
    : isAusdc
      ? (ausdcAllowance as bigint | undefined) === undefined || usdcCost > (ausdcAllowance as bigint)
      : amm.usdcAllowance === undefined || usdcCost > amm.usdcAllowance;

  const inputBalance = isAusdc && !isSingleSide ? (ausdcBalance as bigint | undefined) : amm.usdcBalance;
  const insufficientBalance = inputBalance !== undefined && usdcCost > 0n && usdcCost > inputBalance;

  // ── Effects for dual-mint (both mode) ──
  useEffect(() => {
    if (amm.approveError && step === "approving" && !isAusdc && !isSingleSide) {
      toast(amm.approveError.message?.slice(0, 80) || "Approve failed", "error");
      amm.resetApprove();
      setStep("idle");
    }
  }, [amm.approveError]);

  useEffect(() => {
    if (amm.mintError && step === "minting" && !isAusdc && !isSingleSide) {
      toast(amm.mintError.message?.slice(0, 80) || "Mint failed", "error");
      amm.resetMint();
      setStep("idle");
    }
  }, [amm.mintError]);

  useEffect(() => {
    if (amm.isApproveConfirmed && step === "approving" && !isAusdc && !isSingleSide) {
      toast("mUSDC approved!", "success");
      amm.refetchAll();
      setStep("minting");
      amm.resetApprove();
      if (tokenAmount > 0n) amm.mint(tokenAmount);
    }
  }, [amm.isApproveConfirmed]);

  useEffect(() => {
    if (amm.isMintConfirmed && !isSingleSide) {
      toast("Tokens minted!", "success");
      amm.resetMint();
      amm.refetchAll();
      setAmount("");
      setStep("idle");
    }
  }, [amm.isMintConfirmed]);

  useEffect(() => {
    if (isAusdcApproveConfirmed && step === "approving" && isAusdc) {
      toast("aUSDC approved!", "success");
      resetAusdcApprove();
      refetchAusdcAllowance();
      setStep("minting");
      if (tokenAmount > 0n) {
        doAusdcMint({
          address: pool.router,
          abi: routerAbi,
          functionName: "mintWithAltCollateral",
          args: [pool.seriesId, tokenAmount, pool.aUsdc, pool.collateralSwap, BigInt(Math.floor(Date.now() / 1000) + 3600)],
        });
      }
    }
  }, [isAusdcApproveConfirmed]);

  useEffect(() => {
    if (isAusdcMintConfirmed) {
      toast("Tokens minted with aUSDC!", "success");
      resetAusdcMint();
      amm.refetchAll();
      refetchAusdcAllowance();
      setAmount("");
      setStep("idle");
    }
  }, [isAusdcMintConfirmed]);

  // ── Effects for single-side mint (buyToken via Router) ──
  useEffect(() => {
    if (amm.isApproveConfirmed && step === "approving" && isSingleSide) {
      toast("USDC approved!", "success");
      amm.refetchAll();
      setStep("minting");
      amm.resetApprove();
      if (usdcCost > 0n) amm.buyToken(usdcCost, wantFToken, 0n);
    }
  }, [amm.isApproveConfirmed]);

  useEffect(() => {
    if (amm.isBuyConfirmed && isSingleSide) {
      toast(`${wantFToken ? labels.fLabel : labels.sfLabel} minted!`, "success");
      amm.resetBuy();
      amm.refetchAll();
      setAmount("");
      setStep("idle");
    }
  }, [amm.isBuyConfirmed]);

  // ── Action handler ──
  function handleMint() {
    if (isSingleSide) {
      if (usdcCost === 0n) return;
      if (needsApproval) {
        setStep("approving");
        amm.approveUsdcForRouter(usdcCost);
      } else {
        setStep("minting");
        amm.buyToken(usdcCost, wantFToken, 0n);
      }
      return;
    }
    // Dual mint
    if (tokenAmount === 0n) return;
    if (isAusdc) {
      if (needsApproval) {
        setStep("approving");
        doAusdcApprove({ address: pool.aUsdc, abi: erc20Abi, functionName: "approve", args: [pool.router, usdcCost] });
      } else {
        setStep("minting");
        doAusdcMint({ address: pool.router, abi: routerAbi, functionName: "mintWithAltCollateral", args: [pool.seriesId, tokenAmount, pool.aUsdc, pool.collateralSwap, BigInt(Math.floor(Date.now() / 1000) + 3600)] });
      }
    } else {
      if (needsApproval) {
        setStep("approving");
        amm.approveUsdc(usdcCost);
      } else {
        setStep("minting");
        amm.mint(tokenAmount);
      }
    }
  }

  const isPending = isSingleSide
    ? (amm.isApproving || amm.isBuying)
    : isAusdc ? (isAusdcApproving || isAusdcMinting) : (amm.isApproving || amm.isMinting);
  const isConfirming = isSingleSide
    ? (amm.isApproveConfirming || amm.isBuyConfirming)
    : isAusdc ? (isAusdcApproveConfirming || isAusdcMintConfirming) : (amm.isApproveConfirming || amm.isMintConfirming);
  const isConfirmed = isSingleSide
    ? amm.isBuyConfirmed
    : isAusdc ? isAusdcMintConfirmed : amm.isMintConfirmed;

  function resetMode(m: MintMode) {
    setMintMode(m);
    setAmount("");
    setStep("idle");
    amm.resetApprove();
    amm.resetMint();
    amm.resetBuy();
  }

  const outLabel = wantFToken ? labels.fLabel : labels.sfLabel;
  const halfDisplay = tokenAmount > 0n ? formatWad(tokenAmount) : "0";

  return (
    <>
      {/* Collateral Toggle — only for dual mint */}
      {!isSingleSide && hasAusdc && (
        <div className="flex gap-1 mb-3 bg-gray-100 rounded-lg p-0.5">
          <button
            onClick={() => { setCollateral("musdc"); setAmount(""); setStep("idle"); amm.resetApprove(); amm.resetMint(); }}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium ${collateral === "musdc" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}
          >
            mUSDC
          </button>
          <button
            onClick={() => { setCollateral("ausdc"); setAmount(""); setStep("idle"); resetAusdcApprove(); resetAusdcMint(); }}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium ${collateral === "ausdc" ? "bg-purple-50 shadow-sm text-purple-700" : "text-gray-500"}`}
          >
            aUSDC
          </button>
        </div>
      )}

      {/* Input — always USDC */}
      <TokenInput
        label={!isSingleSide && isAusdc ? "aUSDC" : "USDC"}
        balance={inputBalance}
        value={amount}
        onChange={setAmount}
        onMax={() => {
          if (inputBalance) setAmount(formatUnits(inputBalance, 6));
        }}
        decimals={6}
      />

      <ArrowDivider />

      {/* Output — with integrated token selector */}
      <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <MintModeDropdown
            mintMode={mintMode}
            onChange={resetMode}
            fLabel={labels.fLabel}
            sfLabel={labels.sfLabel}
          />
          {isSingleSide && (
            <span className="text-[10px] text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
              Smart Route
            </span>
          )}
        </div>

        {isSingleSide ? (
          <>
            <p className="text-xl font-mono font-bold text-gray-900">~{amount || "0"}</p>
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[10px] text-gray-400">
                Bal: {(wantFToken ? amm.fTokenBalance : amm.sfTokenBalance) !== undefined
                  ? formatWad(wantFToken ? amm.fTokenBalance! : amm.sfTokenBalance!)
                  : "—"}
              </span>
              <span className="text-[10px] text-gray-400">Output varies with liquidity</span>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded text-[10px] font-semibold">{labels.fLabel}</span>
              <p className="text-lg font-mono font-bold text-gray-900 mt-1">{halfDisplay}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                Bal: {amm.fTokenBalance !== undefined ? formatWad(amm.fTokenBalance) : "—"}
              </p>
            </div>
            <div>
              <span className="px-1.5 py-0.5 bg-violet-100 text-violet-700 rounded text-[10px] font-semibold">{labels.sfLabel}</span>
              <p className="text-lg font-mono font-bold text-gray-900 mt-1">{halfDisplay}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">
                Bal: {amm.sfTokenBalance !== undefined ? formatWad(amm.sfTokenBalance) : "—"}
              </p>
            </div>
          </div>
        )}
      </div>

      {insufficientBalance && (
        <p className="text-xs text-red-600 text-center mt-2">
          Insufficient {isSingleSide ? "USDC" : (isAusdc ? "aUSDC" : "USDC")} balance
        </p>
      )}

      <div className="mt-4">
        <TxButton
          onClick={handleMint}
          isPending={isPending}
          isConfirming={isConfirming}
          isConfirmed={isConfirmed}
          label={insufficientBalance
            ? `Insufficient ${isSingleSide ? "USDC" : (isAusdc ? "aUSDC" : "USDC")}`
            : isSingleSide
              ? (needsApproval ? `Approve & Get ${outLabel}` : `Get ${outLabel}`)
              : needsApproval
                ? (isAusdc ? "Approve & Mint (aUSDC)" : "Approve & Mint")
                : "Mint"
          }
          disabled={isSingleSide ? usdcCost === 0n || insufficientBalance : tokenAmount === 0n || insufficientBalance}
        />
      </div>
    </>
  );
}

// ─── (Legacy SwapPanel — kept for reference, not used) ───

function _SwapPanelLegacy({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const { toast } = useToast();
  const pool = amm.pool;
  const [amountIn, setAmountIn] = useState("");
  const [direction, setDirection] = useState<"fToSf" | "sfToF">("fToSf");
  const [step, setStep] = useState<"idle" | "approving" | "swapping">("idle");

  const isFTokenIn = direction === "fToSf";
  const tokenIn = isFTokenIn ? pool.fToken : pool.sfToken;
  const inLabel = isFTokenIn ? labels.fLabel : labels.sfLabel;
  const outLabel = isFTokenIn ? labels.sfLabel : labels.fLabel;
  const inBalance = isFTokenIn ? amm.fTokenBalance : amm.sfTokenBalance;
  const outBalance = isFTokenIn ? amm.sfTokenBalance : amm.fTokenBalance;

  const parsedAmount = (() => {
    try { return parseUnits(amountIn || "0", 18); } catch { return 0n; }
  })();

  const allowance = isFTokenIn ? amm.fTokenPoolAllowance : amm.sfTokenPoolAllowance;
  const needsApproval = allowance === undefined || parsedAmount > allowance;
  const insufficientBalance = inBalance !== undefined && parsedAmount > 0n && parsedAmount > inBalance;

  useEffect(() => {
    if (amm.isApproveConfirmed && step === "approving") {
      toast(`${inLabel} approved!`, "success");
      amm.refetchAll();
      setStep("swapping");
      amm.resetApprove();
      if (parsedAmount > 0n) amm.swap(tokenIn, parsedAmount, 0n);
    }
  }, [amm.isApproveConfirmed]);

  useEffect(() => {
    if (amm.isSwapConfirmed) {
      toast("Swap completed!", "success");
      amm.resetSwap();
      amm.refetchAll();
      setAmountIn("");
      setStep("idle");
    }
  }, [amm.isSwapConfirmed]);

  function handleSwap() {
    if (parsedAmount === 0n) return;
    if (needsApproval) {
      setStep("approving");
      if (isFTokenIn) amm.approveFTokenForPool(parsedAmount);
      else amm.approveSfTokenForPool(parsedAmount);
    } else {
      setStep("swapping");
      amm.swap(tokenIn, parsedAmount, 0n);
    }
  }

  function toggleDirection() {
    setDirection((d) => (d === "fToSf" ? "sfToF" : "fToSf"));
    setAmountIn("");
    setStep("idle");
    amm.resetSwap();
    amm.resetApprove();
  }

  return (
    <>
      <TokenInput
        label={`Sell ${inLabel}`}
        balance={inBalance}
        value={amountIn}
        onChange={(v) => { setAmountIn(v); setStep("idle"); amm.resetSwap(); amm.resetApprove(); }}
        onMax={() => { if (inBalance) setAmountIn(formatUnits(inBalance, 18)); }}
      />

      {/* Swap Direction Toggle */}
      <div className="flex justify-center -my-2 relative z-10">
        <button
          onClick={toggleDirection}
          className="w-8 h-8 bg-white border border-gray-200 rounded-lg flex items-center justify-center shadow-sm hover:bg-gray-50 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" className="text-gray-400">
            <path d="M4 2v10M1 5l3-3 3 3M10 12V2M7 9l3 3 3-3" />
          </svg>
        </button>
      </div>

      <TokenInput
        label={`Buy ${outLabel}`}
        balance={outBalance}
        value={amountIn ? "~" + amountIn : ""}
        onChange={() => {}}
      />

      {/* Swap intent description */}
      <div className={`mt-3 p-3 rounded-lg text-xs ${
        isFTokenIn
          ? "bg-violet-50 border border-violet-200 text-violet-700"
          : "bg-emerald-50 border border-emerald-200 text-emerald-700"
      }`}>
        <p className="font-medium">
          {isFTokenIn
            ? `Selling ${labels.fLabel} (Long) → Buying ${labels.sfLabel} (Short)`
            : `Selling ${labels.sfLabel} (Short) → Buying ${labels.fLabel} (Long)`
          }
        </p>
        <p className="mt-0.5 opacity-80">
          {isFTokenIn
            ? `Bullish on USD — Betting that USD strengthens vs ${labels.symbol} at settlement`
            : `Bullish on ${labels.symbol} — Betting that ${labels.symbol} strengthens vs USD at settlement`
          }
        </p>
      </div>

      {insufficientBalance && (
        <p className="text-xs text-red-600 text-center mt-2">
          Insufficient {inLabel} balance
        </p>
      )}

      <div className="mt-4">
        <TxButton
          onClick={handleSwap}
          isPending={amm.isApproving || amm.isSwapping}
          isConfirming={amm.isApproveConfirming || amm.isSwapConfirming}
          isConfirmed={amm.isSwapConfirmed}
          label={insufficientBalance ? `Insufficient ${inLabel}` : needsApproval ? `Approve & Swap` : `Swap`}
          disabled={parsedAmount === 0n || insufficientBalance}
        />
      </div>
    </>
  );
}

// ─── Liquidity Panel (with Yield Space / USDC Pool sub-tabs) ───

function LiquidityPanel({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const [poolType, setPoolType] = useState<"yield" | "usdc">("usdc");
  const usdcPoolDeployed = amm.pool.fxPoolUsdc !== "0x0000000000000000000000000000000000000000";

  return (
    <>
      {/* Pool Type Tabs */}
      <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-0.5">
        <button
          onClick={() => setPoolType("usdc")}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${poolType === "usdc" ? "bg-blue-50 shadow-sm text-blue-700" : "text-gray-500"}`}
        >
          USDC Pool
        </button>
        <button
          onClick={() => setPoolType("yield")}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${poolType === "yield" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}
        >
          Forward Pool
        </button>
      </div>

      {poolType === "usdc"
        ? (usdcPoolDeployed
            ? <UsdcPoolLiquidity amm={amm} labels={labels} />
            : <div className="text-center py-6 text-sm text-gray-500">USDC Pool not deployed for this market.</div>
          )
        : <YieldSpaceLiquidity amm={amm} labels={labels} />
      }
    </>
  );
}

// ─── USDC Pool Liquidity (fToken + USDC) ───

function UsdcPoolLiquidity({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const { toast } = useToast();
  const [subMode, setSubMode] = useState<"add" | "remove">("add");
  const [fAmount, setFAmount] = useState("");
  const [uAmount, setUAmount] = useState("");
  const [removeAmount, setRemoveAmount] = useState("");
  const [step, setStep] = useState<"idle" | "approving-f" | "approving-u" | "executing">("idle");

  const parsedF = (() => { try { return parseUnits(fAmount || "0", 18); } catch { return 0n; } })();
  const parsedU = (() => { try { return parseUnits(uAmount || "0", 6); } catch { return 0n; } })();
  const parsedRemove = (() => { try { return parseUnits(removeAmount || "0", 18); } catch { return 0n; } })();

  const needsFApproval = amm.fTokenUsdcPoolAllowance === undefined || parsedF > amm.fTokenUsdcPoolAllowance;
  const needsUApproval = amm.usdcUsdcPoolAllowance === undefined || parsedU > amm.usdcUsdcPoolAllowance;

  // Approve flow: fToken → USDC → execute
  useEffect(() => {
    if (amm.isApproveConfirmed && step === "approving-f") {
      toast(`${labels.fLabel} approved!`, "success");
      amm.resetApprove();
      amm.refetchAll();
      if (needsUApproval) {
        setStep("approving-u");
        amm.approveUsdcForUsdcPool(parsedU);
      } else {
        setStep("executing");
        amm.usdcPoolAddLiquidity(parsedF, parsedU, 0n);
      }
    }
    if (amm.isApproveConfirmed && step === "approving-u") {
      toast("USDC approved!", "success");
      amm.resetApprove();
      amm.refetchAll();
      setStep("executing");
      amm.usdcPoolAddLiquidity(parsedF, parsedU, 0n);
    }
  }, [amm.isApproveConfirmed]);

  useEffect(() => {
    if (amm.isUsdcPoolAddLiqConfirmed) {
      toast("USDC Pool liquidity added!", "success");
      amm.resetUsdcPoolAddLiq();
      amm.refetchAll();
      setFAmount("");
      setUAmount("");
      setStep("idle");
    }
  }, [amm.isUsdcPoolAddLiqConfirmed]);

  useEffect(() => {
    if (amm.isUsdcPoolRemoveLiqConfirmed) {
      toast("USDC Pool liquidity removed!", "success");
      amm.resetUsdcPoolRemoveLiq();
      amm.refetchAll();
      setRemoveAmount("");
      setStep("idle");
    }
  }, [amm.isUsdcPoolRemoveLiqConfirmed]);

  function handleAdd() {
    if (parsedF === 0n || parsedU === 0n) return;
    if (needsFApproval) {
      setStep("approving-f");
      amm.approveFTokenForUsdcPool(parsedF);
    } else if (needsUApproval) {
      setStep("approving-u");
      amm.approveUsdcForUsdcPool(parsedU);
    } else {
      setStep("executing");
      amm.usdcPoolAddLiquidity(parsedF, parsedU, 0n);
    }
  }

  function handleRemove() {
    if (parsedRemove === 0n) return;
    setStep("executing");
    amm.usdcPoolRemoveLiquidity(parsedRemove, 0n, 0n);
  }

  // Reserves info
  const resFToken = amm.usdcPoolReserves?.[0];
  const resUSDC = amm.usdcPoolReserves?.[1];

  return (
    <>
      {/* Pool Info */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
        <p className="text-xs font-medium text-blue-700 mb-1">USDC Pool ({labels.fLabel} / USDC)</p>
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div>
            <span className="text-blue-500">{labels.fLabel}</span>
            <p className="font-mono font-semibold text-gray-900">{resFToken !== undefined ? formatWad(resFToken) : "—"}</p>
          </div>
          <div>
            <span className="text-blue-500">USDC</span>
            <p className="font-mono font-semibold text-gray-900">{resUSDC !== undefined ? formatUSDC(resUSDC) : "—"}</p>
          </div>
          <div>
            <span className="text-blue-500">Your LP</span>
            <p className="font-mono font-semibold text-gray-900">{amm.usdcPoolLpBalance !== undefined ? formatWad(amm.usdcPoolLpBalance) : "—"}</p>
          </div>
        </div>
      </div>

      {/* Add / Remove */}
      <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-0.5">
        <button
          onClick={() => setSubMode("add")}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${subMode === "add" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}
        >
          Add
        </button>
        <button
          onClick={() => setSubMode("remove")}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${subMode === "remove" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}
        >
          Remove
        </button>
      </div>

      {subMode === "add" ? (
        <>
          <TokenInput
            label={labels.fLabel}
            balance={amm.fTokenBalance}
            value={fAmount}
            onChange={(v) => { setFAmount(v); setStep("idle"); }}
            onMax={() => { if (amm.fTokenBalance) setFAmount(formatUnits(amm.fTokenBalance, 18)); }}
          />
          <div className="my-2" />
          <TokenInput
            label="USDC"
            balance={amm.usdcBalance}
            value={uAmount}
            onChange={(v) => { setUAmount(v); setStep("idle"); }}
            onMax={() => { if (amm.usdcBalance) setUAmount(formatUnits(amm.usdcBalance, 6)); }}
            decimals={6}
          />
          <div className="mt-3">
            <TxButton
              onClick={handleAdd}
              isPending={amm.isApproving || amm.isUsdcPoolAddingLiq}
              isConfirming={amm.isApproveConfirming || amm.isUsdcPoolAddLiqConfirming}
              isConfirmed={amm.isUsdcPoolAddLiqConfirmed}
              label={needsFApproval || needsUApproval ? "Approve & Add" : "Add Liquidity"}
              disabled={parsedF === 0n || parsedU === 0n}
            />
          </div>
        </>
      ) : (
        <>
          <TokenInput
            label="LP Tokens"
            balance={amm.usdcPoolLpBalance}
            value={removeAmount}
            onChange={(v) => { setRemoveAmount(v); setStep("idle"); amm.resetUsdcPoolRemoveLiq(); }}
            onMax={() => { if (amm.usdcPoolLpBalance) setRemoveAmount(formatUnits(amm.usdcPoolLpBalance, 18)); }}
          />
          {parsedRemove > 0n && resFToken && resUSDC && amm.usdcPoolTotalSupply && amm.usdcPoolTotalSupply > 0n && (
            <p className="text-xs text-gray-500 text-center mt-2">
              ~{formatWad(resFToken * parsedRemove / amm.usdcPoolTotalSupply)} {labels.fLabel}
              {" + "}
              ~{formatUSDC(resUSDC * parsedRemove / amm.usdcPoolTotalSupply)} USDC
            </p>
          )}
          <div className="mt-3">
            <TxButton
              onClick={handleRemove}
              isPending={amm.isUsdcPoolRemovingLiq}
              isConfirming={amm.isUsdcPoolRemoveLiqConfirming}
              isConfirmed={amm.isUsdcPoolRemoveLiqConfirmed}
              label="Remove Liquidity"
              disabled={parsedRemove === 0n}
            />
          </div>
        </>
      )}
    </>
  );
}

// ─── Yield Space Liquidity (fToken + sfToken) ───

function YieldSpaceLiquidity({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const { toast } = useToast();
  const [subMode, setSubMode] = useState<"add" | "remove">("add");
  const [addAmount, setAddAmount] = useState("");
  const [removeAmount, setRemoveAmount] = useState("");
  const [step, setStep] = useState<"idle" | "approving-f" | "approving-sf" | "executing">("idle");

  const parsedAdd = (() => { try { return parseUnits(addAmount || "0", 18); } catch { return 0n; } })();
  const parsedY = amm.reserves && amm.reserves[0] > 0n
    ? parsedAdd * amm.reserves[1] / amm.reserves[0]
    : parsedAdd;
  const parsedRemove = (() => { try { return parseUnits(removeAmount || "0", 18); } catch { return 0n; } })();

  const needsFApproval = amm.fTokenPoolAllowance === undefined || parsedAdd > amm.fTokenPoolAllowance;
  const needsSfApproval = amm.sfTokenPoolAllowance === undefined || parsedY > amm.sfTokenPoolAllowance;

  useEffect(() => {
    if (amm.isApproveConfirmed && step === "approving-f") {
      toast(`${labels.fLabel} approved!`, "success");
      amm.resetApprove();
      amm.refetchAll();
      if (needsSfApproval) {
        setStep("approving-sf");
        amm.approveSfTokenForPool(parsedY);
      } else {
        setStep("executing");
        amm.addLiquidity(parsedAdd, parsedY, 0n);
      }
    }
    if (amm.isApproveConfirmed && step === "approving-sf") {
      toast(`${labels.sfLabel} approved!`, "success");
      amm.resetApprove();
      amm.refetchAll();
      setStep("executing");
      amm.addLiquidity(parsedAdd, parsedY, 0n);
    }
  }, [amm.isApproveConfirmed]);

  useEffect(() => {
    if (amm.isAddLiqConfirmed) {
      toast("Liquidity added!", "success");
      amm.resetAddLiq();
      amm.refetchAll();
      setAddAmount("");
      setStep("idle");
    }
  }, [amm.isAddLiqConfirmed]);

  useEffect(() => {
    if (amm.isRemoveLiqConfirmed) {
      toast("Liquidity removed!", "success");
      amm.resetRemoveLiq();
      amm.refetchAll();
      setRemoveAmount("");
      setStep("idle");
    }
  }, [amm.isRemoveLiqConfirmed]);

  function handleAdd() {
    if (parsedAdd === 0n) return;
    if (needsFApproval) {
      setStep("approving-f");
      amm.approveFTokenForPool(parsedAdd);
    } else if (needsSfApproval) {
      setStep("approving-sf");
      amm.approveSfTokenForPool(parsedY);
    } else {
      setStep("executing");
      amm.addLiquidity(parsedAdd, parsedY, 0n);
    }
  }

  function handleRemove() {
    if (parsedRemove === 0n) return;
    setStep("executing");
    amm.removeLiquidity(parsedRemove, 0n, 0n);
  }

  return (
    <>
      {/* Sub-tabs */}
      <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-0.5">
        <button
          onClick={() => setSubMode("add")}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${subMode === "add" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}
        >
          Add
        </button>
        <button
          onClick={() => setSubMode("remove")}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${subMode === "remove" ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}
        >
          Remove
        </button>
      </div>

      {subMode === "add" ? (
        <>
          <TokenInput
            label={labels.fLabel}
            balance={amm.fTokenBalance}
            value={addAmount}
            onChange={(v) => { setAddAmount(v); setStep("idle"); }}
            onMax={() => { if (amm.fTokenBalance) setAddAmount(formatUnits(amm.fTokenBalance, 18)); }}
          />
          <div className="my-2" />
          <TokenInput
            label={labels.sfLabel}
            balance={amm.sfTokenBalance}
            value={parsedAdd > 0n ? formatUnits(parsedY, 18) : ""}
            onChange={() => {}}
          />
          <p className="text-xs text-gray-400 text-center mt-2">
            LP Balance: {amm.lpBalance !== undefined ? formatWad(amm.lpBalance) : "—"}
          </p>
          <div className="mt-3">
            <TxButton
              onClick={handleAdd}
              isPending={amm.isApproving || amm.isAddingLiq}
              isConfirming={amm.isApproveConfirming || amm.isAddLiqConfirming}
              isConfirmed={amm.isAddLiqConfirmed}
              label={needsFApproval || needsSfApproval ? "Approve & Add" : "Add Liquidity"}
              disabled={parsedAdd === 0n}
            />
          </div>
        </>
      ) : (
        <>
          <TokenInput
            label="LP Tokens"
            balance={amm.lpBalance}
            value={removeAmount}
            onChange={(v) => { setRemoveAmount(v); setStep("idle"); amm.resetRemoveLiq(); }}
            onMax={() => { if (amm.lpBalance) setRemoveAmount(formatUnits(amm.lpBalance, 18)); }}
          />
          {parsedRemove > 0n && amm.reserves && amm.totalSupply && amm.totalSupply > 0n && (
            <p className="text-xs text-gray-500 text-center mt-2">
              ~{formatWad(amm.reserves[0] * parsedRemove / amm.totalSupply)} {labels.fLabel}
              {" + "}
              ~{formatWad(amm.reserves[1] * parsedRemove / amm.totalSupply)} {labels.sfLabel}
            </p>
          )}
          <div className="mt-3">
            <TxButton
              onClick={handleRemove}
              isPending={amm.isRemovingLiq}
              isConfirming={amm.isRemoveLiqConfirming}
              isConfirmed={amm.isRemoveLiqConfirmed}
              label="Remove Liquidity"
              disabled={parsedRemove === 0n}
            />
          </div>
        </>
      )}
    </>
  );
}

// ─── Redeem Panel ───

function RedeemPanel({ amm, labels }: { amm: ReturnType<typeof useAMM>; labels: MarketLabels }) {
  const { toast } = useToast();
  const [tokenType, setTokenType] = useState<"fToken" | "sfToken">("fToken");
  const [amount, setAmount] = useState("");

  const isFToken = tokenType === "fToken";
  const balance = isFToken ? amm.fTokenBalance : amm.sfTokenBalance;
  const rate = isFToken ? amm.fTokenRedemptionRate : amm.sfTokenRedemptionRate;

  const parsedAmount = useMemo(() => {
    try { return parseUnits(amount || "0", 18); } catch { return 0n; }
  }, [amount]);

  const estimatedUsdc = useMemo(() => {
    if (!rate || parsedAmount === 0n) return 0n;
    return parsedAmount * rate / WAD;
  }, [parsedAmount, rate]);

  useEffect(() => {
    if (amm.isRedeemConfirmed) {
      toast("Tokens redeemed!", "success");
      amm.resetRedeem();
      amm.refetchAll();
      setAmount("");
    }
  }, [amm.isRedeemConfirmed]);

  function handleRedeem() {
    if (parsedAmount === 0n) return;
    if (isFToken) amm.redeemFToken(parsedAmount);
    else amm.redeemSfToken(parsedAmount);
  }

  // Not settled yet
  if (!amm.isSettled) {
    return (
      <div className="text-center py-8">
        <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center mx-auto mb-3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-amber-500">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>
        <p className="text-sm font-medium text-gray-900">Awaiting Settlement</p>
        <p className="text-xs text-gray-500 mt-1">
          Series must be settled before tokens can be redeemed.
          Settlement happens automatically via CRE after maturity.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Redemption Rates */}
      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mb-4">
        <p className="text-xs font-medium text-emerald-700 mb-2">Redemption Rates</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-emerald-600">{labels.fLabel}</p>
            <p className="text-sm font-mono font-semibold text-gray-900">
              {amm.fTokenRedemptionRate !== undefined
                ? Number(formatUnits(amm.fTokenRedemptionRate, 6)).toFixed(4)
                : "—"}{" "}
              <span className="text-xs text-gray-400">USDC</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-emerald-600">{labels.sfLabel}</p>
            <p className="text-sm font-mono font-semibold text-gray-900">
              {amm.sfTokenRedemptionRate !== undefined
                ? Number(formatUnits(amm.sfTokenRedemptionRate, 6)).toFixed(4)
                : "—"}{" "}
              <span className="text-xs text-gray-400">USDC</span>
            </p>
          </div>
        </div>
      </div>

      {/* Token Type Selector */}
      <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-0.5">
        <button
          onClick={() => { setTokenType("fToken"); setAmount(""); }}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${
            isFToken ? "bg-white shadow-sm text-gray-900" : "text-gray-500"
          }`}
        >
          {labels.fLabel} (Long)
        </button>
        <button
          onClick={() => { setTokenType("sfToken"); setAmount(""); }}
          className={`flex-1 py-1.5 rounded-md text-xs font-medium ${
            !isFToken ? "bg-white shadow-sm text-gray-900" : "text-gray-500"
          }`}
        >
          {labels.sfLabel} (Short)
        </button>
      </div>

      <TokenInput
        label={`Redeem ${isFToken ? labels.fLabel : labels.sfLabel}`}
        balance={balance}
        value={amount}
        onChange={setAmount}
        onMax={() => { if (balance) setAmount(formatUnits(balance, 18)); }}
      />

      {parsedAmount > 0n && (
        <p className="text-xs text-center text-gray-500 my-2">
          You will receive ~{formatUSDC(estimatedUsdc)} mUSDC
        </p>
      )}

      <div className="mt-4">
        <TxButton
          onClick={handleRedeem}
          isPending={amm.isRedeeming}
          isConfirming={amm.isRedeemConfirming}
          isConfirmed={amm.isRedeemConfirmed}
          label="Redeem"
          disabled={parsedAmount === 0n}
        />
      </div>
    </>
  );
}
