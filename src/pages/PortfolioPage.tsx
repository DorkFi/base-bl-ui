import { useState, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card } from '../ui/Card';
import { Metric } from '../ui/Metric';
import { useAccount, useChainId } from 'wagmi';
import {
  useHealthFactorRealtime,
  useHealthFactorForMarket,
  useMarkets,
  useSupplyBalance,
  useBorrowBalance,
  useTotalCollateralRealtime,
  useTotalBorrowsRealtime,
  useOraclePrice,
  useSyncUserMarketsForPriceChange,
  useLiquidate,
  useTokenAllowance,
  useApprove,
  useMarketData,
} from '../contracts/lendingPool';
import { lendingPoolAddress } from '../contracts/addresses';
import { bucketHealthFactor, healthClass, healthLabel } from '../domain/risk';
import { getChainConfig } from '../config/chains';
import { formatUnits, isAddress, parseUnits } from 'viem';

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

function PositionRow({
  market,
  viewAddress,
  onOpenLiquidate,
}: {
  market: { marketId: bigint; symbol: string; decimals: number };
  viewAddress?: `0x${string}`;
  onOpenLiquidate?: (user: `0x${string}`, debtMarketId: bigint) => void;
}) {
  const marketId = market.marketId as bigint;
  const { data: supplyBalance } = useSupplyBalance(marketId, viewAddress);
  const { data: borrowBalance } = useBorrowBalance(marketId, viewAddress);
  const { data: hfForMarketRaw } = useHealthFactorForMarket(marketId, viewAddress);
  const { data: priceData } = useOraclePrice(marketId);
  const price = Array.isArray(priceData) ? (priceData[0] as bigint) : undefined;
  const hfForMarket =
    hfForMarketRaw != null ? Number(hfForMarketRaw) / 1e18 : null;
  const isLiquidatable =
    viewAddress != null && hfForMarket != null && hfForMarket < 1;

  const tokenScale = 10n ** BigInt(market.decimals);
  const supplyUsd =
    supplyBalance != null && price != null
      ? ((supplyBalance as bigint) * price) / tokenScale
      : null;
  const borrowUsd =
    borrowBalance != null && price != null
      ? ((borrowBalance as bigint) * price) / tokenScale
      : null;

  const supplyBig = supplyBalance as bigint | undefined;
  const borrowBig = borrowBalance as bigint | undefined;
  const hasPosition =
    (supplyBig != null && supplyBig > 0n) || (borrowBig != null && borrowBig > 0n);
  const hasBorrows = borrowBig != null && borrowBig > 0n;
  const showLiquidate = isLiquidatable && hasBorrows;

  if (!hasPosition) return null;

  return (
    <tr>
      <td className="py-3 pr-4 font-medium">{market.symbol}</td>
      <td className="py-3 pr-4 text-white/70">Supply / Borrow</td>
      <td className="py-3 pr-4 text-white/60">
        {supplyBig != null && supplyBig > 0n
          ? `${formatUnits(supplyBig, market.decimals)} / `
          : ''}
        {borrowBig != null && borrowBig > 0n
          ? formatUnits(borrowBig, market.decimals)
          : '—'}
      </td>
      <td className="py-3 pr-4 text-white/60">
        {supplyUsd != null || borrowUsd != null
          ? `${supplyUsd != null ? formatUsd(supplyUsd) : '—'} / ${
              borrowUsd != null ? formatUsd(borrowUsd) : '—'
            }`
          : '—'}
      </td>
      <td className="py-3 pr-4">
        {hfForMarket != null ? (
          <span className={healthClass(bucketHealthFactor(hfForMarket))}>
            {hfForMarket.toFixed(2)} · {healthLabel(bucketHealthFactor(hfForMarket))}
          </span>
        ) : (
          <span className="text-white/50">—</span>
        )}
      </td>
      <td className="py-3 flex flex-wrap items-center gap-2">
        <Link
          to={`/markets/${String(marketId)}`}
          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition"
        >
          Open
        </Link>
        {showLiquidate && viewAddress && onOpenLiquidate && (
          <button
            type="button"
            onClick={() => onOpenLiquidate(viewAddress, marketId)}
            className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-400/20 text-red-200 transition"
          >
            Liquidate
          </button>
        )}
      </td>
    </tr>
  );
}

