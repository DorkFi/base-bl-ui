import lendingPoolAbi from './abi/LendingPoolV2.json';
import type { Abi } from 'viem';

const abi = lendingPoolAbi as Abi;
import erc20Abi from './abi/ERC20.json';
import oracleAbi from './abi/Oracle.json';
import { useState, useCallback } from 'react';
import {
  useAccount,
  useChainId,
  usePublicClient,
  useReadContract,
  useReadContracts,
  useSignTypedData,
  useWriteContract,
  useWaitForTransactionReceipt,
} from 'wagmi';
import { parseSignature } from 'viem';
import { lendingPoolAddress, oracleAddress, getTokenConfig } from './addresses';

/** Parse signature from signTypedData; handles r,s,v (65 bytes), v,r,s (65 bytes), compact (64 bytes), and wrapped (first/last 130/128 chars). */
function parsePermitSignature(signatureHex: `0x${string}`): { v: number; r: `0x${string}`; s: `0x${string}` } {
  let hex = signatureHex.slice(2);
  // Wrapped payload (e.g. Coinbase): try first 130 chars, then last 130 (65-byte sig often at start)
  if (hex.length > 130) {
    const first130 = hex.slice(0, 130);
    const last130 = hex.slice(-130);
    for (const candidate of [first130, last130]) {
      const result = tryParseSig65(candidate);
      if (result) return result;
    }
    hex = last130; // fallback for final 128-char compact try
  }
  if (hex.length > 128 && hex.length < 130) hex = hex.slice(-128);
  return tryParseSig65(hex) ?? tryParseSig64(hex) ?? (() => { throw new Error(`Invalid signature length: ${signatureHex.length - 2} hex chars`); })();
}

function tryParseSig65(hex: string): { v: number; r: `0x${string}`; s: `0x${string}` } | null {
  if (hex.length !== 130) return null;
  try {
    const parsed = parseSignature((`0x${hex}`) as `0x${string}`);
    const v = parsed.v != null ? Number(parsed.v) : 27 + (parsed.yParity ?? 0);
    return { v, r: parsed.r, s: parsed.s };
  } catch {
    const vByte = parseInt(hex.slice(0, 2), 16);
    const v = vByte === 27 || vByte === 28 ? vByte : 27 + (vByte & 1);
    return { v, r: (`0x${hex.slice(2, 66)}`) as `0x${string}`, s: (`0x${hex.slice(66, 130)}`) as `0x${string}` };
  }
}

function tryParseSig64(hex: string): { v: number; r: `0x${string}`; s: `0x${string}` } | null {
  if (hex.length !== 128) return null;
  const r = (`0x${hex.slice(0, 64)}`) as `0x${string}`;
  const sFirstByte = parseInt(hex.slice(64, 66), 16);
  const yParity = (sFirstByte >> 7) & 1;
  const s = (`0x${(sFirstByte & 0x7f).toString(16).padStart(2, '0')}${hex.slice(66, 128)}`) as `0x${string}`;
  return { v: 27 + yParity, r, s };
}
import { getChainConfig } from '../config/chains';
import { env } from '../runtime/env';

export type MarketInfo = {
  token: `0x${string}`;
  symbol: string;
  decimals: number;
  marketId: bigint | null; // null when marketIdByToken failed (token not yet on-chain)
  nToken: `0x${string}`;
};

export function useHealthFactor() {
  const { address } = useAccount();
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getHealthFactor',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(addr && address) },
  });
}

export function useHealthFactorRealtime(overrideAddress?: `0x${string}`) {
  const { address: connectedAddress } = useAccount();
  const address = overrideAddress ?? connectedAddress;
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getHealthFactorRealtime',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(addr && address) },
  });
}

export function useHealthFactorForMarket(
  marketId: bigint | undefined,
  overrideAddress?: `0x${string}`
) {
  const { address: connectedAddress } = useAccount();
  const address = overrideAddress ?? connectedAddress;
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getHealthFactorForMarket',
    args: address != null && marketId != null ? [address, marketId] : undefined,
    query: { enabled: Boolean(addr && address != null && marketId != null) },
  });
}

