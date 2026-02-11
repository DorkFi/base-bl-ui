import { base, baseSepolia } from 'wagmi/chains';

import { baseSepoliaConfig } from '../config/chains';
import { env } from '../runtime/env';

export function lendingPoolAddress(chainId: number): `0x${string}` | undefined {
  if (chainId === base.id) return env.lendingPoolAddressMainnet;
  if (chainId === baseSepolia.id)
    return env.lendingPoolAddressSepolia ?? baseSepoliaConfig.contracts.lendingPool;
  return undefined;
}

export function oracleAddress(chainId: number): `0x${string}` | undefined {
  if (chainId === baseSepolia.id)
    return env.oracleAddressSepolia ?? baseSepoliaConfig.contracts.oracle;
  return undefined;
}

export function getTokenConfig(chainId: number) {
  if (chainId === baseSepolia.id) return baseSepoliaConfig.tokens;
  return undefined;
}

/** All configured AToken/SToken (gas station mint) addresses keyed by label. */
export function atokenAddresses(chainId: number): Record<string, `0x${string}`> {
  if (chainId !== baseSepolia.id) return {};
  const { atokens, stoken } = baseSepoliaConfig.contracts;
  const fromEnv = env.atokenAddressSepolia;
  if (atokens && Object.keys(atokens).length > 0) return atokens;
  if (stoken) return { default: stoken };
  if (fromEnv) return { default: fromEnv };
  return {};
}

/** First AToken address for backward compat, or the one for the given key. */
export function atokenAddress(chainId: number, key?: string): `0x${string}` | undefined {
  const addrs = atokenAddresses(chainId);
  if (key && addrs[key]) return addrs[key];
  const first = Object.values(addrs)[0];
  return first;
}
