"use client";

import Link from "next/link";
import { AnnouncementBar } from "@/components/shared/AnnouncementBar";
import { motion } from "framer-motion";

const TICKER_RATES = [
  { pair: "USD/KRW", rate: "1,478.50", change: "+0.85%", positive: true },
  { pair: "USD/JPY", rate: "156.32", change: "-0.12%", positive: false },
  { pair: "EUR/USD", rate: "1.0842", change: "+0.34%", positive: true },
  { pair: "SAMSUNG", rate: "$52.80", change: "+1.24%", positive: true },
  { pair: "GOOGLE", rate: "$178.25", change: "-0.45%", positive: false },
];

const STATS = [
  { label: "Markets", value: "5" },
  { label: "Chains", value: "2" },
  { label: "Settlement", value: "CRE" },
  { label: "Collateral", value: "100%" },
];

export default function LandingPage() {
  return (
    <div className="w-screen relative left-1/2 right-1/2 -mx-[50vw] -my-8 bg-[#0A0A0A] min-h-screen text-white overflow-hidden font-sans flex flex-col">
      <AnnouncementBar />

      {/* Hero Section */}
      <main className="relative pt-24 pb-32 sm:pt-32 sm:pb-40">
        {/* Radial gradient background */}
        <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80 pointer-events-none" aria-hidden="true">
          <div
            className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-amber-700 to-amber-900 opacity-20 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"
            style={{
              clipPath:
                "polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)",
              background: "radial-gradient(circle at center, rgba(217,119,6,0.2) 0%, rgba(0,0,0,0) 70%)"
            }}
          />
        </div>

        {/* Actual glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-amber-500/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex justify-center mb-8"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-sm text-amber-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              Live on Base Sepolia & HyperEVM Testnet
            </div>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="text-5xl md:text-7xl font-bold tracking-tight mb-6"
          >
            On-Chain Forwards
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500">
              Redefined
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="text-lg md:text-xl text-gray-400 mb-10 max-w-2xl mx-auto"
          >
            Lock any rate. Define your execution date.
            <br className="hidden sm:block" />
            <span className="text-gray-300">FX, Equities, and more — tokenized, fully collateralized, auto-settled by Chainlink.</span>
          </motion.p>

          {/* Tokenization Visual */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
            className="mb-10 max-w-xl mx-auto"
          >
            <div className="relative rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm p-5 sm:p-6">
              <div className="text-[10px] font-semibold text-gray-500 uppercase tracking-[0.2em] text-center mb-4">Every Forward → Tradeable Tokens</div>
              <div className="flex items-center justify-center gap-3 sm:gap-4">
                {/* fToken */}
                <div className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 sm:p-4 text-center">
                  <div className="font-mono font-bold text-emerald-400 text-lg">fToken</div>
                  <div className="text-[10px] text-emerald-400/60 font-medium mt-0.5">Long Forward</div>
                </div>

                <div className="text-gray-600 font-bold text-lg">+</div>

                {/* sfToken */}
                <div className="flex-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 sm:p-4 text-center">
                  <div className="font-mono font-bold text-amber-400 text-lg">sfToken</div>
                  <div className="text-[10px] text-amber-400/60 font-medium mt-0.5">Short Forward</div>
                </div>

                <div className="text-gray-600 font-bold text-lg">=</div>

                {/* ERC-20 */}
                <div className="flex-1 rounded-xl border border-white/20 bg-white/5 p-3 sm:p-4 text-center">
                  <div className="font-mono font-bold text-white text-lg">ERC-20</div>
                  <div className="text-[10px] text-gray-400 font-medium mt-0.5">Composable</div>
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-6"
          >
            <Link
              href="/trade"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white text-black font-semibold hover:bg-gray-100 transition-all hover:shadow-[0_0_30px_rgba(255,255,255,0.15)] flex items-center justify-center gap-2"
            >
              Launch App
              <span aria-hidden="true">&rarr;</span>
            </Link>
            <Link
              href="/docs"
              className="w-full sm:w-auto px-8 py-3.5 rounded-full border border-gray-700 text-gray-300 font-semibold hover:bg-white/5 hover:border-gray-500 transition-all"
            >
              Read Docs
            </Link>
          </motion.div>

          {/* Stats Bar */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.35 }}
            className="flex justify-center gap-8 sm:gap-12 mb-20"
          >
            {STATS.map((stat) => (
              <div key={stat.label} className="text-center">
                <p className="text-2xl sm:text-3xl font-bold text-white">{stat.value}</p>
                <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">{stat.label}</p>
              </div>
            ))}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="relative mx-auto max-w-5xl"
            style={{ perspective: "1000px" }}
          >
            <motion.div
              animate={{
                y: [0, -10, 0],
                rotateX: [2, 3, 2],
              }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut"
              }}
              className="relative rounded-2xl bg-black border border-white/10 p-1.5 ring-1 ring-white/10 shadow-2xl overflow-hidden"
              style={{ transformOrigin: "bottom" }}
            >
              {/* Dark mode CSS mockup */}
              <div className="bg-[#050505] rounded-[12px] border border-white/10 overflow-hidden relative shadow-2xl">
                {/* Background Grid */}
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808008_1px,transparent_1px),linear-gradient(to_bottom,#80808008_1px,transparent_1px)] bg-[size:24px_24px]" />

                {/* Mock Header with Ticker */}
                <div className="h-10 border-b border-white/5 flex items-center px-4 justify-between bg-black/60 backdrop-blur-md relative z-10">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                    <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500/60" />
                  </div>
                  <div className="flex gap-5 text-[10px] font-mono">
                    {TICKER_RATES.slice(0, 3).map((t) => (
                      <span key={t.pair} className="flex items-center gap-1.5">
                        <span className="text-gray-500">{t.pair}</span>
                        <span className="text-white">{t.rate}</span>
                        <span className={t.positive ? "text-emerald-400" : "text-red-400"}>{t.change}</span>
                      </span>
                    ))}
                  </div>
                  <div className="w-12" />
                </div>

                {/* Mock Content */}
                <div className="p-4 sm:p-6 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 relative z-10">

                  {/* Chart Area */}
                  <div className="lg:col-span-8 bg-black/40 border border-white/5 rounded-xl p-5 sm:p-6 backdrop-blur-xl flex flex-col justify-between">
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <div className="text-gray-500 text-[10px] font-medium mb-1 tracking-wider uppercase">Spot Rate</div>
                        <div className="text-3xl sm:text-4xl font-light text-white tracking-tight">
                          <span className="text-gray-500 text-lg mr-1">&#8361;</span>1,478<span className="text-gray-500">.50</span>
                        </div>
                      </div>
                      <div className="text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full text-xs font-bold tracking-wide">
                        +0.85%
                      </div>
                    </div>

                    <div className="h-40 sm:h-48 relative w-full mt-auto">
                      <svg className="absolute inset-0 w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 100">
                        <defs>
                          <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="rgba(217,119,6,0.2)" />
                            <stop offset="50%" stopColor="rgba(217,119,6,0.8)" />
                            <stop offset="100%" stopColor="rgba(217,119,6,1)" />
                          </linearGradient>
                          <linearGradient id="fillGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="rgba(217,119,6,0.15)" />
                            <stop offset="100%" stopColor="rgba(217,119,6,0)" />
                          </linearGradient>
                          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                            <feGaussianBlur stdDeviation="3" result="blur" />
                            <feComposite in="SourceGraphic" in2="blur" operator="over" />
                          </filter>
                        </defs>

                        <motion.path
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 1, delay: 1 }}
                          d="M0,85 L10,75 L20,95 L30,55 L40,70 L50,40 L60,45 L70,25 L80,45 L90,15 L96,30 L96,100 L0,100 Z" fill="url(#fillGrad)" stroke="none"
                        />

                        <motion.path
                          initial={{ pathLength: 0, opacity: 0 }}
                          animate={{ pathLength: 1, opacity: 1 }}
                          transition={{ duration: 2, delay: 0.5, ease: "easeInOut" }}
                          d="M0,85 L10,75 L20,95 L30,55 L40,70 L50,40 L60,45 L70,25 L80,45 L90,15 L96,30" fill="none" stroke="url(#lineGrad)" strokeWidth="2" vectorEffect="non-scaling-stroke" filter="url(#glow)"
                        />

                        {/* Current price indicator */}
                        <motion.circle
                          initial={{ scale: 0, opacity: 0 }}
                          animate={{ scale: [1, 1.4, 1], opacity: 1 }}
                          transition={{ duration: 2, delay: 2.5, repeat: Infinity }}
                          cx="96" cy="30" r="1.5" fill="#f59e0b" filter="url(#glow)"
                        />
                        <motion.line
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 1, delay: 2.5 }}
                          x1="0" y1="30" x2="96" y2="30" stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke"
                        />

                        {/* Target Price Line */}
                        <motion.line
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 1.5, delay: 3.5, ease: "easeOut" }}
                          x1="0" y1="16" x2="96" y2="16" stroke="#10b981" strokeWidth="0.5" strokeDasharray="2 2" vectorEffect="non-scaling-stroke"
                        />
                      </svg>

                      {/* Target Text */}
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.5, delay: 5.0 }}
                        className="absolute right-[4%] top-[16%] -translate-y-full pb-1 text-emerald-400 font-mono font-black text-xl md:text-2xl drop-shadow-[0_0_12px_rgba(16,185,129,0.8)] tracking-tight pointer-events-none"
                        style={{ textShadow: "0 0 16px rgba(16,185,129,1)" }}
                      >
                        TARGET &#8361;1,520.00
                      </motion.div>
                    </div>
                  </div>

                  {/* Order Entry Panel */}
                  <div className="lg:col-span-4 flex flex-col gap-4">
                    <div className="bg-black/40 border border-white/5 rounded-xl p-5 sm:p-6 backdrop-blur-xl flex-1">
                      <div className="text-[10px] font-semibold text-gray-400 mb-5 tracking-widest uppercase">Create Offer</div>

                      <div className="flex gap-2 mb-5">
                        <div className="flex-1 bg-emerald-500/10 text-emerald-400 text-center py-2 rounded-lg text-xs border border-emerald-500/20 font-bold tracking-wide">Long</div>
                        <div className="flex-1 bg-white/5 text-gray-500 text-center py-2 rounded-lg text-xs border border-white/5 font-medium hover:bg-white/10 transition-colors">Short</div>
                      </div>

                      <div className="space-y-2.5 mb-5">
                        <div className="bg-white/[0.03] border border-white/5 rounded-lg p-3 flex justify-between items-center">
                          <span className="text-gray-600 text-[10px] font-medium uppercase tracking-wider">Notional</span>
                          <span className="text-white font-mono text-sm">100,000 <span className="text-gray-600">USDC</span></span>
                        </div>
                        <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-3 flex justify-between items-center relative overflow-hidden">
                          <span className="text-emerald-500 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Target Rate
                          </span>
                          <span className="text-white font-mono text-sm flex items-center">
                            1,520.00
                            <motion.span
                              animate={{ opacity: [1, 0, 1] }}
                              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                              className="w-1 h-3.5 bg-emerald-500 ml-1 inline-block"
                            />
                            <span className="text-gray-600 ml-1.5">&#8361;</span>
                          </span>
                        </div>
                        <div className="bg-white/[0.03] border border-white/5 rounded-lg p-3 flex justify-between items-center">
                          <span className="text-gray-600 text-[10px] font-medium uppercase tracking-wider">Maturity</span>
                          <span className="text-emerald-400 font-mono text-sm">30 Days</span>
                        </div>
                      </div>

                      <button className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold py-3 rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.15)] hover:shadow-[0_0_30px_rgba(16,185,129,0.3)] hover:scale-[1.02] transition-all active:scale-[0.98] text-sm flex items-center justify-center gap-2">
                        Lock in Target Rate
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            </motion.div>

            {/* Reflection glow under mockup */}
            <div className="absolute -inset-x-20 -bottom-20 z-[-1] h-40 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A] to-amber-500/10 blur-2xl" />
          </motion.div>
        </div>
      </main>

      {/* Live Ticker */}
      <div className="border-y border-white/5 bg-black/40 backdrop-blur-sm py-4 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex justify-center items-center gap-8 sm:gap-16">
            {TICKER_RATES.map((t) => (
              <div key={t.pair} className="flex items-center gap-3 text-sm">
                <span className="text-gray-500 font-medium">{t.pair}</span>
                <span className="text-white font-mono">{t.rate}</span>
                <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${t.positive ? "text-emerald-400 bg-emerald-500/10" : "text-red-400 bg-red-500/10"}`}>
                  {t.change}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Logo Bar */}
      <div className="bg-[#0A0A0A] py-16 flex-1 flex flex-col justify-center">
        <div className="max-w-7xl mx-auto px-6 text-center w-full">
          <p className="text-xs font-medium text-gray-600 mb-8 uppercase tracking-[0.2em]">Powered By</p>
          <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-60 hover:opacity-90 transition-all duration-500">
            {/* Chainlink */}
            <div className="text-lg font-bold flex items-center gap-3 text-gray-300">
              <img src="/logo-chainlink.svg" alt="Chainlink" width={28} height={28} className="brightness-0 invert opacity-70" />
              Chainlink
            </div>
            {/* Hyperliquid */}
            <div className="text-lg font-bold flex items-center gap-3 text-gray-300">
              <img src="/logo-hyperliquid.svg" alt="Hyperliquid" width={30} height={30} className="rounded-lg" />
              Hyperliquid
            </div>
            {/* Base */}
            <div className="text-lg font-bold flex items-center gap-3 text-gray-300">
              <img src="/logo-base.svg" alt="Base" width={28} height={28} />
              Base
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <section id="features" className="bg-[#0A0A0A] py-24 relative z-10 flex-none pb-32">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16 md:mb-20">
            <motion.h2
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
              className="text-4xl md:text-5xl font-bold mb-5 tracking-tight"
            >
              The Next Evolution of
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-500"> DeFi FX</span>
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="text-gray-400 text-lg max-w-2xl mx-auto"
            >
              Settle global currencies on-chain with zero counterparty risk.
            </motion.p>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                title: "Tokenized Forwards",
                desc: "Every forward becomes tradeable ERC-20 tokens — fToken (long) and sfToken (short). Swap, LP, and compose them across DeFi.",
                color: "amber",
                icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
              },
              {
                title: "Earn Real Yield",
                desc: "Provide liquidity to FX forward pools. Earn swap fees from traders hedging FX exposure.",
                color: "emerald",
                icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
              },
              {
                title: "Auto Settlement via CRE",
                desc: "Chainlink CRE (Runtime Environment) auto-settles every forward at maturity. No manual intervention — DON consensus delivers the settlement rate on-chain.",
                color: "blue",
                icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
                markets: ["USD/KRW", "USD/JPY", "EUR/USD", "SAMSUNG", "GOOGLE"],
              },
            ].map((feature, i) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className={`p-8 rounded-2xl bg-white/[0.02] border border-white/5 hover:bg-white/[0.04] hover:border-${feature.color}-500/20 transition-all duration-300 group`}
              >
                <div className={`w-12 h-12 rounded-xl bg-${feature.color}-500/10 border border-${feature.color}-500/20 flex items-center justify-center mb-6`}>
                  <svg className={`w-6 h-6 text-${feature.color}-400`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={feature.icon} />
                  </svg>
                </div>
                <h3 className="text-xl font-bold mb-3 text-white">{feature.title}</h3>
                <p className="text-gray-400 text-sm leading-relaxed">
                  {feature.desc}
                </p>
                {"markets" in feature && feature.markets && (
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {feature.markets.map((m: string) => (
                      <span key={m} className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-mono font-semibold">
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