export function useTotalMarkets() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'totalMarkets',
    query: { enabled: Boolean(addr) },
  });
}

export function usePaused() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'paused',
    query: { enabled: Boolean(addr) },
  });
}

export function useMarketIdByToken(token: `0x${string}` | undefined) {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'marketIdByToken',
    args: token ? [token] : undefined,
    query: { enabled: Boolean(addr && token) },
  });
}

export function useMarkets(): { data: MarketInfo[] | undefined; isLoading: boolean } {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const config = getChainConfig(chainId);
  const tokens = config?.tokens;

  const tokenList = tokens ? Object.entries(tokens) : [];
  const marketIdContracts =
    addr && tokenList.length > 0
      ? tokenList.map(([tokenAddr]) => ({
          address: addr,
          abi,
          functionName: 'marketIdByToken' as const,
          args: [tokenAddr as `0x${string}`] as const,
        }))
      : [];

  const { data: marketIdResults, isLoading } = useReadContracts({
    contracts: marketIdContracts,
    query: { enabled: marketIdContracts.length > 0 },
  });

  const resolvedIds = (marketIdResults ?? []).map((r) =>
    r.status === 'success' && r.result != null && typeof r.result === 'bigint'
      ? r.result
      : null
  );

  const nTokenContracts =
    addr && resolvedIds.some((id) => id != null)
      ? resolvedIds
          .filter((id): id is bigint => id != null)
          .map((id) => ({
            address: addr,
            abi,
            functionName: 'getNToken' as const,
            args: [id] as const,
          }))
      : [];

  const { data: nTokenResults } = useReadContracts({
    contracts: nTokenContracts,
    query: { enabled: nTokenContracts.length > 0 },
  });

  const nTokens = (nTokenResults ?? [])
    .map((r) => (r.status === 'success' ? (r.result as `0x${string}`) : null))
    .filter((r): r is `0x${string}` => r != null);

  if (isLoading || !tokens) {
    return { data: undefined, isLoading };
  }

  // One market row per config token; marketId null when resolution failed
  let nTokenIdx = 0;
  const markets: MarketInfo[] = tokenList.map(([tokenAddr, meta], i) => {
    const id = resolvedIds[i];
    const nToken =
      id != null
        ? (nTokens[nTokenIdx++] ?? ('0x0000000000000000000000000000000000000000' as `0x${string}`))
        : ('0x0000000000000000000000000000000000000000' as `0x${string}`);
    return {
      token: tokenAddr as `0x${string}`,
      symbol: meta.symbol,
      decimals: meta.decimals,
      marketId: id ?? null,
      nToken,
    };
  });

  return { data: markets, isLoading: false };
}

export function useSupplyBalance(marketId: bigint | undefined, overrideAddress?: `0x${string}`) {
  const { address: connectedAddress } = useAccount();
  const address = overrideAddress ?? connectedAddress;
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getSupplyBalance',
    args: address && marketId != null ? [address, marketId] : undefined,
    query: { enabled: Boolean(addr && address && marketId != null) },
  });
}

export function useBorrowBalance(marketId: bigint | undefined, overrideAddress?: `0x${string}`) {
  const { address: connectedAddress } = useAccount();
  const address = overrideAddress ?? connectedAddress;
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getBorrowBalance',
    args: address && marketId != null ? [address, marketId] : undefined,
    query: { enabled: Boolean(addr && address && marketId != null) },
  });
}

export function useMaxBorrow(marketId: bigint | undefined) {
  const { address } = useAccount();
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getMaxBorrow',
    args: address && marketId != null ? [address, marketId] : undefined,
    query: { enabled: Boolean(addr && address && marketId != null) },
  });
}

export function useAvailableLiquidity(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getAvailableLiquidity',
    args: marketId != null ? [marketId] : undefined,
    query: { enabled: Boolean(addr && marketId != null) },
  });
}

export function useMarketTotalDeposits(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getMarketTotalDeposits',
    args: marketId != null ? [marketId] : undefined,
    query: { enabled: Boolean(addr && marketId != null) },
  });
}

export function useMarketTotalBorrows(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getMarketTotalBorrows',
    args: marketId != null ? [marketId] : undefined,
    query: { enabled: Boolean(addr && marketId != null) },
  });
}

