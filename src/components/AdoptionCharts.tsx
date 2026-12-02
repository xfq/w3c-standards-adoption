import { useState } from 'react';
import type { AdoptionGap, AdoptionTier, DatasetSummary, SpecRecord } from '../types';
import {
  formatPct,
  formatUsagePct,
  GAP_META,
  TIER_META,
} from '../utils/format';

interface AdoptionChartsProps {
  summary: DatasetSummary;
  specs: SpecRecord[];
  activeTier: AdoptionTier | 'all';
  onSelectTier: (tier: AdoptionTier | 'all') => void;
  onSelectSpec: (spec: SpecRecord) => void;
}

const TIER_ORDER: AdoptionTier[] = [
  'ubiquitous',
  'mainstream',
  'growing',
  'niche',
  'no-telemetry',
];

const GAP_ORDER: AdoptionGap[] = ['aligned', 'ahead-of-spec', 'underadopted', 'partial'];

export function AdoptionCharts({
  summary,
  specs,
  activeTier,
  onSelectTier,
  onSelectSpec,
}: AdoptionChartsProps) {
  const [hovered, setHovered] = useState<{
    spec: SpecRecord;
    x: number;
    y: number;
  } | null>(null);

  const maxTierCount = Math.max(
    1,
    ...TIER_ORDER.map((t) => summary.tierCounts[t] || 0)
  );

  // Scatter plot geometry
  const W = 560;
  const H = 268;
  const padL = 58;
  const padR = 18;
  const padT = 16;
  const padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  // X: Support score (0..100%) combining browser support (65%) with WPT or
  // Baseline (35%). Y: log10 of usageDaily from 1e-5 (0.001%) to 1 (100%).
  const measuredSpecs = specs.filter(
    (s) => s.maxUsageDaily !== null && s.maxUsageDaily > 0
  );

  const plottedSpecs = [...measuredSpecs].sort(
    (a, b) => a.featureCount - b.featureCount
  );

  const gapCounts = measuredSpecs.reduce(
    (acc, spec) => {
      acc[spec.adoptionGap] += 1;
      return acc;
    },
    { underadopted: 0, 'ahead-of-spec': 0, aligned: 0, partial: 0, unmeasured: 0 }
  );

  const toX = (spec: SpecRecord) => {
    const browserRatio = spec.avgBrowserSupport / 4;
    const secondary = spec.avgWptScore ?? spec.widelyRatio;
    const readiness = Math.max(0, Math.min(1, browserRatio * 0.65 + secondary * 0.35));
    return padL + readiness * plotW;
  };

  const toY = (usage: number) => {
    const minLog = -5; // 0.001%
    const maxLog = 0; // 100%
    const clamped = Math.min(1, Math.max(1e-5, usage));
    const norm = (Math.log10(clamped) - minLog) / (maxLog - minLog);
    return padT + (1 - norm) * plotH;
  };

  const yTicks = [
    { val: 1, label: '100%' },
    { val: 0.1, label: '10%' },
    { val: 0.01, label: '1%' },
    { val: 0.001, label: '0.1%' },
    { val: 0.0001, label: '0.01%' },
    { val: 0.00001, label: '0.001%' },
  ];

  const xTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="charts-grid">
      <section className="panel" aria-labelledby="tier-heading">
        <div className="panel__header">
          <div>
            <h3 id="tier-heading">Adoption tier distribution</h3>
            <p className="panel__desc">
              {summary.mappedSpecs} mapped specs ·{' '}
              {summary.lowCoverageSpecCount} measured specs with partial coverage
              · select a tier to filter
            </p>
          </div>
          {activeTier !== 'all' && (
            <button
              type="button"
              className="button button--alt button--compact"
              onClick={() => onSelectTier('all')}
            >
              Reset
            </button>
          )}
        </div>

        <div className="tier-list">
          {TIER_ORDER.map((tier) => {
            const meta = TIER_META[tier];
            const count = summary.tierCounts[tier] || 0;
            const widthPct = Math.round((count / maxTierCount) * 100);
            const isActive = activeTier === tier;
            return (
              <button
                key={tier}
                type="button"
                className="tier-row"
                aria-pressed={isActive}
                onClick={() => onSelectTier(isActive ? 'all' : tier)}
              >
                <span className="tier-name">
                  {meta.label}
                  <span className="tier-range">{meta.range}</span>
                </span>
                <span className="tier-bar-track" aria-hidden="true">
                  <span
                    className="tier-bar-fill"
                    style={{ width: `${widthPct}%`, background: meta.color }}
                  />
                </span>
                <span className="tier-count">{count}</span>
              </button>
            );
          })}
        </div>

        <p className="panel__foot">
          Tiers use each specification&apos;s median measured feature usage, not
          its single most-used feature. Specifications with less than 50% feature
          telemetry are marked as partial in the explorer.
        </p>
      </section>

      <section className="panel" aria-labelledby="scatter-heading">
        <div className="panel__header">
          <div>
            <h3 id="scatter-heading">Supply readiness vs. real-world usage</h3>
            <p className="panel__desc">
              {measuredSpecs.length} plotted of {summary.specsWithTelemetry} with
              telemetry · peak feature usage · click a dot to inspect
            </p>
          </div>
        </div>

        <div className="scatter-legend">
          {GAP_ORDER.map((gap) => (
            <span key={gap} className="legend-item">
              <span
                className="legend-dot"
                style={{ background: GAP_META[gap].color }}
                aria-hidden="true"
              />
              {GAP_META[gap].label}
            </span>
          ))}
        </div>

        <div className="scatter-wrap">
          <svg
            className="scatter-svg"
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-labelledby="scatter-title scatter-desc"
          >
            <title id="scatter-title">
              Supply readiness versus daily Chrome usage for W3C specifications
            </title>
            <desc id="scatter-desc">
              {measuredSpecs.length} measured specifications are plotted on a log
              scale. {gapCounts.aligned} are aligned, {gapCounts['ahead-of-spec']}{' '}
              are ahead of their specification maturity, {gapCounts.underadopted}{' '}
              are under-adopted, and {gapCounts.partial} have partial telemetry
              coverage. A text version is available in the explorer table below.
            </desc>

            {yTicks.map((t) => {
              const y = toY(t.val);
              return (
                <g key={t.label}>
                  <line
                    x1={padL}
                    x2={W - padR}
                    y1={y}
                    y2={y}
                    stroke="#e3e3e6"
                    strokeDasharray={t.val === 0.01 ? 'none' : '2 3'}
                  />
                  <text
                    className="chart-axis"
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                  >
                    {t.label}
                  </text>
                </g>
              );
            })}

            {xTicks.map((t) => {
              const x = padL + t * plotW;
              return (
                <g key={t}>
                  <line
                    x1={x}
                    x2={x}
                    y1={padT}
                    y2={H - padB}
                    stroke="#f0f0f2"
                  />
                  <text
                    className="chart-axis"
                    x={x}
                    y={H - padB + 16}
                    textAnchor="middle"
                  >
                    {Math.round(t * 100)}%
                  </text>
                </g>
              );
            })}

            <text
              className="chart-axis chart-axis--title"
              x={padL + plotW / 2}
              y={H - 4}
              textAnchor="middle"
            >
              Supply readiness: browsers &amp; WPT →
            </text>
            <text
              className="chart-axis chart-axis--title"
              x="14"
              y={padT + plotH / 2}
              textAnchor="middle"
              transform={`rotate(-90 14 ${padT + plotH / 2})`}
            >
              Daily Chrome page loads (peak, log)
            </text>

            <rect
              x={padL + plotW * 0.72}
              y={toY(0.005)}
              width={plotW * 0.28}
              height={H - padB - toY(0.005)}
              fill="#a82615"
              fillOpacity="0.05"
            />
            <text
              className="chart-zone-label"
              x={W - padR - 6}
              y={H - padB - 6}
              textAnchor="end"
            >
              High support, low peak usage
            </text>

            {plottedSpecs.map((spec) => {
              const cx = toX(spec);
              const cy = toY(spec.maxUsageDaily!);
              const isHovered = hovered?.spec.id === spec.id;
              const r = Math.min(7.5, Math.max(3.5, 2.8 + Math.sqrt(spec.featureCount)));
              return (
                <circle
                  key={spec.id}
                  cx={cx}
                  cy={cy}
                  r={isHovered ? r + 2 : r}
                  fill={GAP_META[spec.adoptionGap].color}
                  fillOpacity={isHovered ? 0.98 : 0.78}
                  stroke={isHovered ? '#111111' : '#ffffff'}
                  strokeWidth={isHovered ? 1.5 : 0.8}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHovered({ spec, x: cx, y: cy })}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelectSpec(spec)}
                />
              );
            })}
          </svg>

          {hovered && (
            <div
              className="scatter-tooltip"
              style={{
                left: `${Math.min(78, Math.max(4, (hovered.x / W) * 100 - 10))}%`,
                top: `${Math.max(4, (hovered.y / H) * 100 - 26)}%`,
              }}
            >
              <strong>{hovered.spec.title}</strong>
              <span>
                Peak: {formatUsagePct(hovered.spec.maxUsageDaily)} · Median:{' '}
                {formatUsagePct(hovered.spec.medianUsageDaily)} ·{' '}
                {hovered.spec.maturity}
              </span>
              <span>
                {hovered.spec.avgBrowserSupport}/4 browsers · WPT{' '}
                {formatPct(hovered.spec.avgWptScore)}
              </span>
              <span>
                Telemetry: {hovered.spec.featuresWithTelemetryCount}/
                {hovered.spec.featureCount} features
              </span>
            </div>
          )}
        </div>

        <p className="panel__foot">
          Dots are sized by the number of mapped features. The highlighted corner
          marks high browser support with less than 0.5% peak daily usage; the
          tier distribution uses median usage instead. A log scale cannot show
          zero, so {summary.specsWithTelemetry - measuredSpecs.length} spec
          {summary.specsWithTelemetry - measuredSpecs.length === 1 ? '' : 's'} with
          telemetry but no positive peak usage are omitted. For a
          keyboard-accessible view, use the explorer table below.
        </p>
      </section>
    </div>
  );
}
