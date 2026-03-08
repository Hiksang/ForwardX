import { http, createConfig, cookieStorage, createStorage } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { defineChain } from "viem";
import { coinbaseWallet, walletConnect, injected } from "wagmi/connectors";

export const hyperEvmTestnet = defineChain({
  id: 998,
  name: "HyperEVM Testnet",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc.hyperliquid-testnet.xyz/evm"] },
  },
  blockExplorers: {
    default: { name: "Purrsec", url: "https://testnet.purrsec.com" },
  },
  testnet: true,
});

export const supportedChains = [baseSepolia, hyperEvmTestnet] as const;
export const supportedChainIds = supportedChains.map((c) => c.id) as number[];

const wcProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

const connectors =
  typeof window === "undefined"
    ? // SSR: only include connectors that don't require browser APIs
      [
        coinbaseWallet({
          appName: "ForwardX",
          appLogoUrl: process.env.NEXT_PUBLIC_APP_LOGO_URL || undefined,
          preference: "smartWalletOnly",
        }),
        injected(),
      ]
    : [
        coinbaseWallet({
          appName: "ForwardX",
          appLogoUrl: process.env.NEXT_PUBLIC_APP_LOGO_URL || undefined,
          preference: "smartWalletOnly",
        }),
        ...(wcProjectId
          ? [
              walletConnect({
                projectId: wcProjectId,
                showQrModal: true,
              }),
            ]
          : []),
        injected(),
      ];

export const config = createConfig({
  chains: [baseSepolia, hyperEvmTestnet],
  connectors,
  ssr: true,
  storage: createStorage({
    storage: cookieStorage,
  }),
  transports: {
    [baseSepolia.id]: http("https://sepolia.base.org"),
    [hyperEvmTestnet.id]: http("https://rpc.hyperliquid-testnet.xyz/evm"),
  },
});

// Paymaster capabilities for gasless transactions
export const paymasterUrl = process.env.NEXT_PUBLIC_PAYMASTER_URL || "";

export function getPaymasterCapabilities() {
  if (!paymasterUrl) return undefined;
  return {
    [baseSepolia.id]: {
      paymasterService: {
        url: paymasterUrl,
      },
    },
  };
}