export function useGlobalUser() {
  const { address } = useAccount();
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getGlobalUser',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(addr && address) },
  });
}

export function useTotalCollateralRealtime(overrideAddress?: `0x${string}`) {
  const { address: connectedAddress } = useAccount();
  const address = overrideAddress ?? connectedAddress;
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getTotalCollateralRealtime',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(addr && address) },
  });
}

export function useTotalBorrowsRealtime(overrideAddress?: `0x${string}`) {
  const { address: connectedAddress } = useAccount();
  const address = overrideAddress ?? connectedAddress;
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'getTotalBorrowsRealtime',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(addr && address) },
  });
}

export function useMarketData(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);

  return useReadContract({
    address: addr,
    abi,
    functionName: 'markets',
    args: marketId != null ? [marketId] : undefined,
    query: { enabled: Boolean(addr && marketId != null) },
  });
}

export function useOraclePrice(marketId: bigint | undefined) {
  const chainId = useChainId();
  const addr = oracleAddress(chainId);

  return useReadContract({
    address: addr,
    abi: oracleAbi,
    functionName: 'getPrice',
    args: marketId != null ? [marketId] : undefined,
    query: { enabled: Boolean(addr && marketId != null) },
  });
}

export function useSetOraclePrice() {
  const chainId = useChainId();
  const addr = oracleAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setPrice = (marketId: bigint, price: bigint) => {
    if (!addr) return;
    writeContract({
      address: addr,
      abi: oracleAbi,
      functionName: 'setPrice',
      args: [marketId, price],
    });
  };

  return { setPrice, hash, error, isPending, isConfirming, isSuccess };
}

export function useTokenBalance(token: `0x${string}` | undefined) {
  const { address } = useAccount();

  return useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: { enabled: Boolean(token && address) },
  });
}

export function useTokenAllowance(token: `0x${string}` | undefined, spender: `0x${string}` | undefined) {
  const { address } = useAccount();

  return useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: 'allowance',
    args: address && spender ? [address, spender] : undefined,
    query: { enabled: Boolean(token && spender && address) },
  });
}

/** EIP-2612 Permit typed data for permit(owner, spender, value, nonce, deadline) */
const permitTypedData = (params: {
  name: string;
  chainId: number;
  verifyingContract: `0x${string}`;
  owner: `0x${string}`;
  spender: `0x${string}`;
  value: bigint;
  nonce: bigint;
  deadline: bigint;
}) => ({
  domain: {
    name: params.name,
    version: '1',
    chainId: params.chainId,
    verifyingContract: params.verifyingContract,
  },
  types: {
    Permit: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
      { name: 'value', type: 'uint256' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
    ],
  },
  primaryType: 'Permit' as const,
  message: {
    owner: params.owner,
    spender: params.spender,
    value: params.value,
    nonce: params.nonce,
    deadline: params.deadline,
  },
});

/** Write hooks */
export function useDeposit() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const deposit = (marketId: bigint, amount: bigint) => {
    if (!addr) return;
    writeContract({ address: addr, abi, functionName: 'deposit', args: [marketId, amount] });
  };

  return { deposit, hash, error, isPending, isConfirming, isSuccess };
}

