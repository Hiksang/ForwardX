"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useSwitchChain } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { hyperEvmTestnet } from "@/lib/chains";
import { ConnectButton } from "@/components/shared/ConnectButton";

const APP_NAV_ITEMS = [
  { href: "/trade", label: "Trade" },
  { href: "/marketplace", label: "Market" },
  { href: "/pool", label: "Pool" },
  { href: "/yield", label: "Yield" },
  { href: "/positions", label: "Positions" },
  { href: "/balance", label: "Balance" },
  { href: "/faucet", label: "Faucet" },
];

const LANDING_NAV_ITEMS = [
  { href: "#features", label: "Features" },
  { href: "/docs", label: "Docs" },
  { href: "/blog", label: "Blog" },
];

const CHAINS = [
  { chain: baseSepolia, label: "Base Sepolia", color: "bg-blue-500", textColor: "text-blue-600" },
  { chain: hyperEvmTestnet, label: "HyperEVM", color: "bg-emerald-500", textColor: "text-emerald-600" },
];

function ChainSwitcher() {
  const { chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const current = CHAINS.find((c) => c.chain.id === chainId) ?? CHAINS[0];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-100 text-xs font-medium text-gray-600 hover:bg-gray-200 transition-colors"
      >
        <span className={`w-2 h-2 rounded-full ${current.color}`} />
        {current.label}
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className={`text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
          <path d="M2.5 4L5 6.5L7.5 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[160px] animate-slide-down">
          {CHAINS.map((c) => (
            <button
              key={c.chain.id}
              onClick={() => {
                switchChain({ chainId: c.chain.id });
                setOpen(false);
              }}
              className={`w-full flex items-center gap-2 px-3 py-2.5 text-xs hover:bg-gray-50 transition-colors ${
                c.chain.id === chainId ? "font-semibold text-gray-900" : "text-gray-600"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${c.color}`} />
              {c.label}
              {c.chain.id === chainId && (
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="ml-auto text-emerald-600">
                  <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isLandingPage = pathname === "/";

  const currentNavItems = isLandingPage ? LANDING_NAV_ITEMS : APP_NAV_ITEMS;

  const headerBgClass = isLandingPage
    ? "bg-[#0A0A0A]/80 border-white/10 backdrop-blur-xl"
    : "bg-white/80 border-gray-200 backdrop-blur-xl";

  const textColorClass = isLandingPage ? "text-gray-400 hover:text-white" : "text-gray-500 hover:text-gray-900";

  return (
    <header className={`border-b sticky top-0 z-50 transition-colors duration-300 ${headerBgClass}`}>
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between relative">
        <div className="flex items-center">
          <Link href="/" className={`text-lg font-bold tracking-tight ${isLandingPage ? 'text-white' : 'text-gray-900'}`}>
            Forward<span className="text-amber-500">X</span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="hidden md:flex absolute left-1/2 -translate-x-1/2 items-center">
          <div className={`flex items-center gap-1 ${!isLandingPage ? "bg-gray-100/80 rounded-lg p-1" : "gap-1"}`}>
            {currentNavItems.map((item) => {
              const isActive = !isLandingPage && pathname.startsWith(item.href);

              if (item.href.startsWith('#')) {
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    className={`text-sm font-medium transition-colors px-3 py-1.5 rounded-md ${textColorClass}`}
                  >
                    {item.label}
                  </a>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-medium transition-all duration-200 px-3 py-1.5 rounded-md ${
                    isActive
                      ? isLandingPage
                        ? "text-white"
                        : "bg-white text-gray-900 shadow-sm"
                      : textColorClass
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex items-center justify-end gap-2.5">
          {!isLandingPage && (
            <>
              <ChainSwitcher />
              <ConnectButton />
            </>
          )}

          {isLandingPage && (
            <Link
              href="/trade"
              className="hidden sm:flex items-center justify-center px-5 py-2 rounded-full bg-white text-black text-sm font-semibold hover:bg-gray-100 transition-all hover:shadow-lg"
            >
              Launch App
            </Link>
          )}

          {/* Mobile hamburger */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className={`md:hidden p-2 rounded-lg transition-colors ${isLandingPage ? 'text-gray-300 hover:bg-white/10' : 'text-gray-600 hover:bg-gray-100'}`}
            aria-label="Menu"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              {mobileOpen ? (
                <path d="M5 5L15 15M15 5L5 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              ) : (
                <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <nav className={`md:hidden border-t px-4 py-3 space-y-1 animate-slide-down ${isLandingPage ? 'bg-black/95 border-white/10 backdrop-blur-xl' : 'bg-white/95 border-gray-200 backdrop-blur-xl'}`}>
          {currentNavItems.map((item) => {
            const isActive = !isLandingPage && pathname.startsWith(item.href);

            if (item.href.startsWith('#')) {
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${textColorClass}`}
                >
                  {item.label}
                </a>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? isLandingPage ? "text-white bg-white/10" : "text-gray-900 bg-gray-100"
                    : textColorClass
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {isLandingPage && (
            <Link
              href="/trade"
              onClick={() => setMobileOpen(false)}
              className="block mt-4 px-3 py-2.5 rounded-lg text-sm font-medium text-center bg-white text-black"
            >
              Launch App
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
