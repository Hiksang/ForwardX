import { type Address } from "viem";
import { useChainId } from "wagmi";
import { baseSepolia } from "wagmi/chains";
import { hyperEvmTestnet } from "./chains";

// ─── Per-chain contract addresses ───

type ContractAddresses = {
  vault: Address;
  forward: Address;
  usdc: Address;
  settlementEngine: Address;
  marketplace: Address;
  mockUsdc: Address;
  escrowVault: Address;
  maturityTokenFactory: Address;
  // KRW pool
  fxPool: Address;
  fToken: Address;
  sfToken: Address;
  // EUR pool
  fxPoolEur: Address;
  fTokenEur: Address;
  sfTokenEur: Address;
  // JPY pool
  fxPoolJpy: Address;
  fTokenJpy: Address;
  sfTokenJpy: Address;
  // SAMSUNG pool
  fxPoolSamsung: Address;
  fTokenSamsung: Address;
  sfTokenSamsung: Address;
  // GOOGLE pool
  fxPoolGoogle: Address;
  fTokenGoogle: Address;
  sfTokenGoogle: Address;
  // USDC pools (fToken ↔ USDC constant product AMM)
  fxPoolUsdc: Address;
  fxPoolUsdcEur: Address;
  fxPoolUsdcJpy: Address;
  fxPoolUsdcSamsung: Address;
  fxPoolUsdcGoogle: Address;
  // Shared
  router: Address;
  aUsdc: Address;
  collateralSwap: Address;
  // Series IDs (chain-specific)
  seriesIdKrw: `0x${string}`;
  seriesIdEur: `0x${string}`;
  seriesIdJpy: `0x${string}`;
  seriesIdSamsung: `0x${string}`;
  seriesIdGoogle: `0x${string}`;
};

const BASE_SEPOLIA_CONTRACTS: ContractAddresses = {
  // P2P OTC System (UUPS Proxy)
  vault: "0x9493E2374F4b071F5beF15D1c08fF05932f22FAe",
  forward: "0xbc0c07203Fcc8FD141f19CD9f0c9862B19fb0763",
  usdc: "0xeb42C8a72016092d95c092ab594a31a57b24d688",
  settlementEngine: "0xe1a15ef1857f84A3F177e3bcf8C4873c710CD130",
  marketplace: "0x17C81E00bf5ceAD788C5d805231A3EC9Db8cb7d9",
  // Tokenized AMM
  mockUsdc: "0xeb42C8a72016092d95c092ab594a31a57b24d688",
  escrowVault: "0x0742E48a1A6b7938CD88ae15C611d80451CcEFf0",
  maturityTokenFactory: "0x68E9e7F096Ee8c0E631Ff77C11E584CA8319D974",
  // KRW pool (UUPS proxy)
  fxPool: "0xe086E0d9dee086EEb51ecBd91613875b0Bc4b614",
  fToken: "0xCf88f84FC2e119C42C9c48fc945b35c523E509D7",
  sfToken: "0x565E0E4c30e13399E59f012B36156e0639C6D3DD",
  // EUR pool (UUPS proxy)
  fxPoolEur: "0x663f895B801aAFe1e1a0D46bD53e8064a40DD5b4",
  fTokenEur: "0xa9f3052093AFbC0540e9C760B268A068BfbBAA7f",
  sfTokenEur: "0xD31028Bf9ed03d6481fE673668B10F8498EefbFb",
  // JPY pool (UUPS proxy)
  fxPoolJpy: "0xE900Ea761d271dD95e463Fb8AB906daDeD308C1d",
  fTokenJpy: "0x0E106287a5511AE866Faa7dDd92b51A3A36A0272",
  sfTokenJpy: "0xeE3aBF409695Da032c56a70Cc63F14162fa7ed60",
  // SAMSUNG pool (UUPS proxy)
  fxPoolSamsung: "0x296c14840f6eE74C0dF67a7fd061cA900c94b95B",
  fTokenSamsung: "0x8e0431C11864896f559927b0d8FCF5d318964909",
  sfTokenSamsung: "0xD472d33aeF0B91335F935DbbAf3bD1D611561bC7",
  // GOOGLE pool (UUPS proxy)
  fxPoolGoogle: "0x208F7552920536Ce96263de06A46860D52C20E1d",
  fTokenGoogle: "0x57f24257F7eF83b2200e022526Fa5Cf632c68943",
  sfTokenGoogle: "0x19Dc04af1F4B933E8817db1f7714B91CB0800aE6",
  // USDC pools (fToken ↔ USDC constant product AMM)
  fxPoolUsdc: "0x9656928e60C069f26aD9393bA6178a4E1A80ce88",
  fxPoolUsdcEur: "0x9a20c09Bc77312B8f865f1432Acca92c9bb39EFe",
  fxPoolUsdcJpy: "0xe0A9a5b8b462F0493C62b8e4e72B3164BA4c7827",
  fxPoolUsdcSamsung: "0x5364FcF8077dcb53B5F1f48ABeA000333263aE0A",
  fxPoolUsdcGoogle: "0x24B2ed4D28e4fa0a4DFd4281c7cd2b7bccc8F59D",
  // Shared
  router: "0x5F407D42b3cD83a5BBB70c09726d8A8Ebd2C866c",
  aUsdc: "0x5a37b7458fE70eeb2a1E003067d0cEad1717a08f",
  collateralSwap: "0xec0dC9409640bBF6bB5d7516a14Eb723734F2367",
  // Series IDs
  seriesIdKrw: "0xc8c74bb7eb2753056bc9d1d41dad3b82557a2ae36f7e6f305f400fdb777b1b89",
  seriesIdEur: "0x2973b3a98610c185235029de5b65f1ab3e17cbfe3839dc5d24cbd297b89b3f6c",
  seriesIdJpy: "0xdb0ce327b001091d818a561354f416c4d01061808734d1ffc8e69aecea92b4cf",
  seriesIdSamsung: "0x3feb7b54ca49f4d23b8a2b34bc37c4d4326f383e13b1a6129d83f54133d50a22",
  seriesIdGoogle: "0x127a9a4da55cce98cb1ae6b4bf5c8e350e97ea5de05b13012a9f75637a2e1dd8",
};

