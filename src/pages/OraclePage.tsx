import { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { useChainId } from 'wagmi';
import { useMarkets, useOraclePrice, useSetOraclePrice } from '../contracts/lendingPool';
import { getChainConfig } from '../config/chains';

/** Price deviation for lower/higher buttons (e.g. 0.01 = 1%) */
const PRICE_DEVIATION = 0.01;

/** Oracle price uses 8 decimals (1e8 = $1) */
const PRICE_DECIMALS = 8;

function formatUsdFromRaw(raw: bigint): string {
  return (Number(raw) / 1e8).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function usdToRaw(usd: number): bigint {
  return BigInt(Math.round(usd * 10 ** PRICE_DECIMALS));
}

function EditPriceModal({
  symbol,
  currentPriceRaw,
  onClose,
  onSetPrice,
  isPending,
}: {
  symbol: string;
  currentPriceRaw: bigint | undefined;
  onClose: () => void;
  onSetPrice: (price: bigint) => void;
  isPending: boolean;
}) {
  const currentUsd = currentPriceRaw != null ? Number(currentPriceRaw) / 10 ** PRICE_DECIMALS : 0;
  const [inputValue, setInputValue] = useState(currentUsd > 0 ? currentUsd.toFixed(2) : '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(inputValue);
    if (Number.isFinite(num) && num > 0) {
      onSetPrice(usdToRaw(num));
      onClose();
    }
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
      aria-labelledby="edit-price-title"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-sm rounded-2xl border border-white/10 bg-[#0f0f12] p-6 shadow-xl">
        <h2 id="edit-price-title" className="text-lg font-semibold text-white">
          Set price — {symbol}
        </h2>
        <p className="mt-1 text-sm text-white/60">Enter the oracle price in USD (8 decimals).</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="price-usd" className="block text-xs font-medium uppercase tracking-wider text-white/50">
              Price (USD)
            </label>
            <input
              id="price-usd"
              type="number"
              step="any"
              min="0"
              placeholder={currentUsd > 0 ? currentUsd.toFixed(2) : '0.00'}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="mt-2 w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-white placeholder:text-white/40 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              autoFocus
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/20 bg-white/5 py-3 text-sm font-medium text-white/80 transition hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !inputValue || parseFloat(inputValue) <= 0}
              className="flex-1 rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:pointer-events-none disabled:opacity-50"
            >
              {isPending ? 'Setting…' : 'Set price'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function OracleMarketCard({
  market,
  writable,
  onSetPrice,
  onEdit,
  isTxPending,
}: {
  market: { marketId: bigint | null; symbol: string; token: string; decimals: number };
  writable: boolean;
  onSetPrice: (marketId: bigint, price: bigint) => void;
  onEdit: (marketId: bigint, currentPriceRaw: bigint | undefined) => void;
  isTxPending: boolean;
}) {
  const marketId = market.marketId ?? undefined;
  const { data: priceData } = useOraclePrice(marketId);
  const priceRaw = Array.isArray(priceData) ? (priceData[0] as bigint | undefined) : undefined;

  if (marketId == null) return null;

  const price = priceRaw ?? 0n;
  const lowerRaw = (price * BigInt(Math.round((1 - PRICE_DEVIATION) * 100))) / 100n;
  const higherRaw = (price * BigInt(Math.round((1 + PRICE_DEVIATION) * 100))) / 100n;
  const disabled = priceRaw == null || isTxPending;

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.02] p-5 shadow-lg shadow-black/20 transition hover:border-white/20 hover:shadow-xl hover:shadow-black/30">
      <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-indigo-500/80 to-violet-500/80" />
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="rounded-lg bg-white/10 px-3 py-1.5 text-sm font-semibold tracking-tight text-white">
            {market.symbol}
          </span>
          {writable && (
            <button
              type="button"
              onClick={() => onEdit(market.marketId!, priceRaw)}
              disabled={isTxPending}
              className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-50"
              title="Set specific price"
              aria-label={`Set price for ${market.symbol}`}
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
            </button>
          )}
        </div>
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-white/50">Current price</div>
          <div className="mt-1 text-2xl font-bold tabular-nums tracking-tight text-white">
            {priceRaw != null ? formatUsdFromRaw(price) : '—'}
          </div>
        </div>
        {writable && (
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              className="flex-1 rounded-xl border border-rose-400/30 bg-rose-500/15 py-3 text-center text-sm font-medium text-rose-200 shadow-sm transition hover:bg-rose-500/25 hover:border-rose-400/40 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
              disabled={disabled}
              onClick={() => onSetPrice(market.marketId!, lowerRaw)}
            >
              <span className="block text-xs font-normal text-white/60">−{PRICE_DEVIATION * 100}%</span>
              <span className="mt-0.5 block tabular-nums">{formatUsdFromRaw(lowerRaw)}</span>
            </button>
            <button
              type="button"
              className="flex-1 rounded-xl border border-emerald-400/30 bg-emerald-500/15 py-3 text-center text-sm font-medium text-emerald-200 shadow-sm transition hover:bg-emerald-500/25 hover:border-emerald-400/40 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
              disabled={disabled}
              onClick={() => onSetPrice(market.marketId!, higherRaw)}
            >
              <span className="block text-xs font-normal text-white/60">+{PRICE_DEVIATION * 100}%</span>
              <span className="mt-0.5 block tabular-nums">{formatUsdFromRaw(higherRaw)}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

export function OraclePage() {
  const chainId = useChainId();
  const config = getChainConfig(chainId);
  const writable = config?.oracleWritable !== false;
  const { data: markets, isLoading } = useMarkets();
  const { setPrice, error, isPending, isConfirming, isSuccess } = useSetOraclePrice();
  const isTxPending = isPending || isConfirming;
  const [editingMarket, setEditingMarket] = useState<{
    marketId: bigint;
    symbol: string;
    currentPriceRaw: bigint | undefined;
  } | null>(null);

  if (!config) {
    return (
      <div className="text-white/70">Unsupported network. Switch to Base Sepolia or Hedera Testnet.</div>
    );
  }

  if (isLoading) {
    return <div className="text-white/70">Loading markets…</div>;
  }

  if (!markets?.length) {
    return (
      <Card title="Oracle">
        <p className="text-white/70">No markets configured for this network.</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Oracle</h1>
        <p className="text-white/70 text-sm mt-1">
          {writable
            ? `Current prices and ±${PRICE_DEVIATION * 100}% deviation. Click to sign and submit setPrice.`
            : 'Prices from Chainlink Data Feeds (read-only).'}
        </p>
      </div>
      {writable && isTxPending && (
        <p className="text-amber-300 text-sm">
          {isPending ? 'Confirm in wallet…' : 'Confirming…'}
        </p>
      )}
      {writable && isSuccess && (
        <p className="text-emerald-400 text-sm">Price updated.</p>
      )}
      {writable && error && (
        <p className="text-red-400 text-sm">{error.message}</p>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {markets
          .filter((m) => m.marketId != null)
          .map((m) => (
            <OracleMarketCard
              key={m.token}
              market={m}
              writable={writable}
              onSetPrice={setPrice}
              onEdit={(marketId, currentPriceRaw) => {
                setEditingMarket({
                  marketId,
                  symbol: m.symbol,
                  currentPriceRaw,
                });
              }}
              isTxPending={isTxPending}
            />
          ))}
      </div>
      {writable && editingMarket && (
        <EditPriceModal
          symbol={editingMarket.symbol}
          currentPriceRaw={editingMarket.currentPriceRaw}
          onClose={() => setEditingMarket(null)}
          onSetPrice={(price) => {
            setPrice(editingMarket.marketId, price);
            setEditingMarket(null);
          }}
          isPending={isTxPending}
        />
      )}
    </div>
  );
}
