import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useChainId } from 'wagmi';
import { hederaTestnet } from 'wagmi/chains';
import { Card } from '../ui/Card';
import { useKeeperConfig, useStartKeeper, useStopKeeper } from '../contracts/keeper';

const HEDERA_MARKETS: { marketId: number; label: string }[] = [
  { marketId: 0, label: 'USDC' },
  { marketId: 1, label: 'cbBTC' },
  { marketId: 2, label: 'EURC' },
  { marketId: 3, label: 'WAD' },
];

const DEFAULT_INTERVAL_SECONDS = 3600;

function formatTime(seconds: bigint | number): string {
  const s = Number(seconds);
  if (s === 0) return 'Never';
  const d = new Date(s * 1000);
  return d.toLocaleString();
}

function formatInterval(seconds: bigint | number): string {
  const s = Number(seconds);
  if (s <= 0) return '—';
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${(s / 3600).toFixed(1)}h`;
  return `${(s / 86400).toFixed(1)}d`;
}

/** Strip leading zeros after 0x (e.g. 0x00001 → 0x1); truncate with … if long */
function formatScheduleAddress(addr: `0x${string}`): string {
  const hex = addr.slice(2).replace(/^0+/, '') || '0';
  const normalized = '0x' + hex;
  return normalized.length > 14 ? `${normalized.slice(0, 12)}…` : normalized;
}

function nextRunText(lastCallTime: bigint | number, intervalSeconds: bigint | number): string {
  const last = Number(lastCallTime);
  const interval = Number(intervalSeconds);
  if (interval <= 0 || last <= 0) return '—';
  const next = (last + interval) * 1000;
  const now = Date.now();
  if (next <= now) return 'Due';
  const mins = Math.round((next - now) / 60000);
  if (mins < 1) return 'Soon';
  if (mins < 60) return `~${mins}m`;
  return `~${Math.round(mins / 60)}h`;
}

function KeeperRow({
  marketId,
  label,
}: {
  marketId: number;
  label: string;
}) {
  const { keeperConfig, isLoading, refetch } = useKeeperConfig(marketId);
  const { startKeeper, isPending: startPending, isConfirming: startConfirming, isSuccess: startSuccess, reset: resetStart } = useStartKeeper();
  const { stopKeeper, isPending: stopPending, isConfirming: stopConfirming, isSuccess: stopSuccess, reset: resetStop } = useStopKeeper();
  const [intervalSeconds, setIntervalSeconds] = useState(String(DEFAULT_INTERVAL_SECONDS));

  const busy = startPending || startConfirming || stopPending || stopConfirming;
  const intervalNum = parseInt(intervalSeconds, 10) || 0;

  useEffect(() => {
    if (startSuccess || stopSuccess) {
      refetch?.();
      if (startSuccess) resetStart();
      if (stopSuccess) resetStop();
    }
  }, [startSuccess, stopSuccess, refetch, resetStart, resetStop]);

  const active = keeperConfig?.active ?? false;

  return (
    <tr className="border-t border-white/10 first:border-t-0">
      <td className="py-3 pr-4 font-medium">{label}</td>
      <td className="py-3 pr-4">
        {isLoading ? (
          <span className="text-white/50">…</span>
        ) : (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
              active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-white/10 text-white/60'
            }`}
          >
            {active ? 'Active' : 'Stopped'}
          </span>
        )}
      </td>
      <td className="py-3 pr-4 text-sm text-white/70">
        {isLoading ? '…' : keeperConfig ? (
          <span title={`${keeperConfig.intervalSeconds} seconds`}>
            {formatInterval(keeperConfig.intervalSeconds)} <span className="text-white/50">({String(keeperConfig.intervalSeconds)})</span>
          </span>
        ) : '—'}
      </td>
      <td className="py-3 pr-4 text-sm text-white/70">
        {isLoading ? '…' : keeperConfig ? formatTime(keeperConfig.lastCallTime) : '—'}
      </td>
      <td className="py-3 pr-4 text-sm text-white/70">
        {isLoading ? '…' : keeperConfig && active ? nextRunText(keeperConfig.lastCallTime, keeperConfig.intervalSeconds) : '—'}
      </td>
      <td className="py-3 pr-4 text-sm text-white/70">
        {isLoading ? '…' : keeperConfig ? String(keeperConfig.callCount) : '—'}
      </td>
      <td className="py-3 pr-4 text-sm text-white/60 font-mono truncate max-w-[120px]" title={keeperConfig?.lastScheduleAddress}>
        {isLoading ? '…' : keeperConfig?.lastScheduleAddress ? formatScheduleAddress(keeperConfig.lastScheduleAddress) : '—'}
      </td>
      <td className="py-3 pl-2">
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            value={intervalSeconds}
            onChange={(e) => setIntervalSeconds(e.target.value)}
            className="w-20 px-2 py-1 rounded bg-white/10 border border-white/10 text-sm text-white"
            placeholder="3600"
          />
          <button
            type="button"
            disabled={busy || intervalNum <= 0}
            onClick={() => startKeeper(marketId, intervalNum)}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-sm"
          >
            {startPending || startConfirming ? 'Starting…' : 'Start'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => stopKeeper(marketId)}
            className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500/80 disabled:opacity-50 text-sm"
          >
            {stopPending || stopConfirming ? 'Stopping…' : 'Stop'}
          </button>
        </div>
      </td>
    </tr>
  );
}

export function SchedulerPage() {
  const chainId = useChainId();
  const queryClient = useQueryClient();

  if (chainId !== hederaTestnet.id) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Scheduler</h1>
        <p className="text-white/70">
          Scheduler (Hedera keeper) is only available on Hedera Testnet. Switch to Hedera Testnet to manage keepers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Scheduler</h1>
        <p className="text-white/70 text-sm mt-1">
          Start or stop Hedera scheduled keepers per market. Interval is in seconds; next run is estimated from last call + interval.
        </p>
      </div>

      <Card
        title="Keeper state"
        right={
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['readContract'] })}
            className="text-sm text-white/70 hover:text-white px-2 py-1 rounded hover:bg-white/10"
          >
            Refresh
          </button>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-white/60 text-sm">
                <th className="pb-2 pr-4">Market</th>
                <th className="pb-2 pr-4">Status</th>
                <th className="pb-2 pr-4">Interval</th>
                <th className="pb-2 pr-4">Last call</th>
                <th className="pb-2 pr-4">Next run</th>
                <th className="pb-2 pr-4">Calls</th>
                <th className="pb-2 pr-4">Last schedule</th>
                <th className="pb-2 pl-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {HEDERA_MARKETS.map(({ marketId, label }) => (
                <KeeperRow key={marketId} marketId={marketId} label={label} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
