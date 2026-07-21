import { base, baseSepolia, hederaTestnet } from 'wagmi/chains';

import {
  baseConfig,
  baseSepoliaConfig,
  hederaTestnetConfig,
  isConfiguredAddress,
  monadTestnetConfig,
  resolveBaseMainnetConfig,
} from '../config/chains';
import { env } from '../runtime/env';

const MONAD_TESTNET_CHAIN_ID = 10143;

export function lendingPoolAddress(chainId: number): `0x${string}` | undefined {
  if (chainId === base.id) {
    const addr = env.lendingPoolAddressMainnet ?? resolveBaseMainnetConfig().contracts.lendingPool;
    return isConfiguredAddress(addr) ? addr : undefined;
  }
  if (chainId === baseSepolia.id)
    return env.lendingPoolAddressSepolia ?? baseSepoliaConfig.contracts.lendingPool;
  if (chainId === hederaTestnet.id)
    return env.lendingPoolAddressHederaTestnet ?? hederaTestnetConfig.contracts.lendingPool;
  if (chainId === MONAD_TESTNET_CHAIN_ID) return monadTestnetConfig.contracts.lendingPool;
  return undefined;
}

export function oracleAddress(chainId: number): `0x${string}` | undefined {
  if (chainId === base.id) {
    const addr = env.oracleAddressMainnet ?? resolveBaseMainnetConfig().contracts.oracle;
    return isConfiguredAddress(addr) ? addr : undefined;
  }
  if (chainId === baseSepolia.id)
    return env.oracleAddressSepolia ?? baseSepoliaConfig.contracts.oracle;
  if (chainId === hederaTestnet.id)
    return env.oracleAddressHederaTestnet ?? hederaTestnetConfig.contracts.oracle;
  if (chainId === MONAD_TESTNET_CHAIN_ID) return monadTestnetConfig.contracts.oracle;
  return undefined;
}

export function getTokenConfig(chainId: number) {
  if (chainId === base.id) return resolveBaseMainnetConfig().tokens;
  if (chainId === baseSepolia.id) return baseSepoliaConfig.tokens;
  if (chainId === hederaTestnet.id) return hederaTestnetConfig.tokens;
  if (chainId === MONAD_TESTNET_CHAIN_ID) return monadTestnetConfig.tokens;
  return undefined;
}

/** All configured AToken/SToken (gas station mint) addresses keyed by label. */
export function atokenAddresses(chainId: number): Record<string, `0x${string}`> {
  // Mainnet: no faucet ATokens
  if (chainId === base.id || chainId === baseConfig.chainId) return {};

  if (chainId === baseSepolia.id) {
    const { atokens, stoken } = baseSepoliaConfig.contracts;
    const fromEnv = env.atokenAddressSepolia;
    if (atokens && Object.keys(atokens).length > 0) return atokens;
    if (stoken) return { default: stoken };
    if (fromEnv) return { default: fromEnv };
    return {};
  }
  if (chainId === hederaTestnet.id) {
    const { atokens, stoken } = hederaTestnetConfig.contracts;
    if (atokens && Object.keys(atokens).length > 0) return atokens;
    if (stoken) return { default: stoken };
    return {};
  }
  if (chainId === MONAD_TESTNET_CHAIN_ID) {
    const { atokens, stoken } = monadTestnetConfig.contracts;
    if (atokens && Object.keys(atokens).length > 0) return atokens;
    if (stoken) return { default: stoken };
    return {};
  }
  return {};
}

/** First AToken address for backward compat, or the one for the given key. */
export function atokenAddress(chainId: number, key?: string): `0x${string}` | undefined {
  const addrs = atokenAddresses(chainId);
  if (key && addrs[key]) return addrs[key];
  const first = Object.values(addrs)[0];
  return first;
}
