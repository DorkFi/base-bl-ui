import {
  baseConfig,
  baseSepoliaConfig,
  hederaTestnetConfig,
  isConfiguredAddress,
  resolveBaseMainnetConfig,
  supportedChainConfigs,
} from '../config/chains';

export const PREFERRED_CHAIN_KEY = 'dorkfi-preferred-chain-id';

function defaultChainId(): number {
  // Prefer Base mainnet only when pool address is configured; otherwise Sepolia for local/dev.
  const mainnet = resolveBaseMainnetConfig();
  if (isConfiguredAddress(mainnet.contracts.lendingPool)) return baseConfig.chainId;
  return baseSepoliaConfig.chainId;
}

export function getPreferredChainId(): number {
  if (typeof window === 'undefined') return defaultChainId();
  const raw = localStorage.getItem(PREFERRED_CHAIN_KEY);
  if (raw == null) return defaultChainId();
  const id = Number(raw);
  return supportedChainConfigs.some((c) => c.chainId === id) ? id : defaultChainId();
}

export function setPreferredChainId(chainId: number): void {
  try {
    localStorage.setItem(PREFERRED_CHAIN_KEY, String(chainId));
  } catch {
    // ignore
  }
}

export function isHederaPreferred(): boolean {
  return getPreferredChainId() === hederaTestnetConfig.chainId;
}
