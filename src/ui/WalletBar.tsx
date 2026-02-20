import { useState, useRef, useEffect } from 'react';
import { Wallet } from '@coinbase/onchainkit/wallet';
import { useAccount, useBalance, useChainId, useSwitchChain } from 'wagmi';
import { base, baseSepolia, hederaTestnet } from 'wagmi/chains';
import { formatEther } from 'viem';
import { getChainConfig, supportedChainConfigs, CHAIN_IDS_REQUIRING_METAMASK } from '../config/chains';
import { getPreferredChainId, setPreferredChainId } from '../utils/preferredChain';

const CHAIN_NAMES: Record<number, string> = {
  [base.id]: 'Base',
  [baseSepolia.id]: 'Base Sepolia',
  [hederaTestnet.id]: 'Hedera Testnet',
};

function useNetworkName(): string | null {
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  if (config) return config.name;
  return CHAIN_NAMES[chainId] ?? (chainId ? `Chain ${chainId}` : null);
}

function isCoinbaseWallet(connector: { id?: string; name?: string } | undefined): boolean {
  if (!connector) return false;
  const id = (connector.id ?? '').toLowerCase();
  const name = (connector.name ?? '').toLowerCase();
  return id.includes('coinbase') || name.includes('coinbase');
}

export function WalletBar() {
  const { address, isConnected, connector } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const networkName = useNetworkName();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [hederaUnsupportedMessage, setHederaUnsupportedMessage] = useState(false);
  const [preferredChainId, setPreferredChainIdState] = useState<number>(getPreferredChainId);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { data: ethBal } = useBalance({
    address,
    query: { enabled: Boolean(address) },
  });
  const isCoinbase = isCoinbaseWallet(connector);

  // When connected, sync preferred to current chain so it persists for next time
  useEffect(() => {
    if (isConnected && chainId && supportedChainConfigs.some((c) => c.chainId === chainId)) {
      setPreferredChainIdState(chainId);
      setPreferredChainId(chainId);
    }
  }, [isConnected, chainId]);

  // When user just connected, switch to preferred chain if wallet is on wrong/unsupported network
  const didApplyPreferredOnConnect = useRef(false);
  useEffect(() => {
    if (!isConnected) {
      didApplyPreferredOnConnect.current = false;
      return;
    }
    if (didApplyPreferredOnConnect.current) return;
    const onSupported = supportedChainConfigs.some((c) => c.chainId === chainId);
    if (!onSupported && preferredChainId) {
      didApplyPreferredOnConnect.current = true;
      switchChain?.({ chainId: preferredChainId });
    }
  }, [isConnected, chainId, preferredChainId, switchChain]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
        setHederaUnsupportedMessage(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const displayChainId = isConnected ? chainId : preferredChainId;
  const displayName = isConnected
    ? networkName
    : (getChainConfig(preferredChainId)?.name ?? CHAIN_NAMES[preferredChainId] ?? `Chain ${preferredChainId}`);

  const renderNetworkDropdown = () => (
    <div className="hidden sm:block relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setDropdownOpen((o) => !o)}
        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white/70 hover:bg-white/10 transition"
        aria-expanded={dropdownOpen}
        aria-haspopup="listbox"
        aria-label={isConnected ? 'Switch network' : 'Choose network'}
      >
        <span className="w-2 h-2 rounded-full bg-emerald-500/80" aria-hidden />
        {displayName}
        <span className="text-white/50" aria-hidden>▾</span>
      </button>
      {dropdownOpen && (
        <div className="absolute top-full right-0 mt-1 flex flex-col gap-1 min-w-[220px] z-50">
          <ul
            className="py-1 rounded-lg bg-black/95 border border-white/10 shadow-xl text-xs"
            role="listbox"
          >
            {supportedChainConfigs.map((cfg) => {
              const needsMetaMask = isCoinbase && CHAIN_IDS_REQUIRING_METAMASK.includes(cfg.chainId);
              return (
                <li key={cfg.chainId} role="option">
                  <button
                    type="button"
                    className="w-full text-left px-3 py-2 hover:bg-white/10 text-white/90 flex items-center gap-2"
                    onClick={() => {
                      if (needsMetaMask) {
                        setHederaUnsupportedMessage(true);
                        return;
                      }
                      if (isConnected) {
                        switchChain?.({ chainId: cfg.chainId });
                        setDropdownOpen(false);
                      } else {
                        setPreferredChainId(cfg.chainId);
                        setPreferredChainIdState(cfg.chainId);
                        setDropdownOpen(false);
                      }
                    }}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500/80" aria-hidden />
                    {cfg.name}
                    {needsMetaMask ? (
                      <span className="ml-auto text-white/40 text-[10px]">MetaMask</span>
                    ) : null}
                    {displayChainId === cfg.chainId ? (
                      <span className="ml-auto text-white/50 text-[10px]">✓</span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {hederaUnsupportedMessage && (
            <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs text-amber-200 shadow-xl">
              <p className="font-medium text-amber-100">Base Wallet doesn’t support Hedera Testnet.</p>
              <p className="mt-1 text-white/80">Connect with MetaMask (or another EVM wallet) to use Hedera Testnet.</p>
              <a
                href="https://metamask.io/download/"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-amber-200 underline hover:text-amber-100"
              >
                Get MetaMask →
              </a>
              <button
                type="button"
                className="mt-2 block text-white/60 hover:text-white/90"
                onClick={() => setHederaUnsupportedMessage(false)}
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex items-center gap-3">
      {(networkName || !isConnected) && displayName ? (
        renderNetworkDropdown()
      ) : networkName ? (
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white/70">
          <span className="w-2 h-2 rounded-full bg-emerald-500/80" aria-hidden />
          {networkName}
        </div>
      ) : null}
      {isConnected && ethBal ? (
        <div className="hidden md:block text-xs text-white/70">
          ETH {Number(formatEther(ethBal.value)).toFixed(4)}
        </div>
      ) : null}
      <div className="flex flex-col items-end gap-1 min-w-[140px]">
        {!isConnected && CHAIN_IDS_REQUIRING_METAMASK.includes(preferredChainId) && (
          <p className="text-[10px] text-amber-300/90 text-right max-w-[200px]">
            For Hedera Testnet, use <strong>MetaMask</strong> or your browser wallet — Base Wallet is not supported.
          </p>
        )}
        <Wallet />
      </div>
    </div>
  );
}
