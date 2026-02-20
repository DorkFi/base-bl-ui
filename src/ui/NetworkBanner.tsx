import { useChainId, useSwitchChain, useAccount } from 'wagmi';
import { configByChainId, supportedChainConfigs, CHAIN_IDS_REQUIRING_METAMASK } from '../config/chains';

function isCoinbaseWallet(connector: { id?: string; name?: string } | undefined): boolean {
  if (!connector) return false;
  const id = (connector.id ?? '').toLowerCase();
  const name = (connector.name ?? '').toLowerCase();
  return id.includes('coinbase') || name.includes('coinbase');
}

export function NetworkBanner() {
  const chainId = useChainId();
  const { connector } = useAccount();
  const { switchChain } = useSwitchChain();
  const config = configByChainId[chainId];
  const isCoinbase = isCoinbaseWallet(connector);

  if (config) return null;

  const supportedNames = supportedChainConfigs.map((c) => c.name).join(' or ');

  return (
    <div className="border-t border-white/10 bg-red-500/10">
      <div className="max-w-6xl mx-auto px-4 py-2 text-sm flex items-center justify-between gap-3 flex-wrap">
        <div>
          <span className="font-medium text-red-200">Wrong network.</span>{' '}
          <span className="text-white/70">
            Switch to {supportedNames} to continue.
          </span>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {supportedChainConfigs.map((cfg) => {
            const needsMetaMask = isCoinbase && CHAIN_IDS_REQUIRING_METAMASK.includes(cfg.chainId);
            return (
              <span key={cfg.chainId} className="inline-flex flex-col items-end gap-0.5">
                <button
                  className={`px-3 py-1.5 rounded-lg transition ${needsMetaMask ? 'bg-white/5 text-white/50 cursor-not-allowed' : 'bg-white/10 hover:bg-white/15'}`}
                  onClick={needsMetaMask ? undefined : () => switchChain?.({ chainId: cfg.chainId })}
                  title={needsMetaMask ? 'Use MetaMask to switch to Hedera Testnet' : undefined}
                >
                  Switch to {cfg.name}
                </button>
                {needsMetaMask && (
                  <span className="text-[10px] text-amber-300/90">
                    Use MetaMask
                  </span>
                )}
              </span>
            );
          })}
        </div>
      </div>
      {isCoinbase && (
        <div className="max-w-6xl mx-auto px-4 pb-2">
          <p className="text-xs text-amber-200/90">
            Base Wallet doesn’t support Hedera Testnet. To use Hedera, connect with{' '}
            <a href="https://metamask.io/download/" target="_blank" rel="noopener noreferrer" className="underline hover:text-amber-100">
              MetaMask
            </a>{' '}
            or another EVM wallet.
          </p>
        </div>
      )}
    </div>
  );
}