export function useDepositWithPermit(
  token: `0x${string}` | undefined,
  marketId: bigint | undefined
) {
  const chainId = useChainId();
  const { address: owner } = useAccount();
  const poolAddr = lendingPoolAddress(chainId);
  const publicClient = usePublicClient();
  const { signTypedDataAsync } = useSignTypedData();
  const { writeContractAsync, writeContract, data: writeHash, error, isPending } = useWriteContract();
  const [relayerTxHash, setRelayerTxHash] = useState<`0x${string}` | undefined>();
  const hash = writeHash ?? relayerTxHash;
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  const [isSigning, setIsSigning] = useState(false);

  const depositWithPermit = useCallback(
    async (amount: bigint) => {
      if (!token || !poolAddr || !owner || marketId == null || !publicClient) return;
      setIsSigning(true);
      try {
        const [name, nonce] = await Promise.all([
          publicClient.readContract({
            address: token,
            abi: erc20Abi,
            functionName: 'name',
          }),
          publicClient.readContract({
            address: token,
            abi: erc20Abi,
            functionName: 'nonces',
            args: [owner],
          }),
        ]);
        const deadline = BigInt(Math.floor(Date.now() / 1000) + 1200); // 20 min
        const typedData = permitTypedData({
          name: name as string,
          chainId,
          verifyingContract: token,
          owner,
          spender: poolAddr,
          value: amount,
          nonce: nonce as bigint,
          deadline,
        });
        const signature = await signTypedDataAsync(typedData);
        const { v, r, s } = parsePermitSignature(signature);

        const relayerUrl = env.depositRelayerUrl;
        if (relayerUrl) {
          // One sign only: relayer submits depositWithPermit so user doesn't confirm a tx
          const res = await fetch(relayerUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chainId,
              poolAddress: poolAddr,
              marketId: String(marketId),
              amount: String(amount),
              deadline: String(deadline),
              v,
              r,
              s,
              signature,
            }),
          });
          if (!res.ok) {
            const err = await res.text();
            throw new Error(err || `Relayer error: ${res.status}`);
          }
          const data = (await res.json()) as { hash?: string };
          if (data.hash) setRelayerTxHash(data.hash as `0x${string}`);
        } else {
          // No relayer: follow through with depositWithPermit txn — user signs the transaction (second popup)
          await writeContractAsync({
            address: poolAddr,
            abi,
            functionName: 'depositWithPermit',
            args: [marketId, amount, deadline, v, r, s],
          });
        }
      } finally {
        setIsSigning(false);
      }
    },
    [token, poolAddr, owner, marketId, chainId, publicClient, signTypedDataAsync, writeContractAsync]
  );

  return {
    depositWithPermit,
    hash,
    error,
    isPending: isSigning || isPending,
    isConfirming,
    isSuccess,
  };
}

export function useWithdraw() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const withdraw = (marketId: bigint, amount: bigint) => {
    if (!addr) return;
    writeContract({ address: addr, abi, functionName: 'withdraw', args: [marketId, amount] });
  };

  return { withdraw, hash, error, isPending, isConfirming, isSuccess };
}

export function useBorrow() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const borrow = (marketId: bigint, amount: bigint) => {
    if (!addr) return;
    writeContract({ address: addr, abi, functionName: 'borrow', args: [marketId, amount] });
  };

  return { borrow, hash, error, isPending, isConfirming, isSuccess };
}

export function useRepay() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const repay = (marketId: bigint, amount: bigint) => {
    if (!addr) return;
    writeContract({ address: addr, abi, functionName: 'repay', args: [marketId, amount] });
  };

  return { repay, hash, error, isPending, isConfirming, isSuccess };
}

export function useSyncUserMarketsForPriceChange() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const syncUserMarketsForPriceChange = (user: `0x${string}`) => {
    if (!addr) return;
    writeContract({
      address: addr,
      abi,
      functionName: 'syncUserMarketsForPriceChange',
      args: [user],
    });
  };

  return { syncUserMarketsForPriceChange, hash, error, isPending, isConfirming, isSuccess };
}

export function useLiquidate() {
  const chainId = useChainId();
  const addr = lendingPoolAddress(chainId);
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const liquidate = (
    user: `0x${string}`,
    debtMarketId: bigint,
    collateralMarketId: bigint,
    repayAmount: bigint,
    minCollateralReceived: bigint
  ) => {
    if (!addr) return;
    writeContract({
      address: addr,
      abi,
      functionName: 'liquidateCrossMarket',
      args: [user, debtMarketId, collateralMarketId, repayAmount, minCollateralReceived],
    });
  };

  return { liquidate, hash, error, isPending, isConfirming, isSuccess };
}

export function useApprove() {
  const { writeContract, data: hash, error, isPending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (token: `0x${string}`, spender: `0x${string}`, amount: bigint) => {
    writeContract({ address: token, abi: erc20Abi, functionName: 'approve', args: [spender, amount] });
  };

  return { approve, hash, error, isPending, isConfirming, isSuccess };
}
