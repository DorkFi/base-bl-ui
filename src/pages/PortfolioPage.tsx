import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card } from '../ui/Card';
import { DorkFiCard } from '../ui/DorkFiCard';
import { DorkFiButton } from '../ui/DorkFiButton';
import { Input, Select } from '../ui/Input';
import { LendingActionModal, type LendingActionMode } from '../ui/LendingActionModal';
import { HealthWaterGauge } from '../ui/HealthWaterGauge';
import { H1, Body } from '../ui/Typography';
import { cn } from '../utils/cn';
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
import { getChainConfig, unsupportedNetworkMessage } from '../config/chains';
import { formatUnits, isAddress, parseUnits } from 'viem';

function formatHf(raw?: bigint): number | null {
  if (!raw) return null;
  return Number(raw) / 1e18;
}

function formatUsdNumber(n: number): string {
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function shortAddress(addr: string): string {
  if (addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function hfStatusMessage(hf: number | null): { message: string; panelClass: string } {
  if (hf == null) {
    return {
      message: 'No collateral yet. Supply assets to earn yield and borrow.',
      panelClass: 'border-slate-500/30 bg-slate-500/10',
    };
  }
  if (hf <= 1) {
    return {
      message:
        'Your health factor is at or below 1.0. Withdrawals and new borrows are blocked until you supply collateral or repay debt.',
      panelClass: 'border-red-500/40 bg-red-500/15',
    };
  }
  if (hf <= 1.05) {
    return {
      message: 'You are very close to liquidation. Repay debt or add collateral to increase your buffer.',
      panelClass: 'border-amber-500/40 bg-amber-500/15',
    };
  }
  if (hf <= 1.2) {
    return {
      message:
        'Warning: limited room before your health factor becomes critical. Consider repaying or supplying more.',
      panelClass: 'border-amber-500/40 bg-amber-500/15',
    };
  }
  return {
    message: 'Your position is healthy with room above liquidation (HF = 1.0).',
    panelClass: 'border-emerald-500/30 bg-emerald-500/10',
  };
}

function formatBufferPct(hf: number | null): string {
  if (hf == null || !Number.isFinite(hf) || hf <= 1) return '—';
  const pct = (hf - 1) * 100;
  const rounded = pct >= 10 ? pct.toFixed(0) : pct.toFixed(1);
  return `+${rounded}% buffer`;
}

type PositionSnapshot = {
  marketId: bigint;
  symbol: string;
  token: `0x${string}`;
  decimals: number;
  supply: bigint;
  borrow: bigint;
  supplyUsd: number;
  borrowUsd: number;
  hfForMarket: number | null;
};

type MarketOption = { marketId: bigint; symbol: string; token: `0x${string}`; decimals: number };

function PositionTracker({
  market,
  viewAddress,
  onUpdate,
}: {
  market: MarketOption;
  viewAddress?: `0x${string}`;
  onUpdate: (marketId: bigint, snap: PositionSnapshot | null) => void;
}) {
  const { data: supplyBalance } = useSupplyBalance(market.marketId, viewAddress);
  const { data: borrowBalance } = useBorrowBalance(market.marketId, viewAddress);
  const { data: hfForMarketRaw } = useHealthFactorForMarket(market.marketId, viewAddress);
  const { data: priceData } = useOraclePrice(market.marketId);
  const price = Array.isArray(priceData) ? (priceData[0] as bigint) : undefined;
  const supplyBig = (supplyBalance as bigint | undefined) ?? 0n;
  const borrowBig = (borrowBalance as bigint | undefined) ?? 0n;
  const hfForMarket = hfForMarketRaw != null ? Number(hfForMarketRaw) / 1e18 : null;

  useEffect(() => {
    if (supplyBig <= 0n && borrowBig <= 0n) {
      onUpdate(market.marketId, null);
      return;
    }
    const tokenScale = 10n ** BigInt(market.decimals);
    const supplyUsd =
      price != null ? Number((supplyBig * price) / tokenScale) / 1e8 : 0;
    const borrowUsd =
      price != null ? Number((borrowBig * price) / tokenScale) / 1e8 : 0;
    onUpdate(market.marketId, {
      marketId: market.marketId,
      symbol: market.symbol,
      token: market.token,
      decimals: market.decimals,
      supply: supplyBig,
      borrow: borrowBig,
      supplyUsd,
      borrowUsd,
      hfForMarket,
    });
  }, [
    supplyBig,
    borrowBig,
    price,
    hfForMarket,
    market.marketId,
    market.symbol,
    market.token,
    market.decimals,
    onUpdate,
  ]);

  return null;
}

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
  const collateralPrice = Array.isArray(collateralPriceData)
    ? (collateralPriceData[0] as bigint)
    : undefined;
  const collateralParams = (collateralMarketData as { params?: { liquidationBonusBps?: bigint } })
    ?.params;
  const liquidationBonusBps = collateralParams?.liquidationBonusBps ?? 500n;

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
    return (expectedCollateral * 98n) / 100n;
  })();

  const suggestedMinCollateralFormatted =
    suggestedMinCollateral != null
      ? formatUnits(suggestedMinCollateral, collateralDecimals)
      : null;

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
      <div className="relative w-full max-w-md rounded-2xl border border-ocean-teal/20 bg-gradient-to-br from-slate-900 to-slate-800 p-6 shadow-xl">
        <h2 id="liquidate-modal-title" className="text-lg font-semibold text-white">
          Liquidate {shortAddress(user)}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">Repay debt and receive collateral.</p>
        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Debt market
            </label>
            <Select
              value={String(debtMarketId)}
              onChange={(e) => setDebtMarketId(BigInt(e.target.value))}
              className="mt-2"
            >
              {markets.map((m) => (
                <option key={String(m.marketId)} value={String(m.marketId)}>
                  {m.symbol}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Collateral market
            </label>
            <Select
              value={String(collateralMarketId)}
              onChange={(e) => setCollateralMarketId(BigInt(e.target.value))}
              className="mt-2"
            >
              {markets.map((m) => (
                <option key={String(m.marketId)} value={String(m.marketId)}>
                  {m.symbol}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Debt amount ({debtMarket?.symbol ?? '—'})
            </label>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={debtAmount}
              onChange={(e) => setDebtAmount(e.target.value)}
              className="mt-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Min collateral received ({collateralMarket?.symbol ?? '—'})
            </label>
            <div className="mt-2 flex gap-2">
              <Input
                type="text"
                inputMode="decimal"
                placeholder={
                  suggestedMinCollateralFormatted != null
                    ? `Suggested: ${suggestedMinCollateralFormatted}`
                    : '0'
                }
                value={minCollateral}
                onChange={(e) => setMinCollateral(e.target.value)}
                className="flex-1"
              />
              {suggestedMinCollateralFormatted != null && (
                <DorkFiButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setMinCollateral(suggestedMinCollateralFormatted)}
                >
                  Use suggested
                </DorkFiButton>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6 flex gap-3">
          {allowance != null && parsedDebt != null && (allowance as bigint) < parsedDebt ? (
            <DorkFiButton
              type="button"
              variant="borrow"
              className="flex-1"
              onClick={() =>
                debtMarket && poolAddr && parsedDebt && approve(debtMarket.token, poolAddr, parsedDebt)
              }
              disabled={!debtMarket || !poolAddr || !parsedDebt || approvePending}
            >
              {approvePending ? 'Confirming…' : 'Approve debt token'}
            </DorkFiButton>
          ) : (
            <DorkFiButton
              type="button"
              variant="danger"
              className="flex-1"
              onClick={() => {
                if (!parsedDebt || parsedDebt <= 0n || !debtMarket) return;
                liquidate(user, debtMarketId, collateralMarketId, parsedDebt, parsedMinCollateral);
                onClose();
              }}
              disabled={!parsedDebt || parsedDebt <= 0n || isPending}
            >
              {isPending ? 'Confirming…' : 'Execute liquidation'}
            </DorkFiButton>
          )}
          <DorkFiButton type="button" variant="ghost" className="flex-1" onClick={onClose}>
            Cancel
          </DorkFiButton>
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
  const isViewOnly = addressParamValid != null && addressParamValid !== connectedAddress;

  const { syncUserMarketsForPriceChange, isPending: isSyncPending, error: syncError } =
    useSyncUserMarketsForPriceChange();
  const { data: totalCollateralRaw } = useTotalCollateralRealtime(viewAddress);
  const { data: totalBorrowsRaw } = useTotalBorrowsRealtime(viewAddress);
  const { data: hfRaw } = useHealthFactorRealtime(viewAddress);

  const hf = formatHf(hfRaw as bigint | undefined);
  const bucket = hf == null ? null : bucketHealthFactor(hf);
  const status = hfStatusMessage(hf);

  const totalSuppliedUsd =
    totalCollateralRaw != null ? Number(totalCollateralRaw as bigint) / 1e8 : 0;
  const totalBorrowedUsd =
    totalBorrowsRaw != null ? Number(totalBorrowsRaw as bigint) / 1e8 : 0;
  const netValue = totalSuppliedUsd - totalBorrowedUsd;

  const marketOptions = useMemo(
    () =>
      (markets ?? [])
        .filter((m): m is typeof m & { marketId: bigint } => m.marketId != null)
        .map((m) => ({
          marketId: m.marketId,
          symbol: m.symbol,
          token: m.token,
          decimals: m.decimals,
        })),
    [markets]
  );

  const [positionsMap, setPositionsMap] = useState<Record<string, PositionSnapshot>>({});
  const [tab, setTab] = useState<'supplied' | 'borrowed'>('supplied');
  const [actionModal, setActionModal] = useState<{
    mode: LendingActionMode;
    marketId: bigint;
  } | null>(null);
  const [liquidateTarget, setLiquidateTarget] = useState<{
    user: `0x${string}`;
    debtMarketId: bigint;
  } | null>(null);

  const handlePositionUpdate = useMemo(() => {
    return (marketId: bigint, snap: PositionSnapshot | null) => {
      setPositionsMap((prev) => {
        const key = String(marketId);
        if (snap == null) {
          if (!(key in prev)) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        }
        const existing = prev[key];
        if (
          existing &&
          existing.supply === snap.supply &&
          existing.borrow === snap.borrow &&
          existing.supplyUsd === snap.supplyUsd &&
          existing.borrowUsd === snap.borrowUsd &&
          existing.hfForMarket === snap.hfForMarket
        ) {
          return prev;
        }
        return { ...prev, [key]: snap };
      });
    };
  }, []);

  const positions = useMemo(() => Object.values(positionsMap), [positionsMap]);
  const supplied = useMemo(
    () => positions.filter((p) => p.supply > 0n).sort((a, b) => b.supplyUsd - a.supplyUsd),
    [positions]
  );
  const borrowed = useMemo(
    () => positions.filter((p) => p.borrow > 0n).sort((a, b) => b.borrowUsd - a.borrowUsd),
    [positions]
  );
  const atRisk = useMemo(
    () =>
      positions.filter(
        (p) => p.hfForMarket != null && p.hfForMarket < 1.2 && (p.supply > 0n || p.borrow > 0n)
      ),
    [positions]
  );

  const largestSupply = supplied[0];
  const largestBorrow = borrowed[0];
  const firstMarket = marketOptions[0];
  const isHighRisk = hf != null && hf <= 1.2;
  const isCritical = hf != null && hf <= 1.0;

  const showConnectPrompt = !viewAddress && !addressParam;
  const invalidAddress = addressParam != null && !isAddress(addressParam);

  const openAction = (mode: LendingActionMode, marketId?: bigint) => {
    const id = marketId ?? firstMarket?.marketId;
    if (id == null) return;
    setActionModal({ mode, marketId: id });
  };

  const handleRefresh = () => {
    if (viewAddress) syncUserMarketsForPriceChange(viewAddress);
  };

  const handleActionSuccess = () => {
    // balances refetch inside modal; sync keeps indexes fresh
    if (viewAddress) syncUserMarketsForPriceChange(viewAddress);
  };

  const activeRows = tab === 'supplied' ? supplied : borrowed;

  return (
    <div className="space-y-6">
      {/* Trackers (no UI) */}
      {viewAddress &&
        marketOptions.map((m) => (
          <PositionTracker
            key={String(m.marketId)}
            market={m}
            viewAddress={viewAddress}
            onUpdate={handlePositionUpdate}
          />
        ))}

      <DorkFiCard hoverable={false} className="relative overflow-hidden text-center py-8 md:py-10">
        <img
          src="/lovable-uploads/DorkFi_gold_fish.png"
          alt=""
          aria-hidden
          className="pointer-events-none absolute left-4 top-3 h-12 w-12 opacity-70 bubble-float sm:h-16 sm:w-16 md:left-8"
          style={{ animationDelay: '0.5s' }}
        />
        <H1 className="mb-2 whale-gradient">Portfolio Health</H1>
        <Body className="max-w-xl mx-auto mb-0">
          {isViewOnly
            ? `Viewing ${shortAddress(viewAddress!)}`
            : 'Review supplies, borrows, and health factor across markets.'}
        </Body>
      </DorkFiCard>

      {invalidAddress && (
        <p className="text-amber-400 text-sm">Invalid address in URL. Check the link.</p>
      )}
      {syncError && <p className="text-red-400 text-sm">{syncError.message}</p>}

      {showConnectPrompt ? (
        <Card>
          <div className="text-center py-8 space-y-3">
            <H1 className="text-2xl mb-2">Connect Your Wallet</H1>
            <Body className="mb-0">Connect to see portfolio health, positions, and actions.</Body>
          </div>
        </Card>
      ) : !viewAddress ? (
        <Card>
          <div className="text-white/70">Use a valid address in the URL, e.g. /portfolio/0x…</div>
        </Card>
      ) : (
        <>
          {/* Position overview */}
          <section className="rounded-xl border-2 border-ocean-teal/30 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 shadow-xl overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-[280px,1fr] gap-6 p-5 sm:p-6 md:p-8">
              <div className="space-y-4 lg:border-r-2 lg:border-ocean-teal/20 lg:pr-8">
                <HealthWaterGauge healthFactor={hf} />
                <div className={cn('rounded-xl border-2 p-4', status.panelClass)}>
                  <p className="text-sm font-medium text-foreground">{status.message}</p>
                </div>
              </div>

              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3 border-b-2 border-ocean-teal/20 pb-4">
                  <div>
                    <h2 className="text-xl md:text-2xl font-semibold dorkfi-text-primary">
                      Position Overview
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      Health factor is your main risk number—keep it above 1.0
                    </p>
                    {isViewOnly && (
                      <p className="text-xs text-muted-foreground mt-1" title={viewAddress}>
                        {shortAddress(viewAddress)}
                      </p>
                    )}
                  </div>
                  <DorkFiButton
                    variant="ghost"
                    size="sm"
                    onClick={handleRefresh}
                    disabled={isSyncPending}
                    title="Refresh portfolio"
                  >
                    {isSyncPending ? 'Syncing…' : 'Refresh'}
                  </DorkFiButton>
                </div>

                <div className="grid sm:grid-cols-2 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/5">
                  <div className="bg-slate-900/60 p-4 sm:p-5">
                    <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Total Collateral
                    </div>
                    <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                      {formatUsdNumber(totalSuppliedUsd)}
                    </div>
                  </div>
                  <div className="bg-slate-900/60 p-4 sm:p-5">
                    <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-red-500" />
                      Total Borrowed
                    </div>
                    <div className="text-2xl font-bold text-red-400 tabular-nums">
                      {formatUsdNumber(totalBorrowedUsd)}
                    </div>
                  </div>
                  <div className="bg-slate-900/60 p-4 sm:p-5">
                    <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-cyan-400" />
                      Liquidation buffer
                    </div>
                    <div className={cn('text-2xl font-bold tabular-nums', bucket ? healthClass(bucket) : 'text-white/50')}>
                      {formatBufferPct(hf)}
                    </div>
                  </div>
                  <div className="bg-slate-900/60 p-4 sm:p-5">
                    <div className="mb-2 flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="h-2 w-2 rounded-full bg-whale-gold" />
                      Net Portfolio Value
                    </div>
                    <div
                      className={cn(
                        'text-2xl font-bold tabular-nums',
                        netValue >= 0 ? 'text-white' : 'text-red-400'
                      )}
                    >
                      {formatUsdNumber(netValue)}
                    </div>
                    {totalSuppliedUsd > 0 && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        {((netValue / totalSuppliedUsd) * 100).toFixed(1)}% of collateral value
                      </div>
                    )}
                  </div>
                </div>

                {!isViewOnly && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <DorkFiButton
                        variant={isHighRisk ? 'danger' : 'primary'}
                        size="lg"
                        className="w-full"
                        onClick={() =>
                          openAction('deposit', largestSupply?.marketId ?? firstMarket?.marketId)
                        }
                        disabled={!firstMarket}
                      >
                        Supply
                      </DorkFiButton>
                      {totalBorrowedUsd > 0 && (
                        <DorkFiButton
                          variant={isHighRisk ? 'danger-outline' : 'secondary'}
                          size="lg"
                          className="w-full"
                          onClick={() => openAction('repay', largestBorrow?.marketId)}
                          disabled={!largestBorrow}
                        >
                          Repay
                        </DorkFiButton>
                      )}
                    </div>
                    {largestSupply && (
                      <DorkFiButton
                        variant="withdraw"
                        size="lg"
                        className="w-full"
                        onClick={() => openAction('withdraw', largestSupply.marketId)}
                        disabled={isCritical}
                        title={
                          isCritical
                            ? 'Withdrawals blocked while health factor ≤ 1.0'
                            : 'Withdraw supplied assets'
                        }
                      >
                        Withdraw
                      </DorkFiButton>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Positions */}
          <Card
            title={
              <div className="flex flex-wrap items-center gap-3">
                <span>Positions</span>
                <div className="flex rounded-lg bg-white/5 p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setTab('supplied')}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-xs font-semibold transition',
                      tab === 'supplied'
                        ? 'bg-ocean-teal text-white'
                        : 'text-white/60 hover:text-white'
                    )}
                  >
                    Supplied ({supplied.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('borrowed')}
                    className={cn(
                      'px-3 py-1.5 rounded-md text-xs font-semibold transition',
                      tab === 'borrowed'
                        ? 'bg-whale-gold text-black'
                        : 'text-white/60 hover:text-white'
                    )}
                  >
                    Borrowed ({borrowed.length})
                  </button>
                </div>
              </div>
            }
          >
            {!config ? (
              <div className="text-white/70">
                {unsupportedNetworkMessage()}
              </div>
            ) : !markets?.length ? (
              <div className="text-white/70">No markets. Loading…</div>
            ) : activeRows.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <p className="text-muted-foreground">
                  {tab === 'supplied' ? 'No supplied positions yet.' : 'No borrowed positions yet.'}
                </p>
                {!isViewOnly && firstMarket && (
                  <DorkFiButton
                    variant={tab === 'supplied' ? 'primary' : 'borrow'}
                    onClick={() => openAction(tab === 'supplied' ? 'deposit' : 'borrow', firstMarket.marketId)}
                  >
                    {tab === 'supplied' ? 'Supply an asset' : 'Borrow an asset'}
                  </DorkFiButton>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-white/60">
                    <tr className="text-left">
                      <th className="py-2 pr-4">Asset</th>
                      <th className="py-2 pr-4">Balance</th>
                      <th className="py-2 pr-4">Value (USD)</th>
                      <th className="py-2 pr-4">Health</th>
                      <th className="py-2">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {activeRows.map((p) => {
                      const isLiquidatable =
                        viewAddress != null && p.hfForMarket != null && p.hfForMarket < 1 && p.borrow > 0n;
                      return (
                        <tr key={String(p.marketId)} className="hover:bg-white/5">
                          <td className="py-3 pr-4 font-medium text-ocean-teal">{p.symbol}</td>
                          <td
                            className={cn(
                              'py-3 pr-4 tabular-nums',
                              tab === 'supplied' ? 'text-emerald-300' : 'text-red-300'
                            )}
                          >
                            {formatUnits(tab === 'supplied' ? p.supply : p.borrow, p.decimals)}
                          </td>
                          <td
                            className={cn(
                              'py-3 pr-4 tabular-nums',
                              tab === 'supplied' ? 'text-emerald-300' : 'text-red-300'
                            )}
                          >
                            {formatUsdNumber(tab === 'supplied' ? p.supplyUsd : p.borrowUsd)}
                          </td>
                          <td className="py-3 pr-4">
                            {p.hfForMarket != null ? (
                              <span className={healthClass(bucketHealthFactor(p.hfForMarket))}>
                                {p.hfForMarket.toFixed(2)} ·{' '}
                                {healthLabel(bucketHealthFactor(p.hfForMarket))}
                              </span>
                            ) : (
                              <span className="text-white/50">—</span>
                            )}
                          </td>
                          <td className="py-3">
                            <div className="flex flex-wrap gap-2">
                              {!isViewOnly && tab === 'supplied' && (
                                <>
                                  <DorkFiButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openAction('deposit', p.marketId)}
                                  >
                                    Supply
                                  </DorkFiButton>
                                  <DorkFiButton
                                    variant="withdraw"
                                    size="sm"
                                    onClick={() => openAction('withdraw', p.marketId)}
                                    disabled={isCritical}
                                  >
                                    Withdraw
                                  </DorkFiButton>
                                </>
                              )}
                              {!isViewOnly && tab === 'borrowed' && (
                                <>
                                  <DorkFiButton
                                    variant="borrow-outline"
                                    size="sm"
                                    onClick={() => openAction('borrow', p.marketId)}
                                  >
                                    Borrow
                                  </DorkFiButton>
                                  <DorkFiButton
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => openAction('repay', p.marketId)}
                                  >
                                    Repay
                                  </DorkFiButton>
                                </>
                              )}
                              {isLiquidatable && viewAddress && (
                                <DorkFiButton
                                  variant="danger-outline"
                                  size="sm"
                                  onClick={() =>
                                    setLiquidateTarget({
                                      user: viewAddress,
                                      debtMarketId: p.marketId,
                                    })
                                  }
                                >
                                  Liquidate
                                </DorkFiButton>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* At risk */}
          {atRisk.length > 0 && (
            <section
              className={cn(
                'rounded-xl border-2 p-5 space-y-4',
                hf != null && hf < 1
                  ? 'border-red-500/40 bg-red-500/5'
                  : 'border-amber-500/40 bg-amber-500/5'
              )}
            >
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {hf != null && hf < 1 ? 'At Risk Positions' : 'At Risk Assets'}
                </h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Markets with health near or below the safe buffer. Supply or repay to improve HF.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-white/60">
                    <tr className="text-left">
                      <th className="py-2 pr-4">Asset</th>
                      <th className="py-2 pr-4">Supply / Borrow (USD)</th>
                      <th className="py-2 pr-4">Health</th>
                      {!isViewOnly && <th className="py-2">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {atRisk.map((p) => (
                      <tr key={`risk-${String(p.marketId)}`}>
                        <td className="py-3 pr-4 font-medium">{p.symbol}</td>
                        <td className="py-3 pr-4 text-white/70 tabular-nums">
                          {formatUsdNumber(p.supplyUsd)} / {formatUsdNumber(p.borrowUsd)}
                        </td>
                        <td className="py-3 pr-4">
                          {p.hfForMarket != null ? (
                            <span className={healthClass(bucketHealthFactor(p.hfForMarket))}>
                              {p.hfForMarket.toFixed(2)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        {!isViewOnly && (
                          <td className="py-3">
                            <DorkFiButton
                              variant="primary"
                              size="sm"
                              onClick={() => openAction('deposit', p.marketId)}
                            >
                              Supply
                            </DorkFiButton>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {actionModal && (
        <LendingActionModal
          isOpen
          mode={actionModal.mode}
          marketId={actionModal.marketId}
          onClose={() => setActionModal(null)}
          onSuccess={handleActionSuccess}
        />
      )}
      {liquidateTarget && marketOptions.length > 0 && (
        <LiquidateModal
          user={liquidateTarget.user}
          initialDebtMarketId={liquidateTarget.debtMarketId}
          markets={marketOptions}
          onClose={() => setLiquidateTarget(null)}
        />
      )}
    </div>
  );
}
