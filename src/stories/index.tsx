import { ReactNode } from 'react';
import { Card } from '../ui/Card';
import { Metric } from '../ui/Metric';
import { healthClass, healthLabel } from '../domain/risk';
import { bucketHealthFactor } from '../domain/risk';

export type Story = {
  slug: string;
  title: string;
  category: string;
  render: () => ReactNode;
};

function formatUsd(n: number): string {
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export const STORIES: Story[] = [
  {
    slug: 'card-basic',
    title: 'Card (basic)',
    category: 'UI',
    render: () => (
      <Card title="Portfolio summary">
        <p className="text-white/70 text-sm">Card content goes here.</p>
      </Card>
    ),
  },
  {
    slug: 'card-with-right',
    title: 'Card (with right slot)',
    category: 'UI',
    render: () => (
      <Card title="Markets" right={<span className="text-xs text-white/50">3 active</span>}>
        <p className="text-white/70 text-sm">Card with optional right-aligned content.</p>
      </Card>
    ),
  },
  {
    slug: 'card-no-title',
    title: 'Card (no title)',
    category: 'UI',
    render: () => (
      <Card>
        <p className="text-white/70 text-sm">Card without a title.</p>
      </Card>
    ),
  },
  {
    slug: 'metric-basic',
    title: 'Metric (basic)',
    category: 'UI',
    render: () => (
      <div className="grid sm:grid-cols-3 gap-4">
        <Metric label="Total supplied (USD)" value={formatUsd(25_430.5)} />
        <Metric label="Total borrowed (USD)" value={formatUsd(10_120)} />
        <Metric label="Health factor" value="1.85 · Healthy" />
      </div>
    ),
  },
  {
    slug: 'metric-with-hint',
    title: 'Metric (with hint)',
    category: 'UI',
    render: () => (
      <Metric
        label="Health factor"
        value={
          <span className={healthClass(bucketHealthFactor(1.85))}>
            1.85 · {healthLabel(bucketHealthFactor(1.85))}
          </span>
        }
        hint="Red &lt; 1.0 · Orange 1.0–1.2 · Green &gt; 1.2"
      />
    ),
  },
  {
    slug: 'metric-health-variants',
    title: 'Metric (health variants)',
    category: 'UI',
    render: () => (
      <div className="grid sm:grid-cols-3 gap-4">
        <Metric
          label="Healthy"
          value={
            <span className={healthClass(bucketHealthFactor(1.85))}>
              1.85 · {healthLabel(bucketHealthFactor(1.85))}
            </span>
          }
        />
        <Metric
          label="At risk"
          value={
            <span className={healthClass(bucketHealthFactor(1.12))}>
              1.12 · {healthLabel(bucketHealthFactor(1.12))}
            </span>
          }
        />
        <Metric
          label="Liquidatable"
          value={
            <span className={healthClass(bucketHealthFactor(0.98))}>
              0.98 · {healthLabel(bucketHealthFactor(0.98))}
            </span>
          }
        />
      </div>
    ),
  },
  {
    slug: 'portfolio-summary',
    title: 'Portfolio summary (Card + Metric)',
    category: 'Composite',
    render: () => (
      <Card title="Portfolio summary">
        <div className="grid sm:grid-cols-3 gap-4">
          <Metric label="Total supplied (USD)" value={formatUsd(25_430.5)} />
          <Metric label="Total borrowed (USD)" value={formatUsd(10_120)} />
          <Metric
            label="Health factor"
            value={
              <span className={healthClass(bucketHealthFactor(1.85))}>
                1.85 · {healthLabel(bucketHealthFactor(1.85))}
              </span>
            }
            hint="Red &lt; 1.0 · Orange 1.0–1.2 · Green &gt; 1.2"
          />
        </div>
      </Card>
    ),
  },
  {
    slug: 'markets-table-preview',
    title: 'Markets table (preview)',
    category: 'Composite',
    render: () => (
      <Card title="Markets">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-white/60">
              <tr className="text-left">
                <th className="py-2 pr-4">Asset</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Total supplied</th>
                <th className="py-2 pr-4">Total borrowed</th>
                <th className="py-2 pr-4">Liquidity</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              <tr className="hover:bg-white/5">
                <td className="py-3 pr-4 font-medium">USDC</td>
                <td className="py-3 pr-4 text-white/80">Both</td>
                <td className="py-3 pr-4 text-white/60">{formatUsd(1_245_000)}</td>
                <td className="py-3 pr-4 text-white/60">{formatUsd(892_000)}</td>
                <td className="py-3 pr-4 text-white/60">{formatUsd(353_000)}</td>
                <td className="py-3">
                  <span className="px-2 py-1 rounded-lg text-xs bg-emerald-500/10 text-emerald-200">
                    Active
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="py-3 pr-4 font-medium">cbBTC</td>
                <td className="py-3 pr-4 text-white/80">Both</td>
                <td className="py-3 pr-4 text-white/60">{formatUsd(4_210_000)}</td>
                <td className="py-3 pr-4 text-white/60">{formatUsd(1_890_000)}</td>
                <td className="py-3 pr-4 text-white/60">{formatUsd(2_320_000)}</td>
                <td className="py-3">
                  <span className="px-2 py-1 rounded-lg text-xs bg-emerald-500/10 text-emerald-200">
                    Active
                  </span>
                </td>
              </tr>
              <tr className="hover:bg-white/5">
                <td className="py-3 pr-4 font-medium text-white/60">EURC</td>
                <td className="py-3 pr-4 text-white/80">Both</td>
                <td className="py-3 pr-4 text-white/60">—</td>
                <td className="py-3 pr-4 text-white/60">—</td>
                <td className="py-3 pr-4 text-white/60">—</td>
                <td className="py-3">
                  <span className="px-2 py-1 rounded-lg text-xs bg-white/10 text-white/50">
                    Pending
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    ),
  },
];
