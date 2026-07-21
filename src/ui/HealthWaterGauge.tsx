import { useMemo } from 'react';
import { cn } from '../utils/cn';

const PLACEHOLDER = '/lovable-uploads/dork_health_placeholder_v2.png';
const WATER_TEXTURE = '/lovable-uploads/dorkfi_bg_03.png';

function mapHfToGaugeHeightPct(thresholdHf: number): number {
  if (thresholdHf <= 0.8) {
    const t = (thresholdHf - 0.1) / (0.8 - 0.1);
    return Math.round(5 + t * 5);
  }
  const t = (thresholdHf - 0.8) / (3.0 - 0.8);
  return Math.round(10 + t * 82);
}

function getRiskLevel(hf: number): { label: string; color: string } {
  if (hf <= 1) return { label: 'Actions blocked', color: 'text-red-400' };
  if (hf <= 1.05) return { label: 'At risk', color: 'text-red-400' };
  if (hf <= 1.2) return { label: 'Warning', color: 'text-amber-400' };
  return { label: 'Safe', color: 'text-emerald-400' };
}

function formatBuffer(healthFactor: number): string {
  if (healthFactor > 1) {
    const pct = (healthFactor - 1) * 100;
    const rounded = pct >= 10 ? pct.toFixed(0) : pct.toFixed(1);
    return `+${rounded}% buffer`;
  }
  return 'Liquidation at HF = 1.0';
}

export function HealthWaterGauge({
  healthFactor,
  marketContextLine,
}: {
  healthFactor: number | null;
  marketContextLine?: string | null;
}) {
  const hfClamped =
    healthFactor == null ? 0 : Math.max(0.1, Math.min(3.0, healthFactor));

  const waterPct = useMemo(() => {
    if (hfClamped <= 0.8) {
      const t = (hfClamped - 0.1) / (0.8 - 0.1);
      return Math.round(5 + t * 5);
    }
    const t = (hfClamped - 0.8) / (3.0 - 0.8);
    return Math.round(10 + t * 82);
  }, [hfClamped]);

  const liquidationPct = mapHfToGaugeHeightPct(1.0);
  const risk = getRiskLevel(hfClamped);

  if (healthFactor == null) {
    return (
      <div className="relative w-full max-w-sm mx-auto">
        <div className="text-center py-2.5 px-4 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 border border-white/10">
          {marketContextLine ? (
            <p className="text-xs font-medium text-cyan-400 mb-1.5">{marketContextLine}</p>
          ) : null}
          <div className="flex flex-col items-center text-muted-foreground">
            <span className="text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">N/A</span>
            <span className="mt-0.5 text-xs font-medium uppercase tracking-wide">No collateral</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Add assets to start earning and borrowing</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 animate-fade-in">
      <div className="space-y-1">
        <h3 className="text-2xl font-semibold text-white">Health Factor</h3>
        {marketContextLine ? (
          <p className="text-sm font-medium text-cyan-400">{marketContextLine}</p>
        ) : null}
      </div>

      <div
        className="relative h-72 w-full rounded-2xl overflow-hidden bg-gradient-to-b from-[#0e1f29] to-[#061218] border-2 border-white/10 shadow-xl"
        title="Water height reflects your health factor. The red line is liquidation (HF = 1.0)."
      >
        <img
          src={PLACEHOLDER}
          alt="Health placeholder"
          className="absolute inset-0 w-full h-full object-cover z-0"
        />

        {/* Water overlay masked to placeholder silhouette */}
        <div
          className="absolute inset-x-0 bottom-0 transition-all duration-500 ease-out z-[1]"
          style={{ height: `${waterPct}%` }}
        >
          <div
            className="relative w-full h-full opacity-95"
            style={{
              backgroundImage: `linear-gradient(180deg, hsl(178 80% 40% / 0.35), hsl(203 100% 18% / 0.85)), url('${WATER_TEXTURE}')`,
              backgroundSize: 'cover',
              backgroundPosition: 'top',
              WebkitMaskImage: `url('${PLACEHOLDER}')`,
              WebkitMaskRepeat: 'no-repeat',
              WebkitMaskSize: 'cover',
              maskImage: `url('${PLACEHOLDER}')`,
              maskRepeat: 'no-repeat',
              maskSize: 'cover',
              animation: 'hf-drift 8s linear infinite',
            }}
          />
          <div className="pointer-events-none absolute inset-0 bg-ocean-teal/25" />
        </div>

        {/* Surface line */}
        <div
          className="absolute left-0 right-0 h-[3px] bg-white/40 shadow-[0_0_10px_rgba(255,255,255,0.3)] transition-all duration-500 z-10"
          style={{ bottom: `${waterPct}%` }}
          aria-hidden
        />

        {/* Liquidation marker */}
        <div
          className="absolute left-0 right-0 flex items-center z-20"
          style={{ bottom: `${liquidationPct}%` }}
        >
          <div className="h-[2px] w-8 bg-red-500/70" />
          <span className="text-[10px] text-white/70 ml-2 font-medium whitespace-nowrap">
            (1) Liquidation (HF = 1.0)
          </span>
        </div>
      </div>

      <div className="text-center py-2.5 px-4 rounded-xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/50">
        <div className={cn('flex flex-col items-center', risk.color)}>
          <span className="text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">
            {healthFactor.toFixed(2)}
          </span>
          <p className={cn('mt-0.5 text-xs font-medium opacity-90', risk.color)}>
            <span className="uppercase tracking-wide">{risk.label}</span>
            <span className="mx-1.5 text-muted-foreground/70" aria-hidden>
              |
            </span>
            <span>{formatBuffer(healthFactor)}</span>
            {healthFactor <= 1.2 && healthFactor > 1 ? (
              <span className="text-amber-400"> · Limited room before liquidation</span>
            ) : null}
          </p>
        </div>
      </div>

      <style>{`
        @keyframes hf-drift {
          from { background-position-x: 0; }
          to   { background-position-x: -50%; }
        }
      `}</style>
    </div>
  );
}
