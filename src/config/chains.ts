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
  /**
   * When true, Oracle page can call MockOracle.setPrice.
   * When false (Chainlink), prices are read-only.
   */
  oracleWritable?: boolean;
};

/** Unset placeholder — override via env after mainnet deploy. */
export const UNSET_ADDRESS = '0x0000000000000000000000000000000000000000' as const;

export function isConfiguredAddress(addr?: `0x${string}` | null): addr is `0x${string}` {
  return !!addr && addr.toLowerCase() !== UNSET_ADDRESS.toLowerCase();
}

/** Canonical Base mainnet ERC-20s for initial listing. */
export const BASE_MAINNET_TOKENS = {
  USDC: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  WETH: '0x4200000000000000000000000000000000000006',
  cbBTC: '0xcbB7C0000aB88B473b1f5aFd9ef808440eed33Bf',
} as const;

/**
 * Base mainnet (8453).
 * Pool / oracle / WAD addresses come from env until deploy is finalized.
 * Native ETH (`address(0)`) is not listed — use WETH until LendingPoolV2 has a native path.
 */
export const baseConfig: ChainConfig = {
  chainId: 8453,
  name: 'Base',
  rpcUrl: 'https://mainnet.base.org',
  blockExplorer: 'https://basescan.org',
  oracleWritable: false,
  contracts: {
    lendingPool: UNSET_ADDRESS,
    oracle: UNSET_ADDRESS,
    // stoken / WAD: set VITE_WAD_ADDRESS_MAINNET after SToken deploy
  },
  tokens: {
    [BASE_MAINNET_TOKENS.USDC]: { symbol: 'USDC', decimals: 6, permit: true },
    [BASE_MAINNET_TOKENS.WETH]: { symbol: 'WETH', decimals: 18 },
    [BASE_MAINNET_TOKENS.cbBTC]: { symbol: 'cbBTC', decimals: 8 },
  },
};

export const baseSepoliaConfig: ChainConfig = {
  chainId: 84532,
  name: 'Base Sepolia',
  rpcUrl: 'https://sepolia.base.org',
  blockExplorer: 'https://sepolia.basescan.org',
  /** Still MockOracle while markets use mintable test tokens; flip to false after Chainlink cutover. */
  oracleWritable: true,
  contracts: {
    lendingPool: '0x8045c02eCd91E8ff98BE8B49277730c0781D2215',
    oracle: '0x74F6246AF46d21D1bC68a57A5934A42BB4F8EBdD',
    stoken: '0xC6eAc98D9135757E7f36150C1EFf0eB76276f6B7',
    atokens: {
      usdc: '0xEC39F43632c681aebAdcab6C1c828bE8Fe723D7F',
      cbBTC: '0x5B39E3Ac93007e0F784E13C82AD8a4591B4c4545',
      eurc: '0xa9bDDa6528992e962e57D32eE0CAF493b526b0C2',
      // eth: "0x...", // after AddEthMarket.s.sol — see df-evm/docs/deployment/add-eth-market.md
    },
  },

  tokens: {
    '0xEC39F43632c681aebAdcab6C1c828bE8Fe723D7F': { symbol: 'USDC', decimals: 6 },
    '0x5B39E3Ac93007e0F784E13C82AD8a4591B4c4545': { symbol: 'cbBTC', decimals: 8 },
    '0xa9bDDa6528992e962e57D32eE0CAF493b526b0C2': { symbol: 'EURC', decimals: 6 },
    '0xC6eAc98D9135757E7f36150C1EFf0eB76276f6B7': { symbol: 'WAD', decimals: 6, isToken: true },
  },
};

export const hederaTestnetConfig: ChainConfig = {
  chainId: 296,
  name: 'Hedera Testnet',
  rpcUrl: 'https://testnet.hashio.io/api',
  blockExplorer: 'https://hashscan.io/testnet',
  oracleWritable: true,
  contracts: {
    lendingPool: '0xBffF7E4c4d42B22e4F56bd2c013cb26311DD80d2',
    oracle: '0x260733458C7e18BF82965d11168196C3F6227566',
    stoken: '0x1d919145E4a78F4A015FfDe57362EAA1369DFC63',
    atokens: {
      usdc: '0x287570aA7d45b4659e1bD63Cc63f7FC01bdb7058',
      cbBTC: '0x3a60a554588F40C04B332fE48fbb15673F058884',
      eurc: '0xBCEA4C27911eb0C465e8d83d79b57B685714CD6f',
      // eth: "0x...", // after AddEthMarket.s.sol — see df-evm/docs/deployment/add-eth-market.md
    },
  },
  tokens: {
    '0x287570aA7d45b4659e1bD63Cc63f7FC01bdb7058': { symbol: 'USDC', decimals: 6 },
    '0x3a60a554588F40C04B332fE48fbb15673F058884': { symbol: 'cbBTC', decimals: 8 },
    '0xBCEA4C27911eb0C465e8d83d79b57B685714CD6f': { symbol: 'EURC', decimals: 6 },
    '0x1d919145E4a78F4A015FfDe57362EAA1369DFC63': { symbol: 'WAD', decimals: 6, isToken: true },
  },
};

