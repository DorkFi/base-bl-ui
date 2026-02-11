export type TokenConfig = {
  symbol: string;
  decimals: number;
  /** Whether the token supports EIP-2612 permit (signature-based approval) */
  permit?: boolean;
  /** When true, treat as gas/token contract (e.g. for gas station) */
  isToken?: boolean;
};

export type ChainConfig = {
  chainId: number;
  name: string;
  rpcUrl: string;
  blockExplorer: string;
  contracts: {
    lendingPool: `0x${string}`;
    oracle: `0x${string}`;
    /** Optional SToken (faucet / gas station) address for mint() */
    stoken?: `0x${string}`;
    /** Optional AToken (faucet / gas station) addresses for mint() — keyed by label, e.g. { gas: "0x...", usdc: "0x..." } */
    atokens?: Record<string, `0x${string}`>;
  };
  tokens: Record<string, TokenConfig>;
};

export const baseSepoliaConfig: ChainConfig = {
  chainId: 84532,
  name: "Base Sepolia",
  rpcUrl: "https://sepolia.base.org",
  blockExplorer: "https://sepolia.basescan.org",
  contracts: {
    lendingPool: "0x8045c02eCd91E8ff98BE8B49277730c0781D2215",
    oracle: "0x74F6246AF46d21D1bC68a57A5934A42BB4F8EBdD",
    stoken: "0xC6eAc98D9135757E7f36150C1EFf0eB76276f6B7",
    atokens: {
      usdc: "0xEC39F43632c681aebAdcab6C1c828bE8Fe723D7F",
      cbBTC: "0x5B39E3Ac93007e0F784E13C82AD8a4591B4c4545",
      eurc: "0xa9bDDa6528992e962e57D32eE0CAF493b526b0C2",
    },
  },

  tokens: {
    "0xEC39F43632c681aebAdcab6C1c828bE8Fe723D7F": { symbol: "USDC", decimals: 6 },
    "0x5B39E3Ac93007e0F784E13C82AD8a4591B4c4545": { symbol: "cbBTC", decimals: 8 },
    "0xa9bDDa6528992e962e57D32eE0CAF493b526b0C2": { symbol: "EURC", decimals: 6 },
    "0xC6eAc98D9135757E7f36150C1EFf0eB76276f6B7": { symbol: "WAD", decimals: 6, isToken: true },
  },
};

/** Known configs by chainId */
export const configByChainId: Record<number, ChainConfig> = {
  [baseSepoliaConfig.chainId]: baseSepoliaConfig,
};

export function getChainConfig(chainId: number): ChainConfig | undefined {
  return configByChainId[chainId];
}
