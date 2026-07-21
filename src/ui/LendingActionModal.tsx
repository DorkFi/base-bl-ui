import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccount, useChainId } from 'wagmi';
import { formatUnits, parseUnits } from 'viem';
import { DorkFiButton } from './DorkFiButton';
import { Input } from './Input';
import { cn } from '../utils/cn';
import { lendingPoolAddress } from '../contracts/addresses';
import { getChainConfig } from '../config/chains';
import {
  useAvailableLiquidity,
  useApprove,
  useBorrow,
  useBorrowBalance,
  useDeposit,
  useDepositWithPermit,
  useHealthFactorRealtime,
  useMarkets,
  useMaxBorrow,
  useOraclePrice,
  useRepay,
  useSupplyBalance,
  useTokenAllowance,
  useTokenBalance,
  useWithdraw,
} from '../contracts/lendingPool';
import { bucketHealthFactor, healthClass, healthLabel } from '../domain/risk';

export type LendingActionMode = 'deposit' | 'borrow' | 'mint' | 'withdraw' | 'repay';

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

function modeTitle(mode: LendingActionMode): string {
  if (mode === 'deposit') return 'supply';
  return mode;
}

function modeButtonVariant(
  mode: LendingActionMode
): 'primary' | 'borrow' | 'mint' | 'withdraw' | 'secondary' {
  if (mode === 'deposit') return 'primary';
  if (mode === 'mint') return 'mint';
  if (mode === 'withdraw') return 'withdraw';
  if (mode === 'repay') return 'secondary';
  return 'borrow';
}

function modeCta(mode: LendingActionMode, needsApprove: boolean, tokenPermit: boolean): string {
  if ((mode === 'deposit' || mode === 'repay') && needsApprove) {
    if (mode === 'deposit') return tokenPermit ? 'Permit + Supply' : 'Approve + Supply';
    return 'Approve + Repay';
  }
  if (mode === 'deposit') return 'Supply';
  if (mode === 'mint') return 'Mint';
  if (mode === 'withdraw') return 'Withdraw';
  if (mode === 'repay') return 'Repay';
  return 'Borrow';
}

function accentClasses(mode: LendingActionMode) {
  if (mode === 'borrow') {
    return {
      text: 'text-whale-gold',
      textSoft: 'text-whale-gold',
      border: 'border-whale-gold/40',
      borderSoft: 'border-whale-gold/30',
      bg: 'bg-whale-gold/10',
      dot: 'bg-whale-gold',
      hover: 'hover:bg-whale-gold/10',
      icon: 'bg-whale-gold/20 text-whale-gold',
    };
  }
  if (mode === 'mint') {
    return {
      text: 'text-pink-400',
      textSoft: 'text-pink-300',
      border: 'border-pink-500/40',
      borderSoft: 'border-pink-500/30',
      bg: 'bg-pink-500/10',
      dot: 'bg-pink-400',
      hover: 'hover:bg-pink-500/10',
      icon: 'bg-pink-500/20 text-pink-400',
    };
  }
  if (mode === 'withdraw') {
    return {
      text: 'text-orange-400',
      textSoft: 'text-orange-300',
      border: 'border-orange-500/40',
      borderSoft: 'border-orange-500/30',
      bg: 'bg-orange-500/10',
      dot: 'bg-orange-400',
      hover: 'hover:bg-orange-500/10',
      icon: 'bg-orange-500/20 text-orange-400',
    };
  }
  if (mode === 'repay') {
    return {
      text: 'text-red-400',
      textSoft: 'text-red-300',
      border: 'border-red-500/40',
      borderSoft: 'border-red-500/30',
      bg: 'bg-red-500/10',
      dot: 'bg-red-400',
      hover: 'hover:bg-red-500/10',
      icon: 'bg-red-500/20 text-red-400',
    };
  }
  return {
    text: 'text-ocean-teal',
    textSoft: 'text-ocean-teal',
    border: 'border-ocean-teal/40',
    borderSoft: 'border-ocean-teal/30',
    bg: 'bg-ocean-teal/10',
    dot: 'bg-ocean-teal',
    hover: 'hover:bg-ocean-teal/10',
    icon: 'bg-ocean-teal/20 text-ocean-teal',
  };
}

function balanceLabel(mode: LendingActionMode): string {
  if (mode === 'deposit') return 'Wallet Balance';
  if (mode === 'withdraw') return 'Your Supply';
  if (mode === 'repay') return 'Max Repayable';
  if (mode === 'mint') return 'Max Mintable';
  return 'Max Borrowable';
}

