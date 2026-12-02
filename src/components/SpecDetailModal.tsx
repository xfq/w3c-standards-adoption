import { useEffect, useRef } from 'react';
import type { CoreBrowser, FeatureRecord, HistorySnapshot, SpecRecord } from '../types';
import {
  BASELINE_LABELS,
  classifyFeatureGap,
  formatPct,
  formatUsagePct,
  GAP_LABELS,
  MATURITY_LABELS,
} from '../utils/format';

interface SpecDetailModalProps {
  spec: SpecRecord | null;
  features: FeatureRecord[];
  historySnapshots: HistorySnapshot[];
  onClose: () => void;
}

const BROWSER_LABELS: { key: CoreBrowser; label: string; name: string }[] = [
  { key: 'chrome', label: 'Ch', name: 'Chrome' },
  { key: 'edge', label: 'Ed', name: 'Edge' },
  { key: 'firefox', label: 'Ff', name: 'Firefox' },
  { key: 'safari', label: 'Sa', name: 'Safari' },
];

export function SpecDetailModal({
  spec,
  features,
  historySnapshots,
  onClose,
}: SpecDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (spec && !dialog.open) {
      dialog.showModal();
    } else if (!spec && dialog.open) {
      dialog.close();
    }
  }, [spec]);

  const seriesPoints = spec
    ? historySnapshots
        .map((snap) => ({
          date: snap.date,
          val: snap.specUsage[spec.id],
        }))
        .filter((p): p is { date: string; val: number } => typeof p.val === 'number')
    : [];

  return (
    <dialog
      ref={dialogRef}
      className="spec-dialog"
      aria-labelledby={spec ? 'spec-dialog-title' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      {spec && (
        <div className="dialog-inner">
          <header className="dialog-header">
            <div className="dialog-kicker">
              <span className={`badge badge-${spec.maturity.toLowerCase()}`}>
                {spec.maturity} · {MATURITY_LABELS[spec.maturity]}
              </span>
              <span
                className={`badge badge-${spec.adoptionGap}`}
                title={
                  spec.adoptionGap === 'ahead-of-spec'
                    ? spec.baselineBreakdown.limited === 0
                      ? 'All mapped features are Baseline Newly or Widely Available while the specification is still at an early stage'
                      : 'A majority of mapped features are Baseline Limited in an early-stage specification and used on at least 5% of Chrome page loads'
                    : spec.adoptionGap === 'underadopted'
                      ? 'A majority of mapped features are Baseline Widely but below 0.5% usage, and no feature reaches 1% of Chrome page loads'
                      : spec.adoptionGap === 'partial'
                        ? 'Too few features in this specification publish Chrome UseCounter telemetry to classify the whole specification; inspect individual features below'
                        : spec.adoptionGap === 'unmeasured'
                          ? 'No mapped features in this specification publish Chrome UseCounter telemetry'
                          : 'Supply and measured demand are broadly consistent across mapped features'
                }
              >
                {GAP_LABELS[spec.adoptionGap]}
              </span>
            </div>

            <h2 className="dialog-title" id="spec-dialog-title">
              {spec.fullTitle}
            </h2>
            <p className="dialog-meta">
              {spec.groups.length ? spec.groups.join(' · ') : 'W3C specification'}
            </p>
            <p className="dialog-links">
              {spec.releaseUrl && (
                <a href={spec.releaseUrl} target="_blank" rel="noreferrer">
                  W3C TR release ↗
                </a>
              )}
              <a href={spec.nightlyUrl} target="_blank" rel="noreferrer">
                Editor’s Draft ↗
              </a>
              <span className="mono">shortname: {spec.id}</span>
            </p>

            <button
              type="button"
              className="dialog-close"
              onClick={onClose}
              aria-label="Close specification details"
            >
              Close <span aria-hidden="true">✕</span>
            </button>
          </header>

          <div className="dialog-body">
            <dl className="dialog-metrics">
              <div className="dialog-metric">
                <dt>Peak feature usage</dt>
                <dd>{formatUsagePct(spec.maxUsageDaily)}</dd>
              </div>
              <div className="dialog-metric">
                <dt>Median feature usage</dt>
                <dd>{formatUsagePct(spec.medianUsageDaily)}</dd>
                <span className="dialog-metric__note">Drives the adoption tier</span>
              </div>
              <div className="dialog-metric">
                <dt>Features Baseline Widely</dt>
                <dd>{formatPct(spec.widelyRatio)}</dd>
              </div>
              <div className="dialog-metric">
                <dt>Average WPT interop</dt>
                <dd>{formatPct(spec.avgWptScore)}</dd>
              </div>
              <div className="dialog-metric">
                <dt>Telemetry coverage</dt>
                <dd>{formatPct(spec.featureCoverage)}</dd>
                <span className="dialog-metric__note">
                  {spec.featuresWithTelemetryCount} of {spec.featureCount} features
                </span>
              </div>
            </dl>

            <section className="trend-box" aria-labelledby="trend-heading">
              <div className="trend-box__head">
                <h3 id="trend-heading">Peak feature usage history</h3>
                <span className="mono">
                  {seriesPoints.length} snapshot
                  {seriesPoints.length === 1 ? '' : 's'}
                </span>
              </div>

              {seriesPoints.length >= 2 ? (
                <Sparkline points={seriesPoints} label={spec.title} />
              ) : (
                <p className="trend-box__empty">
                  {seriesPoints.length === 1
                    ? `First recorded snapshot on ${seriesPoints[0].date} (${formatUsagePct(
                        seriesPoints[0].val
                      )}). The next daily update will add a trend point.`
                    : spec.maxUsageDaily === null
                      ? 'No Chrome UseCounter telemetry is currently published for features in this specification.'
                      : 'No history has been recorded for this specification yet. The next daily update will add the first point.'}
                </p>
              )}
            </section>

            <section aria-labelledby="features-heading">
              <h3 className="dialog-section-title" id="features-heading">
                Mapped web features ({features.length})
              </h3>

              {features.length === 0 ? (
                <p className="trend-box__empty">
                  No web-features are mapped to this specification yet.
                </p>
              ) : (
                <div className="feature-list">
                  {features.map((feat) => {
                    const featureGap = classifyFeatureGap({
                      baseline: feat.baseline,
                      usageDaily: feat.usageDaily,
                      maturity: spec.maturity,
                    });
                    return (
                    <article className="feature-card" key={feat.id}>
                      <div className="feature-card__head">
                        <div>
                          <h4 className="feature-card__title">{feat.name}</h4>
                          <div className="feature-card__badges">
                            <span className={`badge badge-${feat.baseline}`}>
                              {BASELINE_LABELS[feat.baseline]}
                            </span>
                            {(featureGap === 'underadopted' ||
                              featureGap === 'ahead-of-spec') && (
                              <span className={`badge badge-${featureGap}`}>
                                {GAP_LABELS[featureGap]}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="feature-card__usage">
                          {formatUsagePct(feat.usageDaily)}
                        </p>
                      </div>

                      {feat.description && (
                        <p className="feature-card__desc">{feat.description}</p>
                      )}

                      <div className="feature-card__foot">
                        <span
                          className="browser-chips"
                          title="Core desktop browser support"
                        >
                          {BROWSER_LABELS.map((b) => {
                            const impl = feat.browsers[b.key];
                            const ok = impl?.status === 'available';
                            return (
                              <span
                                key={b.key}
                                className={`browser-chip ${ok ? 'yes' : 'no'}`}
                                title={`${b.name}: ${
                                  ok ? `version ${impl.version}` : 'unavailable'
                                }`}
                              >
                                <span aria-hidden="true">{b.label}</span>
                                <span className="visuallyhidden">
                                  {b.name} {ok ? 'supported' : 'not supported'}
                                </span>
                              </span>
                            );
                          })}
                        </span>
                        <span className="mono">WPT: {formatPct(feat.wptScore)}</span>
                        {feat.developerUpvotes !== null && (
                          <span className="mono">
                            +{feat.developerUpvotes} developer upvotes
                          </span>
                        )}
                        <a
                          href={`https://webstatus.dev/features/${feat.id}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          webstatus.dev ↗
                        </a>
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </dialog>
  );
}

function Sparkline({
  points,
  label,
}: {
  points: { date: string; val: number }[];
  label: string;
}) {
  const W = 520;
  const H = 72;
  const pad = 8;
  const vals = points.map((p) => p.val);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1e-6;

  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (W - pad * 2);
    const y = H - pad - ((p.val - min) / range) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div>
      <svg
        className="sparkline"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Peak daily Chrome usage trend for ${label}`}
      >
        <polyline
          fill="none"
          stroke="#005a9c"
          strokeWidth="2"
          points={coords.join(' ')}
        />
      </svg>
      <div className="sparkline__labels mono">
        <span>
          {points[0].date}: {formatUsagePct(points[0].val)}
        </span>
        <span>
          {points[points.length - 1].date}:{' '}
          {formatUsagePct(points[points.length - 1].val)}
        </span>
      </div>
    </div>
  );
}