const HYPEREVM_TESTNET_CONTRACTS: ContractAddresses = {
  // P2P OTC System (UUPS Proxy)
  vault: "0x5302Ca309208A737fBb56BCB4103A6ce99b24ecd",
  forward: "0xb151d6a2Aab387b9EC44771b3c5ec675f0Ac15Cb",
  usdc: "0x665Cc50dDd2a62A12C84D348086D8fa2E2A5F4a3",
  settlementEngine: "0x51D2CA487558835e491CeB2097DC600F0aA88d86",
  marketplace: "0x704c6e7ec4Bf58AcD576316500213C88C0aA2B82",
  // Tokenized AMM
  mockUsdc: "0x665Cc50dDd2a62A12C84D348086D8fa2E2A5F4a3",
  escrowVault: "0x275f8b39e5c85AF9Fe3Fd562AB7Ac5297E4C4a82",
  maturityTokenFactory: "0xD7966b295a130C33377dE1e8a9D33487098847eD",
  // KRW pool (UUPS proxy)
  fxPool: "0xE6949A35fE15C10c8C5005aAf08b4c1D5FB92115",
  fToken: "0xdBC7146de3e0133AD8c01337F274699500DfDe25",
  sfToken: "0x29F8aC7f8004312C5AC91Cb8B6ecdaBBb56ddC84",
  // EUR pool (UUPS proxy)
  fxPoolEur: "0xD0A20C309eEd072D483671102864D674Cd26E1c0",
  fTokenEur: "0x89247019e79728Ed8260443587C33e71B9542Bfb",
  sfTokenEur: "0xF163e9e4866B5b9B57a872A960A1Bc29016E18e9",
  // JPY pool (UUPS proxy)
  fxPoolJpy: "0x3B841c42b1A0F84a3717BD3260B05f0B4E964982",
  fTokenJpy: "0x56CC0247a2d9816d761Ea690AF6c82602f3B0328",
  sfTokenJpy: "0xF0aFE9ef35584647ABD293C20C7E0C5F56b2cCE2",
  // SAMSUNG pool (UUPS proxy)
  fxPoolSamsung: "0xF80bDBE9487117666a4F68577C45f17582b9e759",
  fTokenSamsung: "0xfF85B0a7Cae56721f16C3a659A144f773F370E02",
  sfTokenSamsung: "0xBDe1D12f1496487b963d2dfee9360EbFd62aE2de",
  // GOOGLE pool
  fxPoolGoogle: "0x0000000000000000000000000000000000000000", // FXPool pending big block deploy
  fTokenGoogle: "0x4590cf64d62d8b10C2aB88F6e797cE5F9Fa76A46",
  sfTokenGoogle: "0x9280fD6fC0bFCcfaB49E311207C8fABa3f6ebb70",
  // USDC pools (fToken ↔ USDC constant product AMM)
  fxPoolUsdc: "0x29Dc1825b817D8FfBaF8DdB0F42B03b0aD086a7e",
  fxPoolUsdcEur: "0x8D1c5382F58a4E3c32F6Bc55D219C11E7A5C2b04",
  fxPoolUsdcJpy: "0xcdF5d1950488d49E4F09FC616a276055A5229A67",
  fxPoolUsdcSamsung: "0xE1F8941341fc0281FdD8Aedd92C1B5b6211fB1D4",
  fxPoolUsdcGoogle: "0xf79aC4Ee4dE95f3D63239Fd4A64e42756d51fDAe",
  // Shared
  router: "0xbc0c07203Fcc8FD141f19CD9f0c9862B19fb0763",
  aUsdc: "0x8f9A56d0F860cC2C91E4A21eA7e60C9323cf1d10",
  collateralSwap: "0xaA809334ab7D12De2d9b4885EffF4a6C63696F9a",
  // Series IDs
  seriesIdKrw: "0x8e021ced6ed4206e229613145c5d5436967122ec622708a784bdd6f55cbc4b5a",
  seriesIdEur: "0x84ec8ff7750eb28fb4267f257ecc6d2677d7387cbc6322b03fe44439a84b5a16",
  seriesIdJpy: "0xf1aefe6f4862f4aac36177991b6fa406ef6e3403749ab89f46f25b3f65499665",
  seriesIdSamsung: "0x8424b6a9d1f2fb9e408d6c92fc403cf51a5389e51cae760269f893a88352e54d",
  seriesIdGoogle: "0x6177fa745b5d64a7927ca0986851f9715ca0e43c575985b8ac0d4e743119dfb3",
};

