import { useParams } from 'react-router-dom';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Card } from '../ui/Card';
import { Metric } from '../ui/Metric';
import { DorkFiButton } from '../ui/DorkFiButton';
import { Input } from '../ui/Input';
import { H2, Caption } from '../ui/Typography';
import { useAccount, useChainId } from 'wagmi';
import {
  useHealthFactorRealtime,
  useMarkets,
  useSupplyBalance,
  useBorrowBalance,
  useMaxBorrow,
  useAvailableLiquidity,
  useMarketData,
  useOraclePrice,
  useTokenBalance,
  useTokenAllowance,
  useDeposit,
  useDepositWithPermit,
  useWithdraw,
  useBorrow,
  useRepay,
  useApprove,
} from '../contracts/lendingPool';
import { bucketHealthFactor, healthClass, healthLabel } from '../domain/risk';
import { lendingPoolAddress } from '../contracts/addresses';
import { getChainConfig, unsupportedNetworkMessage } from '../config/chains';
import { formatUnits, parseUnits } from 'viem';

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

function tryParseAmount(value: string, decimals: number): bigint | null {
  if (!value || value === '.') return null;
  try {
    return parseUnits(value, decimals);
  } catch {
    return null;
  }
}

type FormVariant = 'primary' | 'borrow' | 'withdraw' | 'mint' | 'secondary';

function FormCard({
  title,
  cta,
  symbol,
  decimals,
  onAction,
  maxAmount,
  disabled,
  isPending,
  error,
  resetWhen,
  variant = 'primary',
}: {
  title: string;
  cta: string;
  symbol: string;
  decimals: number;
  onAction: (amount: bigint) => void;
  maxAmount?: bigint;
  disabled?: boolean;
  isPending?: boolean;
  error?: string;
  /** When this transitions to true, clear the amount input */
  resetWhen?: boolean;
  variant?: FormVariant;
}) {
  const [amount, setAmount] = useState('');
  const prevResetWhen = useRef(resetWhen);
  useEffect(() => {
    if (resetWhen && !prevResetWhen.current) setAmount('');
    prevResetWhen.current = Boolean(resetWhen);
  }, [resetWhen]);

  const parsed = tryParseAmount(amount, decimals);
  const canSubmit = parsed != null && parsed > 0n && !disabled && !isPending;

  return (
    <div className="rounded-2xl border border-ocean-teal/20 bg-slate-900/50 p-4">
      <div className="font-semibold dorkfi-text-primary">{title}</div>
      <label className="block mt-3 text-xs text-muted-foreground">Amount ({symbol})</label>
      <div className="mt-1 flex items-center gap-2">
        <Input
          className="py-2"
          placeholder="0.0"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <DorkFiButton
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => maxAmount != null && setAmount(formatUnits(maxAmount, decimals))}
        >
          Max
        </DorkFiButton>
      </div>
      <DorkFiButton
        type="button"
        variant={variant}
        className="mt-3 w-full"
        onClick={() => parsed != null && onAction(parsed)}
        disabled={!canSubmit}
      >
        {isPending ? 'Confirming…' : cta}
      </DorkFiButton>
      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}
    </div>
  );
}

function RiskItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 border border-ocean-teal/15 p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

