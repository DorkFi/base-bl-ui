import keeperAbi from './abi/LendingPoolV2HederaKeeper.json';
import type { Abi } from 'viem';
import { useChainId } from 'wagmi';
import { useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { lendingPoolAddress } from './addresses';
import { hederaTestnet } from 'wagmi/chains';

const abi = keeperAbi as Abi;

export type KeeperConfig = {
  active: boolean;
  intervalSeconds: bigint;
  lastCallTime: bigint;
  callCount: bigint;
  lastScheduleAddress: `0x${string}`;
};

function keeperPoolAddress(chainId: number): `0x${string}` | undefined {
  if (chainId !== hederaTestnet.id) return undefined;
  return lendingPoolAddress(chainId);
}

export function useKeeperConfig(marketId: bigint | number | undefined) {
  const chainId = useChainId();
  const addr = keeperPoolAddress(chainId);
  const id = marketId != null ? BigInt(marketId) : undefined;
  const result = useReadContract({
    address: addr,
    abi,
    functionName: 'getKeeperConfig',
    args: id != null ? [id] : undefined,
    query: { enabled: chainId === hederaTestnet.id && addr != null && id != null },
  });
  const raw = result.data as
    | [boolean, bigint, bigint, bigint, `0x${string}`]
    | { active: boolean; intervalSeconds: bigint; lastCallTime: bigint; callCount: bigint; lastScheduleAddress: `0x${string}` }
    | undefined;
  const parsed: KeeperConfig | undefined = raw
    ? Array.isArray(raw)
      ? {
          active: raw[0],
          intervalSeconds: raw[1],
          lastCallTime: raw[2],
          callCount: raw[3],
          lastScheduleAddress: raw[4],
        }
      : {
          active: raw.active,
          intervalSeconds: raw.intervalSeconds,
          lastCallTime: raw.lastCallTime,
          callCount: raw.callCount,
          lastScheduleAddress: raw.lastScheduleAddress,
        }
    : undefined;
  return { ...result, data: result.data, keeperConfig: parsed };
}

export function useStartKeeper() {
  const chainId = useChainId();
  const addr = keeperPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const startKeeper = (marketId: bigint | number, intervalSeconds: bigint | number) => {
    if (!addr) return;
    writeContract({
      address: addr,
      abi,
      functionName: 'startKeeper',
      args: [BigInt(marketId), BigInt(intervalSeconds)],
    });
  };

  return {
    startKeeper,
    hash,
    error,
    isPending,
    isConfirming,
    isSuccess,
    reset,
    isSupported: chainId === hederaTestnet.id && addr != null,
  };
}

export function useStopKeeper() {
  const chainId = useChainId();
  const addr = keeperPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const stopKeeper = (marketId: bigint | number) => {
    if (!addr) return;
    writeContract({
      address: addr,
      abi,
      functionName: 'stopKeeper',
      args: [BigInt(marketId)],
    });
  };

  return {
    stopKeeper,
    hash,
    error,
    isPending,
    isConfirming,
    isSuccess,
    reset,
    isSupported: chainId === hederaTestnet.id && addr != null,
  };
}
