"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { shortenAddress } from "@/lib/format";

function getConnectorLabel(id: string, name: string) {
  if (id === "coinbaseWalletSDK") return "Base Smart Wallet";
  if (id === "walletConnect") return "WalletConnect";
  return name;
}

function getConnectorDescription(id: string) {
  if (id === "coinbaseWalletSDK") return "Passkey sign-in, no extension needed";
  if (id === "walletConnect") return "Scan QR with any mobile wallet";
  return "Browser extension";
}

function getConnectorBadge(id: string): string | null {
  if (id === "coinbaseWalletSDK") return "Recommended";
  return null;
}

const CONNECTOR_ICONS: Record<string, string> = {
  coinbaseWalletSDK:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' rx='10' fill='%230052FF'/%3E%3Ccircle cx='24' cy='24' r='14' fill='white'/%3E%3Crect x='18' y='18' width='12' height='12' rx='2' fill='%230052FF'/%3E%3C/svg%3E",
  walletConnect:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' rx='10' fill='%233B99FC'/%3E%3Cpath d='M14.5 19.5c5.2-5.2 13.8-5.2 19 0l.6.6c.3.3.3.7 0 .9l-2 2c-.1.1-.4.1-.5 0l-.9-.9c-3.7-3.6-9.6-3.6-13.3 0l-.9.9c-.1.1-.4.1-.5 0l-2-2c-.3-.3-.3-.7 0-.9l.5-.6zm23.5 4.4l1.8 1.8c.3.3.3.7 0 .9l-8 8c-.3.3-.7.3-.9 0l-5.7-5.7c-.1-.1-.2-.1-.2 0l-5.7 5.7c-.3.3-.7.3-.9 0l-8-8c-.3-.3-.3-.7 0-.9l1.8-1.8c.3-.3.7-.3.9 0l5.7 5.7c.1.1.2.1.2 0l5.7-5.7c.3-.3.7-.3.9 0l5.7 5.7c.1.1.2.1.2 0l5.7-5.7c.3-.2.7-.2.9 0z' fill='white'/%3E%3C/svg%3E",
};

export function ConnectButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const [showModal, setShowModal] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-colors"
        disabled
      >
        Connect
      </button>
    );
  }

  if (isConnected && address) {
    return (
      <div className="flex items-center rounded-lg border border-gray-200 overflow-hidden bg-white">
        <button
          onClick={() => {
            navigator.clipboard.writeText(address);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          title="Copy address"
          className="px-3 py-1.5 text-sm font-mono hover:bg-gray-50 transition-colors cursor-pointer flex items-center gap-1.5 text-gray-700"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          {shortenAddress(address)}
          {copied ? (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-emerald-500">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-30">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
            </svg>
          )}
        </button>
        <button
          onClick={() => disconnect()}
          className="px-2.5 py-1.5 text-gray-400 text-xs hover:bg-red-50 hover:text-red-500 transition-colors border-l border-gray-200"
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
        </button>
      </div>
    );
  }

  // Sort connectors: Coinbase Wallet first, WalletConnect second; hide generic "Injected"
  const sortedConnectors = [...connectors]
    .filter((c) => c.id !== "injected")
    .sort((a, b) => {
      if (a.id === "coinbaseWalletSDK") return -1;
      if (b.id === "coinbaseWalletSDK") return 1;
      if (a.id === "walletConnect") return -1;
      if (b.id === "walletConnect") return 1;
      return 0;
    });

  const modal = showModal
    ? createPortal(
        <>
          <div
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm animate-fade-in"
            onClick={() => setShowModal(false)}
          />
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 pointer-events-none">
            <div
              className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl pointer-events-auto animate-scale-fade-in border border-gray-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-semibold text-gray-900">Connect Wallet</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-xs text-gray-500 mb-4">
                Choose a wallet to connect to ForwardX
              </p>

              <div className="space-y-2">
                {sortedConnectors.map((connector) => {
                  const isBase = connector.id === "coinbaseWalletSDK";
                  const isWC = connector.id === "walletConnect";
                  const badge = getConnectorBadge(connector.id);
                  return (
                    <button
                      key={connector.uid}
                      onClick={() => {
                        connect({ connector });
                        setShowModal(false);
                      }}
                      disabled={isPending}
                      className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl transition-all duration-150 disabled:opacity-50 hover:scale-[1.01] active:scale-[0.99] ${
                        isBase
                          ? "bg-blue-50 border border-blue-200/60 hover:bg-blue-100/70 hover:border-blue-300"
                          : isWC
                            ? "bg-purple-50 border border-purple-200/60 hover:bg-purple-100/70 hover:border-purple-300"
                            : "bg-gray-50 border border-gray-200 hover:bg-gray-100"
                      }`}
                    >
                      {(connector.icon || CONNECTOR_ICONS[connector.id]) ? (
                        <img
                          src={connector.icon || CONNECTOR_ICONS[connector.id]}
                          alt=""
                          className="w-9 h-9 rounded-xl"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-gray-200 text-gray-700 text-sm font-bold">
                          {connector.name[0]}
                        </div>
                      )}
                      <div className="text-left flex-1">
                        <p className="text-sm font-semibold text-gray-900">
                          {getConnectorLabel(connector.id, connector.name)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {getConnectorDescription(connector.id)}
                        </p>
                      </div>
                      {badge && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-600 text-[10px] font-semibold">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {error && (
                <p className="mt-3 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">
                  {error.message.includes("rejected")
                    ? "Connection rejected by user"
                    : error.message.slice(0, 120)}
                </p>
              )}
            </div>
          </div>
        </>,
        document.body
      )
    : null;

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-500 transition-all hover:shadow-md active:scale-[0.98]"
      >
        Connect
      </button>
      {modal}
    </>
  );
}
