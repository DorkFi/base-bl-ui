import atokenAbi from './abi/AToken.json';
import type { Abi } from 'viem';
import { useChainId } from 'wagmi';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { atokenAddress } from './addresses';

const abi = atokenAbi as Abi;

export function useAtokenBalance(
  userAddress: `0x${string}` | undefined,
  contractAddress?: `0x${string}`
) {
  const chainId = useChainId();
  const addr = contractAddress ?? atokenAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    query: { enabled: Boolean(addr && userAddress) },
  });
}

export function useAtokenSymbol(contractAddress?: `0x${string}`) {
  const chainId = useChainId();
  const addr = contractAddress ?? atokenAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'symbol',
    query: { enabled: Boolean(addr) },
  });
}

export function useAtokenDecimals(contractAddress?: `0x${string}`) {
  const chainId = useChainId();
  const addr = contractAddress ?? atokenAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'decimals',
    query: { enabled: Boolean(addr) },
  });
}

export function useAtokenMint(contractAddress?: `0x${string}`) {
  const chainId = useChainId();
  const addr = contractAddress ?? atokenAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const mint = (to: `0x${string}`, amount: bigint) => {
    if (!addr) return;
    writeContract({ address: addr, abi, functionName: 'mint', args: [to, amount] });
  };

  return { mint, hash, error, isPending, isConfirming, isSuccess };
}
