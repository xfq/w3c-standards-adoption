import type { AdoptionGap, DatasetSummary } from '../types';
import { formatPct, formatUsagePct } from '../utils/format';

interface KpiStripProps {
  summary: DatasetSummary;
  activeGap: AdoptionGap | 'all';
  onSelectGap: (gap: AdoptionGap | 'all') => void;
}

export function KpiStrip({ summary, activeGap, onSelectGap }: KpiStripProps) {
  const telemetryCoverage = summary.mappedSpecs
    ? summary.specsWithTelemetry / summary.mappedSpecs
    : 0;

  return (
    <section
      className="component overview"
      id="overview"
      aria-labelledby="overview-heading"
    >
      <header className="section-header">
        <p className="section-eyebrow">The big picture</p>
        <h2 id="overview-heading">Adoption at a glance</h2>
        <p className="section-intro">
          {summary.mappedSpecs} of {summary.totalW3cSpecs} W3C Web Platform
          specifications map to {summary.mappedFeatures} web features. Spec tiers
          use median measured feature usage; peak usage and coverage are shown
          in the explorer. Baseline and WPT stand in for supply.
        </p>
      </header>

      <ul className="stat-grid clean-list">
        <li className="stat">
          <p className="stat__label">Tracked W3C standards</p>
          <p className="stat__value">
            {summary.mappedSpecs}
            <span className="stat__unit">of {summary.totalW3cSpecs}</span>
          </p>
          <p className="stat__note">
            {summary.mappedFeatures} web features mapped ·{' '}
            <strong>{summary.specsWithTelemetry}</strong> specs (
            {formatPct(telemetryCoverage)}) publish Chrome telemetry. Across
            measured specs,{' '}
            <strong>{formatPct(summary.measuredFeatureCoverage)}</strong> of
            mapped features have telemetry
            {summary.lowCoverageSpecCount > 0 && (
              <>
                ; {summary.lowCoverageSpecCount} of{' '}
                {summary.specsWithTelemetry} measured specs have under 50%
                coverage
              </>
            )}
            .
          </p>
        </li>

        <li className="stat stat--teal">
          <p className="stat__label">Median spec usage</p>
          <p className="stat__value">{formatUsagePct(summary.medianSpecUsage)}</p>
          <p className="stat__note">
            Median of each measured specification&apos;s median feature usage.
            Peak feature usage remains available in the explorer.
          </p>
        </li>

        <li className="stat stat--green">
          <p className="stat__label">Baseline Widely available</p>
          <p className="stat__value">{formatPct(summary.widelyBaselineFeaturesPct)}</p>
          <p className="stat__note">
            of mapped W3C features are supported across all core browser engines.
          </p>
        </li>

        <li className="stat stat--amber">
          <p className="stat__label">Supply vs. demand signals</p>
          <div className="gap-actions">
            <button
              type="button"
              className="gap-btn"
              aria-pressed={activeGap === 'underadopted'}
              onClick={() =>
                onSelectGap(activeGap === 'underadopted' ? 'all' : 'underadopted')
              }
              title="Filter to specifications with at least 50% telemetry coverage where a majority of mapped features are Baseline Widely below 0.5% usage and no feature reaches 1%"
            >
              <strong>{summary.underadoptedCount}</strong>
              <span>Under-adopted</span>
            </button>
            <button
              type="button"
              className="gap-btn"
              aria-pressed={activeGap === 'ahead-of-spec'}
              onClick={() =>
                onSelectGap(activeGap === 'ahead-of-spec' ? 'all' : 'ahead-of-spec')
              }
              title="Filter to early-stage specifications with all mapped features at Baseline Newly or Widely Available, or with at least 50% telemetry coverage and a majority of features that are Baseline Limited and used on at least 5% of Chrome page loads"
            >
              <strong>{summary.aheadOfSpecCount}</strong>
              <span>Ahead of spec</span>
            </button>
          </div>
          <p className="stat__note">
            Select a signal to filter the explorer below.
          </p>
        </li>
      </ul>
    </section>
  );
}
