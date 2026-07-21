import { baseSepoliaConfig, hederaTestnetConfig, monadTestnetConfig } from '../config/chains';

export const env = {
  baseRpcUrl: import.meta.env.VITE_BASE_RPC_URL ?? 'https://mainnet.base.org',
  baseSepoliaRpcUrl: import.meta.env.VITE_BASE_SEPOLIA_RPC_URL ?? baseSepoliaConfig.rpcUrl,
  hederaTestnetRpcUrl: import.meta.env.VITE_HEDERA_TESTNET_RPC_URL ?? hederaTestnetConfig.rpcUrl,
  monadTestnetRpcUrl: import.meta.env.VITE_MONAD_TESTNET_RPC_URL ?? monadTestnetConfig.rpcUrl,
  lendingPoolAddressMainnet: import.meta.env.VITE_LENDING_POOL_ADDRESS_MAINNET as
    | `0x${string}`
    | undefined,
  oracleAddressMainnet: import.meta.env.VITE_LENDING_ORACLE_MAINNET as `0x${string}` | undefined,
  wadAddressMainnet: import.meta.env.VITE_WAD_ADDRESS_MAINNET as `0x${string}` | undefined,
  lendingPoolAddressSepolia: import.meta.env.VITE_LENDING_POOL_ADDRESS_SEPOLIA as
    | `0x${string}`
    | undefined,
  oracleAddressSepolia: import.meta.env.VITE_LENDING_ORACLE_SEPOLIA as `0x${string}` | undefined,
  atokenAddressSepolia: import.meta.env.VITE_ATOKEN_ADDRESS_SEPOLIA as `0x${string}` | undefined,
  lendingPoolAddressHederaTestnet: import.meta.env.VITE_LENDING_POOL_ADDRESS_HEDERA_TESTNET as
    | `0x${string}`
    | undefined,
  oracleAddressHederaTestnet: import.meta.env.VITE_ORACLE_ADDRESS_HEDERA_TESTNET as
    | `0x${string}`
    | undefined,
  /** When set, permit flow uses relayer to submit depositWithPermit so user only signs once (the permit). */
  depositRelayerUrl: import.meta.env.VITE_DEPOSIT_RELAYER_URL as string | undefined,
  /** Coinbase Developer Platform public API key — enables Smart Wallet / CDP RPC (optional). */
  onchainKitApiKey: import.meta.env.VITE_ONCHAINKIT_API_KEY as string | undefined,
};
