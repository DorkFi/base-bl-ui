import { Wallet } from '@coinbase/onchainkit/wallet';
import { useAccount, useBalance } from 'wagmi';
import { formatEther } from 'viem';
import { CHAIN_IDS_REQUIRING_METAMASK } from '../config/chains';
import { getPreferredChainId } from '../utils/preferredChain';
import { NetworkSelector } from './NetworkSelector';

export function WalletBar() {
  const { address, isConnected } = useAccount();
  const { data: ethBal } = useBalance({
    address,
    query: { enabled: Boolean(address) },
  });
  const preferredChainId = getPreferredChainId();

  return (
    <div className="flex items-center gap-3">
      <NetworkSelector className="hidden sm:block" />
      {isConnected && ethBal ? (
        <div className="hidden md:block text-xs text-white/70">
          ETH {Number(formatEther(ethBal.value)).toFixed(4)}
        </div>
      ) : null}
      <div className="flex flex-col items-end gap-1 min-w-[140px]">
        {!isConnected && CHAIN_IDS_REQUIRING_METAMASK.includes(preferredChainId) ? (
          <p className="text-[10px] text-amber-300/90 text-right max-w-[200px]">
            For Hedera Testnet, use <strong>MetaMask</strong> or your browser wallet — Base Wallet is not supported.
          </p>
        ) : null}
        <Wallet />
      </div>
    </div>
  );
}