/** Monad Testnet (LendingPoolV2 deployment). */
export const monadTestnetConfig: ChainConfig = {
  chainId: 10143,
  name: 'Monad Testnet',
  rpcUrl: 'https://testnet-rpc.monad.xyz',
  blockExplorer: 'https://testnet.monadscan.com',
  oracleWritable: true,
  contracts: {
    lendingPool: '0x7DF57FcBe3796BC3950DF8bb2528D7F2e1A02EEd',
    oracle: '0x14d85F95C34E3dB283Fa81EBA6608bAda838f9fA',
    stoken: '0x9B548C4a110733CB64E758817b2717B8C95f0db6',
    atokens: {
      usdc: '0x4e6452e0618FF245ec515949827dA50a84463dc6',
      cbBTC: '0x745a940D866EE21Ba97381873eEC191BA954F73D',
      eurc: '0x89cb303FF962bfc3e61c89b4895CA21721a3c032',
      // eth: "0x...", // after AddEthMarket.s.sol — see df-evm/docs/deployment/add-eth-market.md
    },
  },
  tokens: {
    '0x4e6452e0618FF245ec515949827dA50a84463dc6': { symbol: 'USDC', decimals: 6 },
    '0x745a940D866EE21Ba97381873eEC191BA954F73D': { symbol: 'cbBTC', decimals: 8 },
    '0x89cb303FF962bfc3e61c89b4895CA21721a3c032': { symbol: 'EURC', decimals: 6 },
    '0x9B548C4a110733CB64E758817b2717B8C95f0db6': { symbol: 'WAD', decimals: 6, isToken: true },
  },
};

/** Resolve Base mainnet addresses from Vite env (set after deploy). */
export function resolveBaseMainnetConfig(): ChainConfig {
  const pool =
    (import.meta.env.VITE_LENDING_POOL_ADDRESS_MAINNET as `0x${string}` | undefined) ??
    baseConfig.contracts.lendingPool;
  const oracle =
    (import.meta.env.VITE_LENDING_ORACLE_MAINNET as `0x${string}` | undefined) ??
    baseConfig.contracts.oracle;
  const wad = import.meta.env.VITE_WAD_ADDRESS_MAINNET as `0x${string}` | undefined;

  const tokens: Record<string, TokenConfig> = { ...baseConfig.tokens };
  if (isConfiguredAddress(wad)) {
    tokens[wad] = { symbol: 'WAD', decimals: 6, isToken: true };
  }

  return {
    ...baseConfig,
    contracts: {
      ...baseConfig.contracts,
      lendingPool: pool,
      oracle,
      stoken: isConfiguredAddress(wad) ? wad : undefined,
    },
    tokens,
  };
}

/** Known configs by chainId (Base uses resolveBaseMainnetConfig via getChainConfig). */
export const configByChainId: Record<number, ChainConfig> = {
  [baseConfig.chainId]: baseConfig,
  [baseSepoliaConfig.chainId]: baseSepoliaConfig,
  [hederaTestnetConfig.chainId]: hederaTestnetConfig,
  [monadTestnetConfig.chainId]: monadTestnetConfig,
};

/** Supported chains in display order (e.g. for network banner). */
export const supportedChainConfigs: ChainConfig[] = [
  baseConfig,
  baseSepoliaConfig,
  hederaTestnetConfig,
  monadTestnetConfig,
];

/** Chain IDs that Base Wallet does not support (e.g. wallet_switchEthereumChain unsupported). Use MetaMask or another wallet. */
export const CHAIN_IDS_REQUIRING_METAMASK: number[] = [
  hederaTestnetConfig.chainId,
  monadTestnetConfig.chainId,
];

export function getChainConfig(chainId: number): ChainConfig | undefined {
  if (chainId === baseConfig.chainId) return resolveBaseMainnetConfig();
  return configByChainId[chainId];
}

/** Faucet / mock mint only on testnets that ship ATokens. */
export function isFaucetEnabled(chainId: number): boolean {
  const cfg = getChainConfig(chainId);
  if (!cfg) return false;
  return Boolean(cfg.contracts.atokens && Object.keys(cfg.contracts.atokens).length > 0);
}

export function unsupportedNetworkMessage(): string {
  const names = supportedChainConfigs.map((c) => c.name);
  if (names.length <= 1) return `Unsupported network. Switch to ${names[0] ?? 'a supported network'}.`;
  const last = names[names.length - 1];
  const head = names.slice(0, -1).join(', ');
  return `Unsupported network. Switch to ${head}, or ${last}.`;
}
