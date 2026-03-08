"use client";

import { useState, useEffect } from "react";
import { parseUnits } from "viem";
import { useAccount } from "wagmi";
import { useVault } from "@/hooks/useVault";
import { formatUSDC } from "@/lib/format";
import { TxButton } from "@/components/shared/TxButton";
import { TxStepper } from "@/components/shared/TxStepper";
import { useToast } from "@/components/shared/Toast";
import { USDC_DECIMALS } from "@/lib/constants";

export default function VaultPage() {
  const { isConnected } = useAccount();
  const vault = useVault();
  const { toast } = useToast();
  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const [approvedForDeposit, setApprovedForDeposit] = useState(false);

  // Auto-deposit after approve confirms
  useEffect(() => {
    if (vault.isApproveConfirmed && approvedForDeposit) {
      toast("USDC approved! Depositing...", "success");
      vault.refetchAll();
      const amt = (() => {
        try { return parseUnits(depositAmount || "0", USDC_DECIMALS); } catch { return 0n; }
      })();
      if (amt > 0n) {
        vault.deposit(amt);
      }
      setApprovedForDeposit(false);
    }
  }, [vault.isApproveConfirmed]);

  useEffect(() => {
    if (vault.isDepositConfirmed) {
      toast("Deposit confirmed!", "success");
      setApprovedForDeposit(false);
      vault.resetApprove();
      vault.resetDeposit();
      vault.refetchAll();
      setDepositAmount("");
    }
  }, [vault.isDepositConfirmed]);

  useEffect(() => {
    if (vault.isWithdrawConfirmed) {
      toast("Withdrawal confirmed!", "success");
      vault.resetWithdraw();
      vault.refetchAll();
      setWithdrawAmount("");
    }
  }, [vault.isWithdrawConfirmed]);

  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gray-500">
            <rect x="2" y="6" width="20" height="14" rx="2" />
            <path d="M2 10h20" />
            <circle cx="16" cy="15" r="2" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight mb-2">Vault</h1>
        <p className="text-gray-500 text-sm">Connect your wallet to manage funds.</p>
      </div>
    );
  }

  const depositBigInt = (() => {
    try {
      return parseUnits(depositAmount || "0", USDC_DECIMALS);
    } catch {
      return 0n;
    }
  })();

  const withdrawBigInt = (() => {
    try {
      return parseUnits(withdrawAmount || "0", USDC_DECIMALS);
    } catch {
      return 0n;
    }
  })();

  const needsApproval =
    !approvedForDeposit &&
    (vault.allowance === undefined || depositBigInt > vault.allowance);

  function handleDeposit() {
    if (needsApproval) {
      setApprovedForDeposit(true);
      vault.approve(depositBigInt);
    } else {
      vault.deposit(depositBigInt);
    }
  }

  function handleWithdraw() {
    vault.withdraw(withdrawBigInt);
  }

  // Stepper for deposit
  const depositSteps = needsApproval
    ? [
      {
        label: "Approve",
        status: vault.isApproveConfirmed
          ? "done" as const
          : vault.isApproving || vault.isApproveConfirming
            ? "active" as const
            : "pending" as const,
      },
      {
        label: "Deposit",
        status: vault.isDepositConfirmed
          ? "done" as const
          : vault.isDepositing || vault.isDepositConfirming
            ? "active" as const
            : "pending" as const,
      },
    ]
    : undefined;

  return (
    <div className="max-w-lg mx-auto">
      <h1 className="text-2xl font-bold tracking-tight mb-6">Vault</h1>

      {/* Balance Cards */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4 mb-8">
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Available</p>
          <p className="text-lg font-mono font-bold text-gray-900 tracking-tight">
            {vault.freeBalance !== undefined
              ? formatUSDC(vault.freeBalance)
              : "—"}
          </p>
          <p className="text-[10px] text-gray-400">USDC</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Locked</p>
          <p className="text-lg font-mono font-bold text-amber-600 tracking-tight">
            {vault.lockedBalance !== undefined
              ? formatUSDC(vault.lockedBalance)
              : "—"}
          </p>
          <p className="text-[10px] text-gray-400">USDC</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">Wallet</p>
          <p className="text-lg font-mono font-bold text-gray-700 tracking-tight">
            {vault.walletBalance !== undefined
              ? formatUSDC(vault.walletBalance)
              : "—"}
          </p>
          <p className="text-[10px] text-gray-400">USDC</p>
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex gap-1 mb-6 bg-gray-100/80 rounded-lg p-1">
        <button
          onClick={() => {
            setMode("deposit");
            setApprovedForDeposit(false);
            vault.resetDeposit();
            vault.resetApprove();
          }}
          className={`flex-1 py-2 rounded-md text-sm font-medium transition-all duration-200 ${mode === "deposit"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
            }`}
        >
          Deposit
        </button>
        <button
          onClick={() => {
            setMode("withdraw");
            vault.resetWithdraw();
          }}
          className={`flex-1 py-2 rounded-md text-sm font-medium transition-all duration-200 ${mode === "withdraw"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
            }`}
        >
          Withdraw
        </button>
      </div>

      {/* Deposit Form */}
      {mode === "deposit" && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
          {depositSteps && <TxStepper steps={depositSteps} />}

          <label className="block text-sm text-gray-600 mb-2">
            Deposit Amount (USDC)
          </label>
          <div className="relative mb-4">
            <input
              type="number"
              value={depositAmount}
              onChange={(e) => {
                setDepositAmount(e.target.value);
                setApprovedForDeposit(false);
                vault.resetDeposit();
                vault.resetApprove();
              }}
              placeholder="0.00"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-mono text-lg focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
            />
            <button
              onClick={() => {
                if (vault.walletBalance !== undefined) {
                  setDepositAmount(
                    (Number(vault.walletBalance) / 1e6).toString()
                  );
                }
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 bg-gray-200 rounded text-xs text-gray-700 hover:bg-gray-300"
            >
              MAX
            </button>
          </div>

          <TxButton
            onClick={handleDeposit}
            isPending={vault.isApproving || vault.isDepositing}
            isConfirming={vault.isApproveConfirming || vault.isDepositConfirming}
            isConfirmed={vault.isDepositConfirmed}
            label={needsApproval ? "Approve & Deposit" : vault.isApproving || vault.isApproveConfirming ? "Approving..." : "Deposit"}
            disabled={depositBigInt === 0n}
          />
        </div>
      )}

      {/* Withdraw Form */}
      {mode === "withdraw" && (
        <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
          <label className="block text-sm text-gray-600 mb-2">
            Withdraw Amount (USDC)
          </label>
          <div className="relative mb-4">
            <input
              type="number"
              value={withdrawAmount}
              onChange={(e) => {
                setWithdrawAmount(e.target.value);
                vault.resetWithdraw();
              }}
              placeholder="0.00"
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 font-mono text-lg focus:outline-none focus:border-blue-500 focus:bg-white transition-colors"
            />
            <button
              onClick={() => {
                if (vault.freeBalance !== undefined) {
                  setWithdrawAmount(
                    (Number(vault.freeBalance) / 1e6).toString()
                  );
                }
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 bg-gray-200 rounded text-xs text-gray-700 hover:bg-gray-300"
            >
              MAX
            </button>
          </div>

          <TxButton
            onClick={handleWithdraw}
            isPending={vault.isWithdrawing}
            isConfirming={vault.isWithdrawConfirming}
            isConfirmed={vault.isWithdrawConfirmed}
            label="Withdraw"
            disabled={
              withdrawBigInt === 0n ||
              (vault.freeBalance !== undefined &&
                withdrawBigInt > vault.freeBalance)
            }
          />

          {vault.freeBalance !== undefined &&
            withdrawBigInt > vault.freeBalance && (
              <p className="mt-2 text-xs text-red-700">
                Insufficient free balance
              </p>
            )}
        </div>
      )}
    </div>
  );
}
