"use client";

import { usePathname } from "next/navigation";
import { useContracts } from "@/lib/contracts";
import { useChainId } from "wagmi";
import { baseSepolia } from "wagmi/chains";

export function Footer() {
  const pathname = usePathname();
  const contracts = useContracts();
  const chainId = useChainId();
  const isBase = chainId === baseSepolia.id;
  const explorerBase = isBase
    ? "https://base-sepolia.blockscout.com/address/"
    : "https://testnet.purrsec.com/address/";
  const chainLabel = isBase ? "Base Sepolia" : "HyperEVM Testnet";

  const CONTRACTS = {
    Vault: contracts.vault,
    Forward: contracts.forward,
    Marketplace: contracts.marketplace,
  };

  if (pathname === "/") return null;

  return (
    <footer className="border-t border-gray-200/80 mt-auto py-8 px-4 bg-gray-50/50">
      <div className="max-w-7xl mx-auto">
        <div className="grid md:grid-cols-3 gap-8 mb-6">
          {/* Brand */}
          <div>
            <p className="font-bold text-gray-900 mb-2 tracking-tight">
              Forward<span className="text-amber-500">X</span>
            </p>
            <p className="text-xs text-gray-500 leading-relaxed">
              On-chain FX Forward Exchange on Base & HyperEVM.
              <br />
              Powered by Chainlink for automated settlement.
            </p>
          </div>

          {/* Contracts */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 mb-3 uppercase tracking-widest">
              Contracts ({chainLabel})
            </p>
            <div className="space-y-1.5">
              {Object.entries(CONTRACTS).map(([name, addr]) => (
                <a
                  key={name}
                  href={`${explorerBase}${addr}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs text-gray-500 hover:text-blue-500 transition-colors group"
                >
                  <span className="text-gray-400 group-hover:text-gray-600 transition-colors">{name}</span>
                  <span className="font-mono text-gray-500 group-hover:text-blue-500 transition-colors">
                    {addr.slice(0, 6)}...{addr.slice(-4)}
                  </span>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-0 group-hover:opacity-100 transition-opacity text-blue-400">
                    <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
                    <polyline points="15 3 21 3 21 9" />
                    <line x1="10" y1="14" x2="21" y2="3" />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {/* Links */}
          <div>
            <p className="text-[10px] font-semibold text-gray-400 mb-3 uppercase tracking-widest">
              Links
            </p>
            <div className="space-y-1.5">
              {[
                { href: "https://github.com", label: "GitHub Repository" },
                { href: "https://chain.link/hackathon", label: "Chainlink Convergence Hackathon" },
                { href: "https://docs.chain.link/cre", label: "Chainlink CRE Docs" },
              ].map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-xs text-gray-500 hover:text-blue-500 transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Feedback Banner */}
        <div className="border border-blue-200/60 bg-blue-50/40 rounded-xl p-5 mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-blue-600">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900">Got feedback or questions?</p>
              <p className="text-xs text-gray-500">Bug reports, feature requests, partnership inquiries — all welcome.</p>
            </div>
          </div>
          <a
            href="mailto:hypurrquant.hik@gmail.com?subject=ForwardX%20Feedback"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-all hover:shadow-md active:scale-[0.98] flex-shrink-0"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
              <polyline points="22,6 12,13 2,6" />
            </svg>
            Send Feedback
          </a>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-gray-200/80 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-[11px] text-gray-400">
            Built for Chainlink Convergence Hackathon 2025
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
            <span>Powered by</span>
            <span className="font-medium text-blue-500">Chainlink</span>
            <span className="text-gray-300">|</span>
            <span className="font-medium text-emerald-500">Hyperliquid</span>
            <span className="text-gray-300">|</span>
            <span className="font-medium text-blue-500">Base</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
