import type { DatasetSummary } from '../types';
import { TIER_META } from '../utils/format';

const TIER_ORDER = [
  'ubiquitous',
  'mainstream',
  'growing',
  'niche',
  'no-telemetry',
] as const;

const VIEW_SIZE = 132;
const CENTER = VIEW_SIZE / 2;
const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface AdoptionMixProps {
  summary: DatasetSummary;
}

/**
 * Small donut summarising how the mapped W3C specifications distribute across
 * the adoption tiers. The full, interactive breakdown lives in the
 * `AdoptionCharts` section below.
 */
export function AdoptionMix({ summary }: AdoptionMixProps) {
  const total = TIER_ORDER.reduce(
    (sum, tier) => sum + (summary.tierCounts[tier] || 0),
    0
  );

  let offset = 0;
  const segments = TIER_ORDER.map((tier) => {
    const count = summary.tierCounts[tier] || 0;
    const fraction = total > 0 ? count / total : 0;
    const length = fraction * CIRCUMFERENCE;
    const segment = {
      tier,
      count,
      fraction,
      length,
      offset,
      color: TIER_META[tier].color,
      label: TIER_META[tier].label,
    };
    offset += length;
    return segment;
  });

  return (
    <aside className="adoption-mix" aria-labelledby="adoption-mix-title">
      <div className="adoption-mix__head">
        <h2 className="adoption-mix__title" id="adoption-mix-title">
          Adoption mix
        </h2>
        <p className="adoption-mix__meta">
          {summary.mappedSpecs} mapped spec
          {summary.mappedSpecs === 1 ? '' : 's'}
        </p>
      </div>

      <div className="adoption-mix__body">
        <svg
          className="donut"
          viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`}
          role="img"
          aria-labelledby="donut-title donut-desc"
        >
          <title id="donut-title">W3C specification adoption tiers</title>
          <desc id="donut-desc">
            {segments
              .map(
                (segment) =>
                  `${segment.label}: ${segment.count} specifications (${Math.round(
                    segment.fraction * 100
                  )}%)`
              )
              .join('. ')}
            .
          </desc>
          <circle
            className="donut__track"
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            strokeWidth="22"
          />
          <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
            {segments.map((segment) =>
              segment.length > 0 ? (
                <circle
                  key={segment.tier}
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="22"
                  strokeDasharray={`${segment.length} ${
                    CIRCUMFERENCE - segment.length
                  }`}
                  strokeDashoffset={-segment.offset}
                >
                  <title>
                    {segment.label}: {segment.count} specifications
                  </title>
                </circle>
              ) : null
            )}
          </g>
          <text
            className="donut__value"
            x={CENTER}
            y={CENTER - 2}
            textAnchor="middle"
          >
            {total}
          </text>
          <text
            className="donut__label"
            x={CENTER}
            y={CENTER + 14}
            textAnchor="middle"
          >
            specs
          </text>
        </svg>

        <ul className="mix-legend clean-list">
          {segments.map((segment) => (
            <li className="mix-legend__item" key={segment.tier}>
              <span
                className="mix-legend__swatch"
                style={{ background: segment.color }}
                aria-hidden="true"
              />
              <span className="mix-legend__label">{segment.label}</span>
              <span className="mix-legend__count">{segment.count}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="adoption-mix__foot">
        Share of mapped W3C specifications by median measured feature usage.
        Specs with partial telemetry keep their tier but are flagged in the
        explorer.{' '}
        <a href="#adoption">See the full distribution</a>
      </p>
    </aside>
  );
}
