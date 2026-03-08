import { keccak256, toBytes } from "viem";

export const MARKETS = {
  "USD/KRW": {
    id: keccak256(toBytes("USD/KRW")),
    label: "USD/KRW",
    symbol: "₩",
    icon: "🇰🇷",
    decimals: 2,
  },
  "USD/JPY": {
    id: keccak256(toBytes("USD/JPY")),
    label: "USD/JPY",
    symbol: "¥",
    icon: "🇯🇵",
    decimals: 2,
  },
  "EUR/USD": {
    id: keccak256(toBytes("EUR/USD")),
    label: "EUR/USD",
    symbol: "€",
    icon: "🇪🇺",
    decimals: 4,
  },
  "SAMSUNG/USD": {
    id: keccak256(toBytes("SAMSUNG/USD")),
    label: "SAMSUNG/USD",
    symbol: "$",
    icon: "📱",
    logo: "/logo-samsung.svg",
    decimals: 2,
  },
  "GOOGLE/USD": {
    id: keccak256(toBytes("GOOGLE/USD")),
    label: "GOOGLE/USD",
    symbol: "$",
    icon: "🔍",
    logo: "/logo-google.svg",
    decimals: 2,
  },
} as const;

export type MarketKey = keyof typeof MARKETS;

export const USDC_DECIMALS = 6;
export const RATE_DECIMALS = 18;

// Minimum maturity in seconds (contract enforces 5 minutes = 300s)
// Use 6 minutes to account for tx pending time
export const MIN_MATURITY_SECONDS = 360;
