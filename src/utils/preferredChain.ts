import { supportedChainConfigs, hederaTestnetConfig } from '../config/chains';

export const PREFERRED_CHAIN_KEY = 'dorkfi-preferred-chain-id';

export function getPreferredChainId(): number {
  if (typeof window === 'undefined') return supportedChainConfigs[0].chainId;
  const raw = localStorage.getItem(PREFERRED_CHAIN_KEY);
  if (raw == null) return supportedChainConfigs[0].chainId;
  const id = Number(raw);
  return supportedChainConfigs.some((c) => c.chainId === id) ? id : supportedChainConfigs[0].chainId;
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
