import { Wallet } from '@coinbase/onchainkit/wallet';
import { useAccount, useBalance, useChainId } from 'wagmi';
import { base, baseSepolia } from 'wagmi/chains';
import { formatEther } from 'viem';
import { getChainConfig } from '../config/chains';

const CHAIN_NAMES: Record<number, string> = {
  [base.id]: 'Base',
  [baseSepolia.id]: 'Base Sepolia',
};

function useNetworkName(): string | null {
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  if (config) return config.name;
  return CHAIN_NAMES[chainId] ?? (chainId ? `Chain ${chainId}` : null);
}

export function WalletBar() {
  const { address, isConnected } = useAccount();
  const networkName = useNetworkName();
  const { data: ethBal } = useBalance({
    address,
    // base uses ETH as native token
    query: { enabled: Boolean(address) },
  });

  return (
    <div className="flex items-center gap-3">
      {networkName ? (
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
      {/* Drop-in Smart Wallet connect UI */}
      <div className="min-w-[140px]">
        <Wallet />
      </div>
    </div>
  );
}
