import { useChainId, useSwitchChain } from 'wagmi';
import { configByChainId } from '../config/chains';

export function NetworkBanner() {
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const config = configByChainId[chainId];
  const targetConfig = Object.values(configByChainId)[0];

  if (config) return null;

  return (
    <div className="border-t border-white/10 bg-red-500/10">
      <div className="max-w-6xl mx-auto px-4 py-2 text-sm flex items-center justify-between gap-3">
        <div>
          <span className="font-medium text-red-200">Wrong network.</span>{' '}
          <span className="text-white/70">
            Switch to {targetConfig?.name ?? 'Base Sepolia'} to continue.
          </span>
        </div>
        {targetConfig && (
          <button
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition"
            onClick={() => switchChain?.({ chainId: targetConfig.chainId })}
          >
            Switch to {targetConfig.name}
          </button>
        )}
      </div>
    </div>
  );
}
