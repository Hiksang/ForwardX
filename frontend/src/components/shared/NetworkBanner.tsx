"use client";

import { useAccount, useSwitchChain } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { supportedChainIds } from "@/lib/chains";

export function NetworkBanner() {
  const { isConnected, chainId } = useAccount();
  const { switchChain } = useSwitchChain();

  if (!isConnected || (chainId && supportedChainIds.includes(chainId))) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-center">
      <div className="flex items-center justify-center gap-3 text-sm">
        <span className="text-amber-800">
          Unsupported network. Please switch to Base Sepolia or HyperEVM Testnet.
        </span>
        <button
          onClick={() => switchChain({ chainId: baseSepolia.id })}
          className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-500 transition-colors"
        >
          Switch to Base Sepolia
        </button>
      </div>
    </div>
  );
}
