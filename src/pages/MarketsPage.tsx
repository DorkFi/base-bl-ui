import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../ui/Card';
import { DorkFiCard } from '../ui/DorkFiCard';
import { DorkFiButton } from '../ui/DorkFiButton';
import { LendingActionModal, type LendingActionMode } from '../ui/LendingActionModal';
import { Metric } from '../ui/Metric';
import { H1, Body } from '../ui/Typography';
import { useAccount, useChainId } from 'wagmi';
import {
  useHealthFactorRealtime,
  useMarkets,
  useMarketTotalDeposits,
  useMarketTotalBorrows,
  useAvailableLiquidity,
  useTotalCollateralRealtime,
  useTotalBorrowsRealtime,
  useOraclePrice,
  useSupplyBalance,
  useBorrowBalance,
  useMarketData,
} from '../contracts/lendingPool';
import { useQueryClient } from '@tanstack/react-query';
import { bucketHealthFactor, healthClass, healthLabel } from '../domain/risk';
import { getChainConfig, isConfiguredAddress, unsupportedNetworkMessage } from '../config/chains';
import { lendingPoolAddress } from '../contracts/addresses';

function formatHf(raw?: bigint): number | null {
  if (!raw) return null;
  return Number(raw) / 1e18;
}

function formatUsd(raw: bigint): string {
  return (Number(raw) / 1e8).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function calculateAPY(
  marketData: any,
  totalDeposits: bigint | null | undefined,
  totalBorrows: bigint | null | undefined
): { supplyAPY: number | null; borrowAPY: number | null } {
  // Need market data and deposits to calculate APY
  if (!marketData || !totalDeposits || totalDeposits === 0n) {
    return { supplyAPY: null, borrowAPY: null };
  }

  // Handle array/tuple format from viem (same pattern as DebugPage)
  const raw = marketData as Record<string | number, unknown> | undefined;
  if (raw == null || typeof raw[0] === 'undefined') {
    return { supplyAPY: null, borrowAPY: null };
  }

  // params is at index 8, and is also a tuple: [borrowRate, slope, reserveFactor, ...]
  const paramsRaw = raw[8];
  
  // Try array format first, then fallback to object format
  let borrowRate: bigint | undefined;
  let slope: bigint | undefined;
  let reserveFactor: bigint | undefined;

  if (Array.isArray(paramsRaw)) {
    borrowRate = paramsRaw[0] as bigint | undefined;
    slope = paramsRaw[1] as bigint | undefined;
    reserveFactor = paramsRaw[2] as bigint | undefined;
  } else if (paramsRaw && typeof paramsRaw === 'object') {
    const paramsObj = paramsRaw as any;
    borrowRate = paramsObj.borrowRate;
    slope = paramsObj.slope;
    reserveFactor = paramsObj.reserveFactor;
  }

  // Check for undefined specifically (not falsy, since 0n is valid)
  if (borrowRate === undefined || slope === undefined || reserveFactor === undefined) {
    return { supplyAPY: null, borrowAPY: null };
  }

  // Calculate utilization: totalBorrows / totalDeposits (in 1e18 format)
  const utilization = totalBorrows && totalDeposits > 0n 
    ? (totalBorrows * 10n ** 18n) / totalDeposits 
    : 0n;

  // Borrow rate formula: borrowRate + (slope × utilization) / SCALE
  // Since borrowRate and slope are in 1e18, and utilization is in 1e18, SCALE = 1e18
  const borrowRateRaw = borrowRate + (slope * utilization) / 10n ** 18n;
  
  // Convert from 1e18 format to percentage
  const borrowAPY = Number(borrowRateRaw) / 1e16; // Divide by 1e16 to get percentage (1e18 / 100 = 1e16)

  // Supply APY = Borrow APY × (1 - reserveFactor / 1e18)
  const reserveFactorRatio = Number(reserveFactor) / 1e18;
  const supplyAPY = borrowAPY * (1 - reserveFactorRatio);

  return {
    supplyAPY: isNaN(supplyAPY) || supplyAPY < 0 ? null : supplyAPY,
    borrowAPY: isNaN(borrowAPY) || borrowAPY < 0 ? null : borrowAPY,
  };
}

function formatAPY(apy: number | null): string {
  if (apy == null) return '—';
  return `${apy.toFixed(2)}%`;
}

function MarketRow({
  market,
  isToken,
  onAction,
}: {
  market: { marketId: bigint | null; symbol: string; token: string; decimals: number };
  isToken?: boolean;
  onAction: (mode: LendingActionMode, marketId: bigint) => void;
}) {
  const marketId = market.marketId;
  const decimals = market.decimals ?? 18;
  const { data: totalDeposits } = useMarketTotalDeposits(marketId ?? undefined);
  const { data: totalBorrows } = useMarketTotalBorrows(marketId ?? undefined);
  const { data: liquidity } = useAvailableLiquidity(marketId ?? undefined);
  const { data: supplyBalance } = useSupplyBalance(marketId ?? undefined);
  const { data: borrowBalance } = useBorrowBalance(marketId ?? undefined);
  const { data: priceData } = useOraclePrice(marketId ?? undefined);
  const { data: marketData } = useMarketData(marketId ?? undefined);
  const price = Array.isArray(priceData) ? (priceData[0] as bigint) : undefined;

  // markets() no longer returns marketTotalDeposits/marketTotalBorrows; use dedicated hooks
  const marketTotalDeposits = totalDeposits as bigint | null | undefined;
  const marketTotalBorrows = totalBorrows as bigint | null | undefined;

  const { supplyAPY, borrowAPY } = calculateAPY(
    marketData,
    marketTotalDeposits,
    marketTotalBorrows
  );

  const tokenScale = 10n ** BigInt(decimals);
  const totalDepositsUsd =
    totalDeposits != null && price != null
      ? ((totalDeposits as bigint) * price) / tokenScale
      : null;
  const totalBorrowsUsd =
    totalBorrows != null && price != null
      ? ((totalBorrows as bigint) * price) / tokenScale
      : null;
  const liquidityUsd =
    liquidity != null && price != null ? ((liquidity as bigint) * price) / tokenScale : null;
  const supplyBalanceUsd =
    supplyBalance != null && price != null
      ? ((supplyBalance as bigint) * price) / tokenScale
      : null;
  const borrowBalanceUsd =
    borrowBalance != null && price != null
      ? ((borrowBalance as bigint) * price) / tokenScale
      : null;

  const cellContent = (val: string | null) => (val != null ? val : '—');

  return (
    <tr className="hover:bg-white/5">
      <td className="py-3 pr-4">
        {marketId != null ? (
          <Link to={`/markets/${String(marketId)}`} className="font-medium text-ocean-teal hover:underline">
            {market.symbol}
          </Link>
        ) : (
          <span className="font-medium text-white/60">{market.symbol}</span>
        )}
      </td>
      <td className="py-3 pr-4 text-white/80">Both</td>
      <td className="py-3 pr-4 text-white/60">{formatAPY(supplyAPY)}</td>
      <td className="py-3 pr-4 text-white/60">{formatAPY(borrowAPY)}</td>
      <td className="py-3 pr-4 text-white/60">
        {cellContent(totalDepositsUsd != null ? formatUsd(totalDepositsUsd as bigint) : null)}
      </td>
      <td className="py-3 pr-4 text-white/60">
        {cellContent(totalBorrowsUsd != null ? formatUsd(totalBorrowsUsd as bigint) : null)}
      </td>
      <td className="py-3 pr-4 text-white/80">
        {cellContent(supplyBalanceUsd != null ? formatUsd(supplyBalanceUsd as bigint) : null)}
      </td>
      <td className="py-3 pr-4 text-white/80">
        {cellContent(borrowBalanceUsd != null ? formatUsd(borrowBalanceUsd as bigint) : null)}
      </td>
      <td className="py-3 pr-4 text-white/60">
        {cellContent(liquidityUsd != null ? formatUsd(liquidityUsd as bigint) : null)}
      </td>
      <td className="py-3 pr-4">
        <span
          className={`px-2 py-1 rounded-lg text-xs ${
            marketId != null
              ? 'bg-emerald-500/10 text-emerald-200'
              : 'bg-white/10 text-white/50'
          }`}
        >
          {marketId != null ? 'Active' : 'Pending'}
        </span>
      </td>
      <td className="py-3">
        {marketId != null ? (
          <div className={isToken ? 'w-full min-w-[5rem]' : 'flex items-center gap-2'}>
            {isToken ? (
              <DorkFiButton
                variant="mint"
                size="sm"
                className="w-full"
                onClick={() => onAction('mint', marketId)}
              >
                Mint
              </DorkFiButton>
            ) : (
              <>
                <DorkFiButton
                  variant="secondary"
                  size="sm"
                  onClick={() => onAction('deposit', marketId)}
                >
                  Supply
                </DorkFiButton>
                <DorkFiButton
                  variant="borrow-outline"
                  size="sm"
                  onClick={() => onAction('borrow', marketId)}
                >
                  Borrow
                </DorkFiButton>
              </>
            )}
          </div>
        ) : (
          <span className="text-white/40 text-xs">—</span>
        )}
      </td>
    </tr>
  );
}

export function MarketsPage() {
  const queryClient = useQueryClient();
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const { data: markets, isLoading: marketsLoading } = useMarkets();
  const { data: totalCollateralRaw } = useTotalCollateralRealtime();
  const { data: totalBorrowsRaw } = useTotalBorrowsRealtime();
  const { data: hfRaw } = useHealthFactorRealtime();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [actionModal, setActionModal] = useState<{
    mode: LendingActionMode;
    marketId: bigint;
  } | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'readContract' });
    window.setTimeout(() => setIsRefreshing(false), 1200);
  };

  const handleActionSuccess = () => {
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'readContract' });
  };

  const hf = formatHf(hfRaw as bigint | undefined);
  const bucket = hf == null ? null : bucketHealthFactor(hf);

  const totalSupplied =
    totalCollateralRaw != null ? formatUsd(totalCollateralRaw as bigint) : '—';
  const totalBorrowed =
    totalBorrowsRaw != null ? formatUsd(totalBorrowsRaw as bigint) : '—';

  return (
    <div className="space-y-6">
      <DorkFiCard hoverable={false} className="relative overflow-hidden text-center py-8 md:py-10">
        <img
          src="/lovable-uploads/DorkFi_gold_fish.png"
          alt=""
          aria-hidden
          className="pointer-events-none absolute right-4 top-3 h-12 w-12 opacity-70 bubble-float sm:h-16 sm:w-16 md:right-8"
        />
        <H1 className="mb-2 whale-gradient">Markets</H1>
        <Body className="max-w-xl mx-auto mb-0">
          Supply collateral and borrow across Base markets. Track APYs, liquidity, and your positions.
        </Body>
      </DorkFiCard>

      {isConnected && (
        <Card title="Portfolio summary">
          <div className="grid sm:grid-cols-3 gap-4">
            <Metric label="Total supplied (USD)" value={totalSupplied} />
            <Metric label="Total borrowed (USD)" value={totalBorrowed} />
            <Metric
              label="Health factor"
              value={
                hf == null ? (
                  '—'
                ) : (
                  <span className={healthClass(bucket!)}>
                    {hf.toFixed(2)} · {healthLabel(bucket!)}
                  </span>
                )
              }
              hint="Red &lt; 1.0 · Orange 1.0–1.2 · Green &gt; 1.2"
            />
          </div>
        </Card>
      )}

      <Card
        title="Markets"
        right={
          <DorkFiButton
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh market data"
          >
            {isRefreshing ? 'Refreshing…' : 'Refresh'}
          </DorkFiButton>
        }
      >
        {!config ? (
          <div className="text-white/70">{unsupportedNetworkMessage()}</div>
        ) : !isConfiguredAddress(lendingPoolAddress(chainId)) ? (
          <div className="text-white/70 space-y-2">
            <p>
              Base mainnet pool address is not configured. Set{' '}
              <code className="bg-white/10 px-1 rounded text-xs">VITE_LENDING_POOL_ADDRESS_MAINNET</code>{' '}
              after deploy (see <code className="bg-white/10 px-1 rounded text-xs">docs/deployment/base-mainnet.md</code>).
            </p>
          </div>
        ) : marketsLoading ? (
          <div className="text-white/70">Loading markets…</div>
        ) : !markets?.length ? (
          <div className="text-white/70">No markets configured for this network.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-white/60">
                <tr className="text-left">
                  <th className="py-2 pr-4">Asset</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Supply APY</th>
                  <th className="py-2 pr-4">Borrow APY</th>
                  <th className="py-2 pr-4">Total supplied</th>
                  <th className="py-2 pr-4">Total borrowed</th>
                  <th className="py-2 pr-4">Your supplied</th>
                  <th className="py-2 pr-4">Your borrowed</th>
                  <th className="py-2 pr-4">Liquidity</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {markets.map((m) => (
                  <MarketRow
                    key={m.token}
                    market={m}
                    isToken={config.tokens[m.token]?.isToken === true}
                    onAction={(mode, marketId) => setActionModal({ mode, marketId })}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {actionModal && (
        <LendingActionModal
          isOpen
          mode={actionModal.mode}
          marketId={actionModal.marketId}
          onClose={() => setActionModal(null)}
          onSuccess={handleActionSuccess}
        />
      )}
    </div>
  );
}