export const CHAIN_CONTRACTS: Record<number, ContractAddresses> = {
  [baseSepolia.id]: BASE_SEPOLIA_CONTRACTS,
  [hyperEvmTestnet.id]: HYPEREVM_TESTNET_CONTRACTS,
};

/** Default fallback (Base Sepolia) for backward compatibility */
export const CONTRACTS = BASE_SEPOLIA_CONTRACTS;

/** Hook: returns contract addresses for the currently connected chain */
export function useContracts(): ContractAddresses {
  const chainId = useChainId();
  return CHAIN_CONTRACTS[chainId] ?? BASE_SEPOLIA_CONTRACTS;
}

// ─── ABIs (unchanged, shared across all chains) ───

// ERC20 minimal ABI
export const erc20Abi = [
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
  },
] as const;

export const vaultAbi = [
  {
    type: "function",
    name: "deposit",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "withdraw",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "freeBalance",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "lockedBalance",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Deposited",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Withdrawn",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
  },
] as const;

export const forwardAbi = [
  {
    type: "function",
    name: "createOffer",
    inputs: [
      { name: "marketId", type: "bytes32" },
      { name: "notional", type: "uint256" },
      { name: "forwardRate", type: "int256" },
      { name: "maturityTime", type: "uint256" },
      { name: "isLong", type: "bool" },
    ],
    outputs: [
      { name: "longTokenId", type: "uint256" },
      { name: "shortTokenId", type: "uint256" },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "acceptOffer",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "cancelOffer",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getPosition",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "marketId", type: "bytes32" },
          { name: "notional", type: "uint256" },
          { name: "forwardRate", type: "int256" },
          { name: "maturityTime", type: "uint256" },
          { name: "collateral", type: "uint256" },
          { name: "counterparty", type: "address" },
          { name: "originalOwner", type: "address" },
          { name: "isLong", type: "bool" },
          { name: "settled", type: "bool" },
          { name: "locked", type: "bool" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "ownerOf",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "nextPairId",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isSettled",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "to", type: "address" },
      { name: "tokenId", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "setApprovalForAll",
    inputs: [
      { name: "operator", type: "address" },
      { name: "approved", type: "bool" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getApproved",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "isApprovedForAll",
    inputs: [
      { name: "owner", type: "address" },
      { name: "operator", type: "address" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "OfferCreated",
    inputs: [
      { name: "creator", type: "address", indexed: true },
      { name: "longTokenId", type: "uint256", indexed: true },
      { name: "shortTokenId", type: "uint256", indexed: true },
      { name: "marketId", type: "bytes32", indexed: false },
      { name: "notional", type: "uint256", indexed: false },
      { name: "forwardRate", type: "int256", indexed: false },
      { name: "maturityTime", type: "uint256", indexed: false },
      { name: "isLong", type: "bool", indexed: false },
    ],
  },
  {
    type: "event",
    name: "OfferAccepted",
    inputs: [
      { name: "acceptor", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
  {
    type: "event",
    name: "OfferCancelled",
    inputs: [
      { name: "creator", type: "address", indexed: true },
      { name: "tokenId", type: "uint256", indexed: true },
    ],
  },
  {
    type: "event",
    name: "PositionSettled",
    inputs: [
      { name: "longTokenId", type: "uint256", indexed: true },
      { name: "shortTokenId", type: "uint256", indexed: true },
    ],
  },
] as const;

export const mockUsdcAbi = [
  {
    type: "function",
    name: "faucet",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FAUCET_AMOUNT",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "symbol",
    inputs: [],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
] as const;

/** @deprecated Use contracts.seriesIdKrw from useContracts() instead */
export const SERIES_ID =
  "0xc8c74bb7eb2753056bc9d1d41dad3b82557a2ae36f7e6f305f400fdb777b1b89" as `0x${string}`;

export const maturityTokenFactoryAbi = [
  {
    type: "function",
    name: "mint",
    inputs: [
      { name: "seriesId", type: "bytes32" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getSeries",
    inputs: [{ name: "seriesId", type: "bytes32" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "marketId", type: "bytes32" },
          { name: "maturityTime", type: "uint256" },
          { name: "forwardRate", type: "int256" },
          { name: "fToken", type: "address" },
          { name: "sfToken", type: "address" },
          { name: "settled", type: "bool" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Minted",
    inputs: [
      { name: "seriesId", type: "bytes32", indexed: true },
      { name: "user", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
      { name: "usdcCost", type: "uint256", indexed: false },
    ],
  },
] as const;

export const fxPoolAbi = [
  {
    type: "function",
    name: "swap",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
      { name: "minAmountOut", type: "uint256" },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "addLiquidity",
    inputs: [
      { name: "amountX", type: "uint256" },
      { name: "amountY", type: "uint256" },
      { name: "minLpTokens", type: "uint256" },
    ],
    outputs: [{ name: "lpTokens", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "removeLiquidity",
    inputs: [
      { name: "lpTokens", type: "uint256" },
      { name: "minX", type: "uint256" },
      { name: "minY", type: "uint256" },
    ],
    outputs: [
      { name: "amountX", type: "uint256" },
      { name: "amountY", type: "uint256" },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "quoteSwap",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
    ],
    outputs: [
      { name: "amountOut", type: "uint256" },
      { name: "fee", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getReserves",
    inputs: [],
    outputs: [{ type: "uint256" }, { type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getCurrentT",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSkew",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalSupply",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "maturity",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Swap",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "tokenIn", type: "address", indexed: true },
      { name: "amountIn", type: "uint256", indexed: false },
      { name: "amountOut", type: "uint256", indexed: false },
      { name: "fee", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "LiquidityAdded",
    inputs: [
      { name: "provider", type: "address", indexed: true },
      { name: "amountX", type: "uint256", indexed: false },
      { name: "amountY", type: "uint256", indexed: false },
      { name: "lpTokens", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "LiquidityRemoved",
    inputs: [
      { name: "provider", type: "address", indexed: true },
      { name: "amountX", type: "uint256", indexed: false },
      { name: "amountY", type: "uint256", indexed: false },
      { name: "lpTokens", type: "uint256", indexed: false },
    ],
  },
] as const;

export const maturityTokenAbi = [
  {
    type: "function",
    name: "redeem",
    inputs: [{ name: "amount", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "isSettled",
    inputs: [],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "redemptionRate",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
] as const;

export const marketplaceAbi = [
  {
    type: "function",
    name: "list",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "askPrice", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "cancelListing",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "updatePrice",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "newPrice", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "buy",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getListing",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "seller", type: "address" },
          { name: "askPrice", type: "uint256" },
          { name: "listedAt", type: "uint256" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "Listed",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "seller", type: "address", indexed: true },
      { name: "askPrice", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Unlisted",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "seller", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "PriceUpdated",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "newPrice", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Sold",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "seller", type: "address", indexed: true },
      { name: "buyer", type: "address", indexed: true },
      { name: "price", type: "uint256", indexed: false },
    ],
  },
] as const;

export const routerAbi = [
  {
    type: "function",
    name: "mintWithAltCollateral",
    inputs: [
      { name: "seriesId", type: "bytes32" },
      { name: "amount", type: "uint256" },
      { name: "altCollateral", type: "address" },
      { name: "swapContract", type: "address" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "buyToken",
    inputs: [
      { name: "seriesId", type: "bytes32" },
      { name: "usdcAmount", type: "uint256" },
      { name: "usdcPool", type: "address" },
      { name: "ysPool", type: "address" },
      { name: "wantFToken", type: "bool" },
      { name: "minAmountOut", type: "uint256" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "sellToken",
    inputs: [
      { name: "seriesId", type: "bytes32" },
      { name: "tokenAmount", type: "uint256" },
      { name: "usdcPool", type: "address" },
      { name: "isFToken", type: "bool" },
      { name: "minUsdcOut", type: "uint256" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "usdcOut", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "sellTokenMultiHop",
    inputs: [
      { name: "seriesId", type: "bytes32" },
      { name: "tokenAmount", type: "uint256" },
      { name: "usdcPool", type: "address" },
      { name: "ysPool", type: "address" },
      { name: "isFToken", type: "bool" },
      { name: "minUsdcOut", type: "uint256" },
      { name: "deadline", type: "uint256" },
    ],
    outputs: [{ name: "usdcOut", type: "uint256" }],
    stateMutability: "nonpayable",
  },
] as const;

export const fxPoolUsdcAbi = [
  {
    type: "function",
    name: "swap",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
      { name: "minAmountOut", type: "uint256" },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "quoteSwap",
    inputs: [
      { name: "tokenIn", type: "address" },
      { name: "amountIn", type: "uint256" },
    ],
    outputs: [{ name: "amountOut", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getReserves",
    inputs: [],
    outputs: [{ type: "uint256" }, { type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "addLiquidity",
    inputs: [
      { name: "amountFToken", type: "uint256" },
      { name: "amountUSDC", type: "uint256" },
      { name: "minLpTokens", type: "uint256" },
    ],
    outputs: [{ name: "lpTokens", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "removeLiquidity",
    inputs: [
      { name: "lpTokens", type: "uint256" },
      { name: "minFToken", type: "uint256" },
      { name: "minUSDC", type: "uint256" },
    ],
    outputs: [
      { name: "amountFToken", type: "uint256" },
      { name: "amountUSDC", type: "uint256" },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "totalSupply",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
] as const;