export function MarketDetailPage() {
  const { marketId: marketIdParam } = useParams();
  const marketIdBig = marketIdParam != null ? BigInt(marketIdParam) : undefined;

  const { isConnected } = useAccount();
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const { data: markets } = useMarkets();
  const market = markets?.find((m) => m.marketId === marketIdBig);

  const marketId = market?.marketId ?? undefined;
  const poolAddr = lendingPoolAddress(chainId);

  const { data: hfRaw, refetch: refetchHf } = useHealthFactorRealtime();
  const { data: supplyBalance, refetch: refetchSupplyBalance } = useSupplyBalance(marketId);
  const { data: borrowBalance, refetch: refetchBorrowBalance } = useBorrowBalance(marketId);
  const { data: maxBorrow, refetch: refetchMaxBorrow } = useMaxBorrow(marketId);
  const { data: liquidity, refetch: refetchLiquidity } = useAvailableLiquidity(marketId);
  const { data: marketData } = useMarketData(marketId);
  const { data: priceData } = useOraclePrice(marketId);
  const { data: tokenBalance, refetch: refetchTokenBalance } = useTokenBalance(market?.token);
  const { data: allowance, refetch: refetchAllowance } = useTokenAllowance(market?.token, poolAddr);

  const refetchBalances = useCallback(() => {
    refetchHf();
    refetchSupplyBalance();
    refetchBorrowBalance();
    refetchMaxBorrow();
    refetchLiquidity();
    refetchTokenBalance();
    refetchAllowance();
  }, [
    refetchHf,
    refetchSupplyBalance,
    refetchBorrowBalance,
    refetchMaxBorrow,
    refetchLiquidity,
    refetchTokenBalance,
    refetchAllowance,
  ]);

  const { deposit, isPending: depositPending, error: depositError, isSuccess: depositSuccess } = useDeposit();
  const {
    depositWithPermit,
    isPending: permitDepositPending,
    error: permitDepositError,
    isSuccess: permitDepositSuccess,
  } = useDepositWithPermit(market?.token, marketId);
  const { withdraw, isPending: withdrawPending, error: withdrawError, isSuccess: withdrawSuccess } = useWithdraw();
  const { borrow, isPending: borrowPending, error: borrowError, isSuccess: borrowSuccess } = useBorrow();
  const { repay, isPending: repayPending, error: repayError, isSuccess: repaySuccess } = useRepay();
  const { approve, isPending: approvePending, isSuccess: approveSuccess } = useApprove();
  const hasRefetchedAfterApprove = useRef(false);
  const prevWithdrawSuccess = useRef(false);
  const prevDepositSuccess = useRef(false);

  const depositJustSucceeded = depositSuccess || permitDepositSuccess;

  const txJustConfirmed =
    depositSuccess || permitDepositSuccess || withdrawSuccess || borrowSuccess || repaySuccess;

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

  useEffect(() => {
    if (!txJustConfirmed) return;
    refetchBalances();
    const t1 = window.setTimeout(refetchBalances, 500);
    const t2 = window.setTimeout(refetchBalances, 1200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [txJustConfirmed, refetchBalances]);

  useEffect(() => {
    if (depositJustSucceeded && !prevDepositSuccess.current) {
      prevDepositSuccess.current = true;
      refetchBalances();
      const t1 = window.setTimeout(refetchBalances, 400);
      const t2 = window.setTimeout(refetchBalances, 1000);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    if (!depositJustSucceeded) prevDepositSuccess.current = false;
  }, [depositJustSucceeded, refetchBalances]);

  useEffect(() => {
    if (withdrawSuccess && !prevWithdrawSuccess.current) {
      prevWithdrawSuccess.current = true;
      refetchBalances();
      const t1 = window.setTimeout(refetchBalances, 400);
      const t2 = window.setTimeout(refetchBalances, 1000);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    if (!withdrawSuccess) prevWithdrawSuccess.current = false;
  }, [withdrawSuccess, refetchBalances]);

  const tokenPermit = Boolean(market?.token && config?.tokens?.[market.token]?.permit);
  const isToken = Boolean(market?.token && config?.tokens?.[market.token]?.isToken);

  const hf = formatHf(hfRaw as bigint | undefined);
  const bucket = hf == null ? null : bucketHealthFactor(hf);
  const price = Array.isArray(priceData) ? (priceData[0] as bigint) : undefined;
  const mktData = marketData as { params?: { collateralFactorBps: bigint; liquidationThresholdBps: bigint; liquidationBonusBps: bigint } } | undefined;
  const params = mktData?.params;

  const decimals = market?.decimals ?? 18;
  const tokenScale = 10n ** BigInt(decimals);
  const supplyBalanceUsd =
    supplyBalance != null && price != null
      ? ((supplyBalance as bigint) * price) / tokenScale
      : null;
  const borrowBalanceUsd =
    borrowBalance != null && price != null
      ? ((borrowBalance as bigint) * price) / tokenScale
      : null;
  const allowanceBig = allowance as bigint | undefined;
  const tokenBalanceBig = tokenBalance as bigint | undefined;
  const supplyBalanceBig = supplyBalance as bigint | undefined;
  const borrowBalanceBig = borrowBalance as bigint | undefined;

  const handleDeposit = async (amount: bigint) => {
    if (!market || !poolAddr) return;
    if (allowanceBig != null && allowanceBig < amount) {
      if (tokenPermit) {
        await depositWithPermit(amount);
      } else {
        approve(market.token, poolAddr, amount);
      }
    } else {
      deposit(resolvedMarketId, amount);
    }
  };

  const handleRepay = async (amount: bigint) => {
    if (!market || !poolAddr) return;
    if (allowanceBig != null && allowanceBig < amount) {
      approve(market.token, poolAddr, amount);
    } else {
      repay(resolvedMarketId, amount);
    }
  };

  const [isRefreshing, setIsRefreshing] = useState(false);
  const handleRefresh = () => {
    setIsRefreshing(true);
    refetchBalances();
    window.setTimeout(() => setIsRefreshing(false), 1200);
  };

  if (!config) {
    return (
      <div className="text-white/70">{unsupportedNetworkMessage()}</div>
    );
  }

  if (!market || market.marketId == null) {
    return (
      <div className="text-white/70">
        {markets ? `Market #${marketIdParam} not found.` : 'Loading…'}
      </div>
    );
  }

  const resolvedMarketId = market.marketId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Caption>Market</Caption>
          <H2 className="mb-0">
            {market.symbol}{' '}
            <span className="text-muted-foreground text-base font-normal">{market.symbol}</span>
          </H2>
        </div>

        <div className="text-sm">
          <span className="text-muted-foreground">Health factor: </span>
          {isConnected && hf != null ? (
            <span className={healthClass(bucket!)}>
              {hf.toFixed(2)} · {healthLabel(bucket!)}
            </span>
          ) : (
            <span className="text-white/50">—</span>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {!isToken && (
          <Card
            title="Supply"
            right={
              <DorkFiButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                title="Refresh balances"
              >
                {isRefreshing ? 'Refreshing…' : 'Refresh'}
              </DorkFiButton>
            }
          >
            <div className="grid sm:grid-cols-3 gap-4">
              <Metric
                label="Your supply"
                value={
                  supplyBalanceBig != null
                    ? `${formatUnits(supplyBalanceBig, decimals)} ${market.symbol}`
                    : '—'
                }
              />
              <Metric
                label="Supply (USD)"
                value={supplyBalanceUsd != null ? formatUsd(supplyBalanceUsd as bigint) : '—'}
              />
              <Metric label="Supply APY" value="—" hint="Derived from depositIndex" />
            </div>

            <div className="mt-6 grid sm:grid-cols-2 gap-4">
              <FormCard
                title="Deposit"
                cta={
                  allowanceBig != null && tokenBalanceBig != null && allowanceBig < tokenBalanceBig
                    ? tokenPermit
                      ? 'Permit + Deposit'
                      : 'Approve + Deposit'
                    : 'Deposit'
                }
                symbol={market.symbol}
                decimals={decimals}
                onAction={handleDeposit}
                maxAmount={tokenBalanceBig}
                disabled={!isConnected}
                isPending={depositPending || approvePending || permitDepositPending}
                error={depositError?.message ?? permitDepositError?.message}
                resetWhen={depositSuccess || permitDepositSuccess}
                variant="primary"
              />
              <FormCard
                title="Withdraw"
                cta="Withdraw"
                symbol={market.symbol}
                decimals={decimals}
                onAction={(amount) => withdraw(resolvedMarketId, amount)}
                maxAmount={supplyBalanceBig}
                disabled={!isConnected}
                isPending={withdrawPending}
                error={withdrawError?.message}
                resetWhen={withdrawSuccess}
                variant="withdraw"
              />
            </div>

            {params && (
              <details className="mt-6">
                <summary className="cursor-pointer text-muted-foreground hover:text-white">
                  Risk parameters
                </summary>
                <div className="mt-3 grid sm:grid-cols-3 gap-4 text-sm">
                  <RiskItem
                    label="Max LTV"
                    value={`${Number(params.collateralFactorBps) / 100}%`}
                  />
                  <RiskItem
                    label="Liquidation threshold"
                    value={`${Number(params.liquidationThresholdBps) / 100}%`}
                  />
                  <RiskItem
                    label="Liquidation bonus"
                    value={`${Number(params.liquidationBonusBps) / 100}%`}
                  />
                </div>
              </details>
            )}
          </Card>
        )}

        <Card
          title={isToken ? 'Mint' : 'Borrow'}
          right={
            <DorkFiButton
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleRefresh}
              disabled={isRefreshing}
              title="Refresh balances"
            >
              {isRefreshing ? 'Refreshing…' : 'Refresh'}
            </DorkFiButton>
          }
        >
          <div className="grid sm:grid-cols-4 gap-4">
            <Metric
              label={isToken ? 'Your mint' : 'Your borrow'}
              value={
                borrowBalanceBig != null
                  ? `${formatUnits(borrowBalanceBig, decimals)} ${market.symbol}`
                  : '—'
              }
            />
            <Metric
              label={isToken ? 'Mint (USD)' : 'Borrow (USD)'}
              value={borrowBalanceUsd != null ? formatUsd(borrowBalanceUsd) : '—'}
            />
            <Metric
              label={isToken ? 'Max mint' : 'Max borrow'}
              value={
                maxBorrow != null
                  ? `${formatUnits(maxBorrow as bigint, decimals)} ${market.symbol}`
                  : '—'
              }
            />
            <Metric
              label="Liquidity"
              value={
                liquidity != null
                  ? `${formatUnits(liquidity as bigint, decimals)} ${market.symbol}`
                  : '—'
              }
            />
          </div>

          <div className="mt-6 grid sm:grid-cols-2 gap-4">
            <FormCard
              title={isToken ? 'Mint' : 'Borrow'}
              cta={isToken ? 'Mint' : 'Borrow'}
              symbol={market.symbol}
              decimals={decimals}
              onAction={(amount) => borrow(resolvedMarketId, amount)}
              maxAmount={
                (() => {
                  const supply = liquidity as bigint | undefined;
                  const maxBorrowToken = maxBorrow as bigint | undefined;
                  if (supply != null && maxBorrowToken != null) {
                    return supply < maxBorrowToken ? supply : maxBorrowToken;
                  }
                  return maxBorrowToken ?? supply ?? undefined;
                })()
              }
              disabled={!isConnected}
              isPending={borrowPending}
              error={borrowError?.message}
              variant={isToken ? 'mint' : 'borrow'}
            />
            <FormCard
              title={isToken ? 'Burn' : 'Repay'}
              cta={
                allowanceBig != null && borrowBalanceBig != null && allowanceBig < borrowBalanceBig
                  ? isToken
                    ? 'Approve + Burn'
                    : 'Approve + Repay'
                  : isToken
                    ? 'Burn'
                    : 'Repay'
              }
              symbol={market.symbol}
              decimals={decimals}
              onAction={handleRepay}
              maxAmount={
                tokenBalanceBig != null && borrowBalanceBig != null
                  ? tokenBalanceBig < borrowBalanceBig
                    ? tokenBalanceBig
                    : borrowBalanceBig
                  : borrowBalanceBig ?? tokenBalanceBig ?? undefined
              }
              disabled={!isConnected}
              isPending={repayPending || approvePending}
              error={repayError?.message}
              variant="secondary"
            />
          </div>

          <div className="mt-6 text-xs text-muted-foreground">
            {isToken
              ? 'Mint and burn use the same mechanics as borrow and repay.'
              : 'Withdraw/borrow may be limited if it would reduce health factor below 1.0.'}
          </div>
        </Card>
      </div>
    </div>
  );
}