export function LendingActionModal({
  isOpen,
  onClose,
  mode,
  marketId,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  mode: LendingActionMode;
  marketId: bigint;
  onSuccess?: () => void;
}) {
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const poolAddr = lendingPoolAddress(chainId);
  const { data: markets } = useMarkets();
  const market = markets?.find((m) => m.marketId === marketId);

  const [amount, setAmount] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const { data: hfRaw, refetch: refetchHf } = useHealthFactorRealtime();
  const { data: supplyBalance, refetch: refetchSupplyBalance } = useSupplyBalance(marketId);
  const { data: borrowBalance, refetch: refetchBorrowBalance } = useBorrowBalance(marketId);
  const { data: maxBorrow, refetch: refetchMaxBorrow } = useMaxBorrow(marketId);
  const { data: liquidity, refetch: refetchLiquidity } = useAvailableLiquidity(marketId);
  const { data: priceData } = useOraclePrice(marketId);
  const { data: tokenBalance, refetch: refetchTokenBalance } = useTokenBalance(market?.token);
  const { data: allowance, refetch: refetchAllowance } = useTokenAllowance(market?.token, poolAddr);

  const { deposit, isPending: depositPending, error: depositError, isSuccess: depositSuccess } =
    useDeposit();
  const {
    depositWithPermit,
    isPending: permitDepositPending,
    error: permitDepositError,
    isSuccess: permitDepositSuccess,
  } = useDepositWithPermit(market?.token, marketId);
  const { borrow, isPending: borrowPending, error: borrowError, isSuccess: borrowSuccess } =
    useBorrow();
  const { withdraw, isPending: withdrawPending, error: withdrawError, isSuccess: withdrawSuccess } =
    useWithdraw();
  const { repay, isPending: repayPending, error: repayError, isSuccess: repaySuccess } = useRepay();
  const { approve, isPending: approvePending, isSuccess: approveSuccess } = useApprove();

  const hasRefetchedAfterApprove = useRef(false);
  const handledSuccess = useRef(false);

  const decimals = market?.decimals ?? 18;
  const tokenPermit = Boolean(market?.token && config?.tokens?.[market.token]?.permit);
  const price = Array.isArray(priceData) ? (priceData[0] as bigint) : undefined;
  const tokenBalanceBig = tokenBalance as bigint | undefined;
  const allowanceBig = allowance as bigint | undefined;
  const supplyBalanceBig = supplyBalance as bigint | undefined;
  const borrowBalanceBig = borrowBalance as bigint | undefined;
  const liquidityBig = liquidity as bigint | undefined;
  const maxBorrowBig = maxBorrow as bigint | undefined;

  const maxBorrowable =
    liquidityBig != null && maxBorrowBig != null
      ? liquidityBig < maxBorrowBig
        ? liquidityBig
        : maxBorrowBig
      : maxBorrowBig ?? liquidityBig;

  const maxRepayable =
    tokenBalanceBig != null && borrowBalanceBig != null
      ? tokenBalanceBig < borrowBalanceBig
        ? tokenBalanceBig
        : borrowBalanceBig
      : borrowBalanceBig ?? tokenBalanceBig;

  const maxAmount =
    mode === 'deposit'
      ? tokenBalanceBig
      : mode === 'withdraw'
        ? supplyBalanceBig
        : mode === 'repay'
          ? maxRepayable
          : maxBorrowable;

  const parsed = tryParseAmount(amount, decimals);
  const needsApprove =
    (mode === 'deposit' || mode === 'repay') &&
    parsed != null &&
    allowanceBig != null &&
    parsed > 0n &&
    allowanceBig < parsed;

  const tokenScale = 10n ** BigInt(decimals);
  const amountUsd =
    parsed != null && price != null ? (parsed * price) / tokenScale : null;
  const maxAmountUsd =
    maxAmount != null && price != null ? (maxAmount * price) / tokenScale : null;

  const hf = formatHf(hfRaw as bigint | undefined);
  const bucket = hf == null ? null : bucketHealthFactor(hf);
  const accent = accentClasses(mode);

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

  useEffect(() => {
    if (!isOpen) {
      setAmount('');
      setShowSuccess(false);
      handledSuccess.current = false;
      hasRefetchedAfterApprove.current = false;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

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

  const txSuccess =
    mode === 'deposit'
      ? depositSuccess || permitDepositSuccess
      : mode === 'withdraw'
        ? withdrawSuccess
        : mode === 'repay'
          ? repaySuccess
          : borrowSuccess;

  useEffect(() => {
    if (!txSuccess || handledSuccess.current) return;
    handledSuccess.current = true;
    setShowSuccess(true);
    setAmount('');
    refetchBalances();
    onSuccess?.();
    const t1 = window.setTimeout(refetchBalances, 500);
    const t2 = window.setTimeout(refetchBalances, 1200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [txSuccess, refetchBalances, onSuccess]);

  const isPending =
    depositPending ||
    permitDepositPending ||
    borrowPending ||
    withdrawPending ||
    repayPending ||
    approvePending;

  const errorMessage =
    mode === 'deposit'
      ? depositError?.message ?? permitDepositError?.message
      : mode === 'withdraw'
        ? withdrawError?.message
        : mode === 'repay'
          ? repayError?.message
          : borrowError?.message;

  const validationError = (() => {
    if (!parsed || parsed <= 0n) return null;
    if (mode === 'deposit' && tokenBalanceBig != null && parsed > tokenBalanceBig) {
      return 'Insufficient wallet balance';
    }
    if (mode === 'withdraw' && supplyBalanceBig != null && parsed > supplyBalanceBig) {
      return 'Exceeds your supply';
    }
    if (mode === 'repay' && maxRepayable != null && parsed > maxRepayable) {
      return 'Exceeds max repayable';
    }
    if (
      (mode === 'borrow' || mode === 'mint') &&
      maxBorrowable != null &&
      parsed > maxBorrowable
    ) {
      return mode === 'mint' ? 'Exceeds max mintable' : 'Exceeds max borrowable';
    }
    return null;
  })();

  const canSubmit =
    isConnected &&
    market != null &&
    parsed != null &&
    parsed > 0n &&
    !validationError &&
    !isPending &&
    !showSuccess;

  const handleQuick = (pct: number) => {
    if (maxAmount == null || maxAmount <= 0n) return;
    const value = (maxAmount * BigInt(Math.round(pct * 10000))) / 10000n;
    setAmount(formatUnits(value, decimals));
  };

  const handleSubmit = async () => {
    if (!market || !poolAddr || parsed == null || parsed <= 0n) return;

    if (mode === 'deposit') {
      if (allowanceBig != null && allowanceBig < parsed) {
        if (tokenPermit) await depositWithPermit(parsed);
        else approve(market.token, poolAddr, parsed);
      } else {
        deposit(marketId, parsed);
      }
      return;
    }

    if (mode === 'withdraw') {
      withdraw(marketId, parsed);
      return;
    }

    if (mode === 'repay') {
      if (allowanceBig != null && allowanceBig < parsed) {
        approve(market.token, poolAddr, parsed);
      } else {
        repay(marketId, parsed);
      }
      return;
    }

    borrow(marketId, parsed);
  };

  if (!isOpen) return null;

  const moreLabel =
    mode === 'deposit'
      ? 'Supply more'
      : mode === 'mint'
        ? 'Mint more'
        : mode === 'withdraw'
          ? 'Withdraw more'
          : mode === 'repay'
            ? 'Repay more'
            : 'Borrow more';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lending-action-title"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl border border-ocean-teal/20 bg-gradient-to-br from-slate-900 to-slate-800 p-6 shadow-xl animate-fade-in">
        {showSuccess ? (
          <div className="text-center space-y-4 py-4">
            <div className={cn('mx-auto h-14 w-14 rounded-full grid place-items-center text-2xl', accent.icon)}>
              ✓
            </div>
            <h2 className="text-xl font-bold capitalize text-white">{modeTitle(mode)} confirmed</h2>
            <p className="text-sm text-muted-foreground">
              Your {modeTitle(mode)} of {market?.symbol ?? 'asset'} was submitted.
            </p>
            <div className="flex gap-3 pt-2">
              <DorkFiButton variant="ghost" className="flex-1" onClick={onClose}>
                Close
              </DorkFiButton>
              <DorkFiButton
                variant={modeButtonVariant(mode)}
                className="flex-1"
                onClick={() => {
                  setShowSuccess(false);
                  handledSuccess.current = false;
                }}
              >
                {moreLabel}
              </DorkFiButton>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-2 text-center mb-5">
              <h2 id="lending-action-title" className="text-2xl font-bold capitalize text-white">
                {modeTitle(mode)}
              </h2>
              <div className="flex items-center justify-center gap-2">
                <div className={cn('h-10 w-10 rounded-full grid place-items-center text-sm font-bold', accent.icon)}>
                  {(market?.symbol ?? '?').slice(0, 1)}
                </div>
                <span className="text-xl font-bold text-white">{market?.symbol ?? '…'}</span>
              </div>
            </div>

            {!isConnected ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                Connect your wallet to {modeTitle(mode)}.
              </p>
            ) : !market ? (
              <p className="text-sm text-muted-foreground text-center py-6">Loading market…</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Amount</label>
                  <div className="relative">
                    <Input
                      className="pr-20 h-12 text-lg"
                      placeholder="0.0"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      autoFocus
                    />
                    <button
                      type="button"
                      className={cn(
                        'absolute right-2 top-1/2 -translate-y-1/2 text-sm font-semibold px-3 h-8 rounded-md',
                        accent.text,
                        accent.hover
                      )}
                      onClick={() => maxAmount != null && setAmount(formatUnits(maxAmount, decimals))}
                      disabled={maxAmount == null || maxAmount <= 0n}
                    >
                      MAX
                    </button>
                  </div>
                  {validationError && <p className="mt-2 text-sm text-red-400">{validationError}</p>}
                  {amountUsd != null && parsed != null && parsed > 0n && !validationError && (
                    <p className="mt-2 text-sm text-muted-foreground">≈ {formatUsd(amountUsd)}</p>
                  )}
                </div>

                {maxAmount != null && maxAmount > 0n && (
                  <div className="flex gap-2">
                    {[0.25, 0.5, 0.75, 1].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => handleQuick(pct)}
                        className={cn(
                          'flex-1 text-xs h-8 rounded-lg border font-medium transition',
                          accent.border,
                          accent.text,
                          accent.hover
                        )}
                      >
                        {pct === 1 ? '100%' : `${pct * 100}%`}
                      </button>
                    ))}
                  </div>
                )}

                <div className={cn('p-3 rounded-lg border', accent.bg, accent.borderSoft)}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className={cn('w-2 h-2 rounded-full', accent.dot)} />
                      <span className={cn('text-sm font-medium', accent.textSoft)}>
                        {balanceLabel(mode)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={refetchBalances}
                      className="text-white/40 hover:text-white/70 p-1"
                      title="Refresh"
                      aria-label="Refresh balances"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                      </svg>
                    </button>
                  </div>
                  <div className="mt-1 text-right">
                    <div className="font-semibold text-white tabular-nums">
                      {maxAmount != null
                        ? `${formatUnits(maxAmount, decimals)} ${market.symbol}`
                        : '—'}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {maxAmountUsd != null ? formatUsd(maxAmountUsd) : '—'}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-white/5 border border-white/10 p-3">
                    <div className="text-xs text-muted-foreground">
                      {mode === 'deposit' || mode === 'withdraw' ? 'Your supply' : 'Your borrow'}
                    </div>
                    <div className="font-semibold tabular-nums mt-0.5">
                      {mode === 'deposit' || mode === 'withdraw'
                        ? supplyBalanceBig != null
                          ? Number(formatUnits(supplyBalanceBig, decimals)).toLocaleString(undefined, {
                              maximumFractionDigits: 4,
                            })
                          : '—'
                        : borrowBalanceBig != null
                          ? Number(formatUnits(borrowBalanceBig, decimals)).toLocaleString(undefined, {
                              maximumFractionDigits: 4,
                            })
                          : '—'}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/5 border border-white/10 p-3">
                    <div className="text-xs text-muted-foreground">Health factor</div>
                    <div className="font-semibold mt-0.5">
                      {isConnected && hf != null ? (
                        <span className={healthClass(bucket!)}>
                          {hf.toFixed(2)} · {healthLabel(bucket!)}
                        </span>
                      ) : (
                        <span className="text-white/50">—</span>
                      )}
                    </div>
                  </div>
                </div>

                <DorkFiButton
                  variant={modeButtonVariant(mode)}
                  className="w-full"
                  disabled={!canSubmit}
                  onClick={() => void handleSubmit()}
                >
                  {isPending ? 'Confirming…' : modeCta(mode, needsApprove, tokenPermit)}
                </DorkFiButton>

                {errorMessage && <p className="text-sm text-red-400 break-words">{errorMessage}</p>}

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full text-sm text-muted-foreground hover:text-white transition py-1"
                >
                  Cancel
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