function shortAddress(addr: string): string {
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

type MarketOption = { marketId: bigint; symbol: string; token: `0x${string}`; decimals: number };

function LiquidateModal({
  user,
  initialDebtMarketId,
  markets,
  onClose,
}: {
  user: `0x${string}`;
  initialDebtMarketId: bigint;
  markets: MarketOption[];
  onClose: () => void;
}) {
  const chainId = useChainId();
  const poolAddr = lendingPoolAddress(chainId);
  const [debtMarketId, setDebtMarketId] = useState<bigint>(initialDebtMarketId);
  const [collateralMarketId, setCollateralMarketId] = useState<bigint>(() => {
    const other = markets.find((m) => m.marketId != null && m.marketId !== initialDebtMarketId);
    return other?.marketId ?? markets[0]?.marketId ?? 0n;
  });
  const [debtAmount, setDebtAmount] = useState('');
  const [minCollateral, setMinCollateral] = useState('');

  const debtMarket = markets.find((m) => m.marketId === debtMarketId);
  const collateralMarket = markets.find((m) => m.marketId === collateralMarketId);
  const debtToken = debtMarket?.token;

  const { data: debtPriceData } = useOraclePrice(debtMarketId);
  const { data: collateralPriceData } = useOraclePrice(collateralMarketId);
  const { data: collateralMarketData } = useMarketData(collateralMarketId);
  const debtPrice = Array.isArray(debtPriceData) ? (debtPriceData[0] as bigint) : undefined;
  const collateralPrice = Array.isArray(collateralPriceData) ? (collateralPriceData[0] as bigint) : undefined;
  const collateralParams = (collateralMarketData as { params?: { liquidationBonusBps?: bigint } })?.params;
  const liquidationBonusBps = collateralParams?.liquidationBonusBps ?? 500n; // default 5%

  const { liquidate, isPending, error } = useLiquidate();
  const { data: allowance, refetch: refetchAllowance } = useTokenAllowance(debtToken, poolAddr);
  const { approve, isPending: approvePending, isSuccess: approveSuccess } = useApprove();
  const hasRefetchedAfterApprove = useRef(false);

  useEffect(() => {
    if (!approveSuccess) return;
    if (hasRefetchedAfterApprove.current) return;
    hasRefetchedAfterApprove.current = true;
    refetchAllowance();
    const t1 = window.setTimeout(() => refetchAllowance(), 500);
    const t2 = window.setTimeout(() => refetchAllowance(), 1200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [approveSuccess, refetchAllowance]);

  const debtDecimals = debtMarket?.decimals ?? 6;
  const collateralDecimals = collateralMarket?.decimals ?? 8;

  const parsedDebt = (() => {
    if (!debtAmount || debtAmount === '.') return null;
    try {
      return parseUnits(debtAmount, debtDecimals);
    } catch {
      return null;
    }
  })();

  const parsedMinCollateral = (() => {
    if (!minCollateral || minCollateral === '.') return 0n;
    try {
      return parseUnits(minCollateral, collateralDecimals);
    } catch {
      return 0n;
    }
  })();

  const suggestedMinCollateral = (() => {
    if (
      !parsedDebt ||
      parsedDebt <= 0n ||
      debtPrice == null ||
      collateralPrice == null ||
      collateralPrice === 0n
    )
      return null;
    const debtScale = 10n ** BigInt(debtDecimals);
    const collateralScale = 10n ** BigInt(collateralDecimals);
    const debtValueUsd8 = (parsedDebt * debtPrice) / debtScale;
    const expectedCollateral =
      (debtValueUsd8 * (10000n + liquidationBonusBps) * collateralScale) /
      (10000n * collateralPrice);
    const withSlippage = (expectedCollateral * 98n) / 100n;
    return withSlippage;
  })();

  const suggestedMinCollateralFormatted =
    suggestedMinCollateral != null
      ? formatUnits(suggestedMinCollateral, collateralDecimals)
      : null;

  const handleUseSuggested = () => {
    if (suggestedMinCollateralFormatted != null) setMinCollateral(suggestedMinCollateralFormatted);
  };

  const handleLiquidate = () => {
    if (!parsedDebt || parsedDebt <= 0n || !debtMarket) return;
    liquidate(user, debtMarketId, collateralMarketId, parsedDebt, parsedMinCollateral);
    onClose();
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="liquidate-modal-title"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0f0f12] p-6 shadow-xl">
        <h2 id="liquidate-modal-title" className="text-lg font-semibold text-white">
          Liquidate {shortAddress(user)}
        </h2>
        <p className="mt-1 text-sm text-white/60">Repay debt and receive collateral.</p>
        <p className="mt-1 text-xs text-white/50">
          You may need to approve the debt token once before executing the liquidation.
        </p>
        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Debt market
            </label>
            <select
              value={String(debtMarketId)}
              onChange={(e) => setDebtMarketId(BigInt(e.target.value))}
              className="mt-2 w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {markets.filter((m) => m.marketId != null).map((m) => (
                <option key={String(m.marketId)} value={String(m.marketId)}>
                  {m.symbol}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Collateral market
            </label>
            <select
              value={String(collateralMarketId)}
              onChange={(e) => setCollateralMarketId(BigInt(e.target.value))}
              className="mt-2 w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-white focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            >
              {markets.filter((m) => m.marketId != null).map((m) => (
                <option key={String(m.marketId)} value={String(m.marketId)}>
                  {m.symbol}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Debt amount ({debtMarket?.symbol ?? '—'})
            </label>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={debtAmount}
              onChange={(e) => setDebtAmount(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-white placeholder:text-white/40 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Min collateral received ({collateralMarket?.symbol ?? '—'})
            </label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                inputMode="decimal"
                placeholder={
                  suggestedMinCollateralFormatted != null
                    ? `Suggested: ${suggestedMinCollateralFormatted}`
                    : '0'
                }
                value={minCollateral}
                onChange={(e) => setMinCollateral(e.target.value)}
                className="flex-1 rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-white placeholder:text-white/40 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              {suggestedMinCollateralFormatted != null && (
                <button
                  type="button"
                  onClick={handleUseSuggested}
                  className="shrink-0 rounded-xl border border-indigo-500/50 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20"
                  title="Use suggested min (98% of expected with liquidation bonus)"
                >
                  Use suggested
                </button>
              )}
            </div>
            {suggestedMinCollateralFormatted != null && (
              <p className="mt-1 text-xs text-white/50">
                Suggested is ~98% of expected collateral (2% slippage).
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 flex gap-3">
          {allowance != null && parsedDebt != null && (allowance as bigint) < parsedDebt ? (
            <button
              type="button"
              className="flex-1 rounded-xl bg-amber-500/20 py-3 text-sm font-medium text-amber-200 transition hover:bg-amber-500/30 border border-amber-400/20 disabled:opacity-50 disabled:pointer-events-none"
              onClick={() =>
                debtMarket && poolAddr && parsedDebt && approve(debtMarket.token, poolAddr, parsedDebt)
              }
              disabled={!debtMarket || !poolAddr || !parsedDebt || approvePending}
            >
              {approvePending ? 'Confirming…' : 'Approve debt token'}
            </button>
          ) : (
            <button
              type="button"
              className="flex-1 rounded-xl bg-red-500/20 py-3 text-sm font-medium text-red-200 transition hover:bg-red-500/30 border border-red-400/20 disabled:opacity-50 disabled:pointer-events-none"
              onClick={handleLiquidate}
              disabled={!parsedDebt || parsedDebt <= 0n || isPending}
            >
              {isPending ? 'Confirming…' : 'Execute liquidation'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/20 bg-white/5 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10"
          >
            Cancel
          </button>
        </div>
        {error && <p className="mt-3 text-sm text-red-400">{error.message}</p>}
      </div>
    </div>
  );
}

export function PortfolioPage() {
  const { address: connectedAddress } = useAccount();
  const { address: addressParam } = useParams<{ address?: string }>();
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const { data: markets } = useMarkets();

  const addressParamValid =
    addressParam != null && isAddress(addressParam)
      ? (addressParam as `0x${string}`)
      : undefined;
  const viewAddress = addressParamValid ?? connectedAddress ?? undefined;

  const { syncUserMarketsForPriceChange, isPending: isSyncPending, error: syncError } =
    useSyncUserMarketsForPriceChange();
  const { data: totalCollateralRaw } = useTotalCollateralRealtime(viewAddress);
  const { data: totalBorrowsRaw } = useTotalBorrowsRealtime(viewAddress);
  const { data: hfRaw } = useHealthFactorRealtime(viewAddress);

  const hf = formatHf(hfRaw as bigint | undefined);
  const bucket = hf == null ? null : bucketHealthFactor(hf);

  const totalSupplied =
    totalCollateralRaw != null ? formatUsd(totalCollateralRaw as bigint) : '—';
  const totalBorrowed =
    totalBorrowsRaw != null ? formatUsd(totalBorrowsRaw as bigint) : '—';

  const positions = markets ?? [];
  const isViewingByLink = addressParamValid != null;
  const showConnectPrompt = !viewAddress && !addressParam;
  const invalidAddress = addressParam != null && !isAddress(addressParam);
  const [liquidateTarget, setLiquidateTarget] = useState<{
    user: `0x${string}`;
    debtMarketId: bigint;
  } | null>(null);

  const handleRefresh = () => {
    if (viewAddress) syncUserMarketsForPriceChange(viewAddress);
  };

  return (
    <div className="space-y-6">
      {invalidAddress && (
        <p className="text-amber-400 text-sm">Invalid address in URL. Check the link.</p>
      )}
      {syncError && (
        <p className="text-red-400 text-sm">{syncError.message}</p>
      )}
      <Card
        title="Portfolio"
        right={
          viewAddress ? (
            <div className="flex items-center gap-2">
              {isViewingByLink ? (
                <span className="text-xs text-white/50" title={viewAddress}>
                  {shortAddress(viewAddress)}
                </span>
              ) : null}
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isSyncPending}
                className="rounded-lg px-3 py-1.5 text-sm font-medium bg-white/10 hover:bg-white/15 text-white/90 transition disabled:opacity-50 disabled:pointer-events-none"
                title="Sync user markets for price change"
              >
                {isSyncPending ? 'Syncing…' : 'Refresh'}
              </button>
            </div>
          ) : undefined
        }
      >
        {showConnectPrompt ? (
          <div className="text-white/70">Connect your wallet to see your portfolio.</div>
        ) : !viewAddress ? (
          <div className="text-white/70">Use a valid address in the URL, e.g. /portfolio/0x…</div>
        ) : (
          <div className="grid sm:grid-cols-4 gap-4">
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
            />
            <Metric label="Net APY" value="—" hint="(yield − cost) / collateral" />
          </div>
        )}
      </Card>

      <Card title="Positions">
        {!config ? (
          <div className="text-white/70">Unsupported network. Switch to Base Sepolia or Hedera Testnet.</div>
        ) : !markets?.length ? (
          <div className="text-white/70">No markets. Loading…</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-white/60">
                <tr className="text-left">
                  <th className="py-2 pr-4">Market</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Balance</th>
                  <th className="py-2 pr-4">Balance (USD)</th>
                  <th className="py-2 pr-4">Health factor</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {positions.map((m) =>
                  m.marketId != null ? (
                    <PositionRow
                      key={m.token}
                      market={{
                        marketId: m.marketId,
                        symbol: m.symbol,
                        decimals: m.decimals,
                      }}
                      viewAddress={viewAddress}
                      onOpenLiquidate={(user, debtMarketId) =>
                        setLiquidateTarget({ user, debtMarketId })
                      }
                    />
                  ) : null
                )}
              </tbody>
            </table>
            <div className="mt-4 text-xs text-white/50">
              Only markets with supply or borrow positions are shown.
            </div>
          </div>
        )}
      </Card>
      {liquidateTarget && positions.length > 0 && (
        <LiquidateModal
          user={liquidateTarget.user}
          initialDebtMarketId={liquidateTarget.debtMarketId}
          markets={positions
            .filter((m): m is typeof m & { marketId: bigint } => m.marketId != null)
            .map((m) => ({ marketId: m.marketId, symbol: m.symbol, token: m.token, decimals: m.decimals }))}
          onClose={() => setLiquidateTarget(null)}
        />
      )}
    </div>
  );
}
