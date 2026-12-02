import { useEffect, useMemo, useState } from 'react';
import type {
  AdoptionGap,
  AdoptionTier,
  BaselineStatus,
  CoreBrowser,
  FeatureRecord,
  Maturity,
  SpecRecord,
} from '../types';
import {
  BASELINE_LABELS,
  formatFeatureGapSummary,
  formatPct,
  formatUsagePct,
  GAP_LABELS,
  MATURITY_LABELS,
  TIER_META,
  usageToLogBarPct,
} from '../utils/format';

interface StandardsTableProps {
  specs: SpecRecord[];
  features: FeatureRecord[];
  groups: string[];
  activeTier: AdoptionTier | 'all';
  activeGap: AdoptionGap | 'all';
  onChangeTier: (tier: AdoptionTier | 'all') => void;
  onChangeGap: (gap: AdoptionGap | 'all') => void;
  onSelectSpec: (spec: SpecRecord) => void;
  onExportCsv: (filteredSpecs: SpecRecord[]) => void;
}

type ViewMode = 'specs' | 'features';
type SpecSortKey =
  | 'maxUsageDaily'
  | 'medianUsageDaily'
  | 'widelyRatio'
  | 'avgWptScore'
  | 'featureCount'
  | 'title';

type FeatureSortKey = 'usageDaily' | 'browserSupportCount' | 'wptScore' | 'name';

const MATURITIES: Maturity[] = ['REC', 'CR', 'WD', 'ED', 'CG', 'NOTE', 'DISCONTINUED'];
const BROWSER_KEYS: { key: CoreBrowser; short: string; label: string }[] = [
  { key: 'chrome', short: 'Ch', label: 'Chrome' },
  { key: 'edge', short: 'Ed', label: 'Edge' },
  { key: 'firefox', short: 'Ff', label: 'Firefox' },
  { key: 'safari', short: 'Sa', label: 'Safari' },
];

export function StandardsTable({
  specs,
  features,
  groups,
  activeTier,
  activeGap,
  onChangeTier,
  onChangeGap,
  onSelectSpec,
  onExportCsv,
}: StandardsTableProps) {
  const [view, setView] = useState<ViewMode>('specs');
  const [query, setQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [selectedMaturity, setSelectedMaturity] = useState<Maturity | 'all'>('all');
  const [selectedBaseline, setSelectedBaseline] = useState<BaselineStatus | 'all'>('all');
  const [telemetryOnly, setTelemetryOnly] = useState(false);

  const [specSort, setSpecSort] = useState<{ key: SpecSortKey; dir: 'asc' | 'desc' }>({
    key: 'medianUsageDaily',
    dir: 'desc',
  });
  const [featSort, setFeatSort] = useState<{ key: FeatureSortKey; dir: 'asc' | 'desc' }>({
    key: 'usageDaily',
    dir: 'desc',
  });

  // Gap signals are computed per specification, so choosing one from the KPI
  // cards must always bring the specification view back into focus.
  useEffect(() => {
    if (activeGap !== 'all') setView('specs');
  }, [activeGap]);

  const specById = useMemo(() => new Map(specs.map((s) => [s.id, s])), [specs]);

  const filteredSpecs = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = specs.filter((s) => {
      if (selectedGroup !== 'all' && !s.groups.includes(selectedGroup)) return false;
      if (selectedMaturity !== 'all' && s.maturity !== selectedMaturity) return false;
      if (activeTier !== 'all' && s.adoptionTier !== activeTier) return false;
      if (activeGap !== 'all' && s.adoptionGap !== activeGap) return false;
      if (telemetryOnly && s.maxUsageDaily === null) return false;
      if (q) {
        const hay = `${s.title} ${s.fullTitle} ${s.id} ${s.groups.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const mul = specSort.dir === 'asc' ? 1 : -1;
      if (specSort.key === 'title') {
        return a.title.localeCompare(b.title) * mul;
      }
      const va = a[specSort.key];
      const vb = b[specSort.key];
      if (va === null || va === undefined) {
        if (vb === null || vb === undefined) return a.title.localeCompare(b.title);
        return 1;
      }
      if (vb === null || vb === undefined) return -1;
      if (va === vb) return a.title.localeCompare(b.title);
      return (va - vb) * mul;
    });

    return list;
  }, [specs, query, selectedGroup, selectedMaturity, activeTier, activeGap, telemetryOnly, specSort]);

  const filteredFeatures = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = features.filter((f) => {
      if (selectedBaseline !== 'all' && f.baseline !== selectedBaseline) return false;
      if (activeTier !== 'all' && f.adoptionTier !== activeTier) return false;
      if (telemetryOnly && f.usageDaily === null) return false;
      if (selectedGroup !== 'all') {
        const matchesGroup = f.specIds.some((sid) =>
          specById.get(sid)?.groups.includes(selectedGroup)
        );
        if (!matchesGroup) return false;
      }
      if (q) {
        const hay = `${f.name} ${f.id} ${f.description} ${f.specIds.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const mul = featSort.dir === 'asc' ? 1 : -1;
      if (featSort.key === 'name') {
        return a.name.localeCompare(b.name) * mul;
      }
      const va = a[featSort.key];
      const vb = b[featSort.key];
      if (va === null || va === undefined) {
        if (vb === null || vb === undefined) return a.name.localeCompare(b.name);
        return 1;
      }
      if (vb === null || vb === undefined) return -1;
      if (va === vb) return a.name.localeCompare(b.name);
      return (va - vb) * mul;
    });

    return list;
  }, [features, query, selectedBaseline, activeTier, telemetryOnly, selectedGroup, specById, featSort]);

  const toggleSpecSort = (key: SpecSortKey) => {
    setSpecSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
        : { key, dir: key === 'title' ? 'asc' : 'desc' }
    );
  };

  const toggleFeatSort = (key: FeatureSortKey) => {
    setFeatSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'desc' ? 'asc' : 'desc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' }
    );
  };

  const switchView = (next: ViewMode) => {
    setView(next);
    // Filters that only exist in one view should not linger invisibly when
    // the reader switches to the other one.
    if (next === 'features') {
      setSelectedMaturity('all');
      onChangeGap('all');
    } else {
      setSelectedBaseline('all');
    }
  };

  const hasActiveFilters =
    query !== '' ||
    selectedGroup !== 'all' ||
    selectedMaturity !== 'all' ||
    selectedBaseline !== 'all' ||
    activeTier !== 'all' ||
    activeGap !== 'all' ||
    telemetryOnly;

  const resetAll = () => {
    setQuery('');
    setSelectedGroup('all');
    setSelectedMaturity('all');
    setSelectedBaseline('all');
    onChangeTier('all');
    onChangeGap('all');
    setTelemetryOnly(false);
  };

  const resultCount =
    view === 'specs' ? filteredSpecs.length : filteredFeatures.length;
  const totalCount = view === 'specs' ? specs.length : features.length;

  return (
    <div className="explorer">
      <div className="explorer__toolbar">
        <div className="explorer__toolbar-row">
          <div className="view-switch" role="group" aria-label="Explorer view">
            <button
              type="button"
              className="view-switch__btn"
              aria-pressed={view === 'specs'}
              onClick={() => switchView('specs')}
            >
              Specifications
              <span className="view-switch__count">{specs.length}</span>
            </button>
            <button
              type="button"
              className="view-switch__btn"
              aria-pressed={view === 'features'}
              onClick={() => switchView('features')}
            >
              Web features
              <span className="view-switch__count">{features.length}</span>
            </button>
          </div>

          <div className="explorer__actions">
            {hasActiveFilters && (
              <button
                type="button"
                className="button button--alt button--compact"
                onClick={resetAll}
              >
                Clear filters
              </button>
            )}
            {view === 'specs' && (
              <button
                type="button"
                className="button button--compact"
                onClick={() => onExportCsv(filteredSpecs)}
              >
                Export CSV
              </button>
            )}
          </div>
        </div>

        <div className="filter-grid">
          <div className="filter-field filter-field--search">
            <label className="field-label" htmlFor="explorer-search">
              Search
            </label>
            <input
              id="explorer-search"
              type="search"
              placeholder={
                view === 'specs'
                  ? 'Spec title, shortname or Working Group'
                  : 'Feature name, description or spec ID'
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label className="field-label" htmlFor="filter-group">
              Working group
            </label>
            <select
              id="filter-group"
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
            >
              <option value="all">All groups ({groups.length})</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {view === 'specs' ? (
            <>
              <div className="filter-field">
                <label className="field-label" htmlFor="filter-maturity">
                  Maturity
                </label>
                <select
                  id="filter-maturity"
                  value={selectedMaturity}
                  onChange={(e) => setSelectedMaturity(e.target.value as Maturity | 'all')}
                >
                  <option value="all">All maturities</option>
                  {MATURITIES.map((m) => (
                    <option key={m} value={m}>
                      {m} — {MATURITY_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-field">
                <label className="field-label" htmlFor="filter-gap">
                  Gap signal
                </label>
                <select
                  id="filter-gap"
                  value={activeGap}
                  onChange={(e) => onChangeGap(e.target.value as AdoptionGap | 'all')}
                >
                  <option value="all">All gap states</option>
                  <option value="underadopted">Under-adopted</option>
                  <option value="ahead-of-spec">Ahead of spec</option>
                  <option value="aligned">Aligned</option>
                  <option value="partial">Partial telemetry</option>
                  <option value="unmeasured">Unmeasured</option>
                </select>
              </div>
            </>
          ) : (
            <div className="filter-field">
              <label className="field-label" htmlFor="filter-baseline">
                Baseline
              </label>
              <select
                id="filter-baseline"
                value={selectedBaseline}
                onChange={(e) => setSelectedBaseline(e.target.value as BaselineStatus | 'all')}
              >
                <option value="all">All Baseline statuses</option>
                <option value="widely">Widely available</option>
                <option value="newly">Newly available</option>
                <option value="limited">Limited availability</option>
              </select>
            </div>
          )}

          <div className="filter-field">
            <label className="field-label" htmlFor="filter-tier">
              Adoption tier
            </label>
            <select
              id="filter-tier"
              value={activeTier}
              onChange={(e) => onChangeTier(e.target.value as AdoptionTier | 'all')}
            >
              <option value="all">All adoption tiers</option>
              {(Object.keys(TIER_META) as AdoptionTier[]).map((t) => (
                <option key={t} value={t}>
                  {TIER_META[t].label} ({TIER_META[t].range})
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field filter-field--check">
            <label className="check-field" htmlFor="filter-telemetry">
              <input
                id="filter-telemetry"
                type="checkbox"
                checked={telemetryOnly}
                onChange={(e) => setTelemetryOnly(e.target.checked)}
              />
              Measured only
            </label>
          </div>
        </div>

        <p className="explorer__status" role="status">
          Showing <strong>{resultCount}</strong> of {totalCount}{' '}
          {view === 'specs' ? 'specifications' : 'web features'}
          {activeGap !== 'all' && view === 'specs' && (
            <span className="status-flag">{GAP_LABELS[activeGap]}</span>
          )}
          {activeTier !== 'all' && (
            <span className="status-flag">{TIER_META[activeTier].label}</span>
          )}
          {resultCount > 8 && (
            <span className="status-hint">
              Scroll inside the table to browse all results.
            </span>
          )}
        </p>
      </div>

      {view === 'specs' ? (
        filteredSpecs.length === 0 ? (
          <div className="empty-state">
            <p>No W3C specifications match the current filters.</p>
            <button type="button" className="button button--alt" onClick={resetAll}>
              Clear all filters
            </button>
          </div>
        ) : (
          <div
            className="table-wrap explorer__table"
            role="region"
            aria-labelledby="spec-table-caption"
            tabIndex={0}
          >
            <table className="data-table">
              <caption className="visuallyhidden" id="spec-table-caption">
                W3C Web Platform specifications ranked by median measured
                feature usage, with peak usage, Baseline and WPT context
              </caption>
              <thead>
                <tr>
                  <th scope="col">
                    <SortButton
                      label="W3C specification"
                      active={specSort.key === 'title'}
                      dir={specSort.dir}
                      onClick={() => toggleSpecSort('title')}
                    />
                  </th>
                  <th scope="col">Maturity</th>
                  <th scope="col">
                    <SortButton
                      label="Median feature usage"
                      active={specSort.key === 'medianUsageDaily'}
                      dir={specSort.dir}
                      onClick={() => toggleSpecSort('medianUsageDaily')}
                    />
                  </th>
                  <th scope="col">
                    <SortButton
                      label="Baseline widely"
                      active={specSort.key === 'widelyRatio'}
                      dir={specSort.dir}
                      onClick={() => toggleSpecSort('widelyRatio')}
                    />
                  </th>
                  <th scope="col">
                    <SortButton
                      label="WPT interop"
                      active={specSort.key === 'avgWptScore'}
                      dir={specSort.dir}
                      onClick={() => toggleSpecSort('avgWptScore')}
                    />
                  </th>
                  <th scope="col">
                    <SortButton
                      label="Features"
                      active={specSort.key === 'featureCount'}
                      dir={specSort.dir}
                      onClick={() => toggleSpecSort('featureCount')}
                    />
                  </th>
                  <th scope="col">Signal</th>
                </tr>
              </thead>
              <tbody>
                {filteredSpecs.map((spec) => (
                  <tr
                    key={spec.id}
                    className="is-clickable"
                    onClick={() => onSelectSpec(spec)}
                  >
                    <td>
                      <button
                        type="button"
                        className="row-title"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectSpec(spec);
                        }}
                      >
                        {spec.title}
                      </button>
                      <span className="row-sub">
                        {spec.groups[0] || 'W3C'} ·{' '}
                        <span className="mono">{spec.id}</span>
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge badge-${spec.maturity.toLowerCase()}`}
                        title={spec.rawStatus}
                      >
                        {spec.maturity}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          spec.medianUsageDaily !== null
                            ? 'usage-value'
                            : 'usage-value usage-value--none'
                        }
                      >
                        {formatUsagePct(spec.medianUsageDaily)}
                      </span>
                      <span className="usage-bar-track" aria-hidden="true">
                        <span
                          className="usage-bar-fill"
                          style={{
                            width: `${usageToLogBarPct(spec.medianUsageDaily)}%`,
                            background: TIER_META[spec.adoptionTier].color,
                          }}
                        />
                      </span>
                      <span className="row-sub">
                        {spec.maxUsageDaily !== null && (
                          <>Peak {formatUsagePct(spec.maxUsageDaily)} · </>
                        )}
                        {spec.featuresWithTelemetryCount}/{spec.featureCount}{' '}
                        features measured
                        {spec.maxUsageDaily !== null && spec.featureCoverage < 0.5 && (
                          <> · partial coverage</>
                        )}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${spec.baselineDominant}`}>
                        {formatPct(spec.widelyRatio)} widely
                      </span>
                      <span className="row-sub">
                        {spec.avgBrowserSupport}/4 browsers
                      </span>
                    </td>
                    <td className="mono">{formatPct(spec.avgWptScore)}</td>
                    <td className="mono">{spec.featureCount}</td>
                    <td>
                      <span className={`badge badge-${spec.adoptionGap}`}>
                        {GAP_LABELS[spec.adoptionGap]}
                      </span>
                      {(() => {
                        const featureNote = formatFeatureGapSummary(spec);
                        return featureNote ? (
                          <span className="row-sub">{featureNote}</span>
                        ) : null;
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : filteredFeatures.length === 0 ? (
        <div className="empty-state">
          <p>No web features match the current filters.</p>
          <button type="button" className="button button--alt" onClick={resetAll}>
            Clear all filters
          </button>
        </div>
      ) : (
        <>
          <div
            className="table-wrap explorer__table"
            role="region"
            aria-labelledby="feature-table-caption"
            tabIndex={0}
          >
            <table className="data-table">
              <caption className="visuallyhidden" id="feature-table-caption">
                Mapped web features with daily Chrome usage, Baseline status,
                browser support and Web Platform Tests scores
              </caption>
              <thead>
                <tr>
                  <th scope="col">
                    <SortButton
                      label="Web feature"
                      active={featSort.key === 'name'}
                      dir={featSort.dir}
                      onClick={() => toggleFeatSort('name')}
                    />
                  </th>
                  <th scope="col">W3C spec(s)</th>
                  <th scope="col">
                    <SortButton
                      label="Daily Chrome usage"
                      active={featSort.key === 'usageDaily'}
                      dir={featSort.dir}
                      onClick={() => toggleFeatSort('usageDaily')}
                    />
                  </th>
                  <th scope="col">Baseline</th>
                  <th scope="col">
                    <SortButton
                      label="Browsers"
                      active={featSort.key === 'browserSupportCount'}
                      dir={featSort.dir}
                      onClick={() => toggleFeatSort('browserSupportCount')}
                    />
                  </th>
                  <th scope="col">
                    <SortButton
                      label="WPT"
                      active={featSort.key === 'wptScore'}
                      dir={featSort.dir}
                      onClick={() => toggleFeatSort('wptScore')}
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredFeatures.map((feat) => (
                  <tr key={feat.id}>
                    <td>
                      <a
                        className="row-title row-title--link"
                        href={`https://webstatus.dev/features/${feat.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {feat.name}
                      </a>
                      {feat.description && (
                        <span className="row-sub" title={feat.description}>
                          {feat.description}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className="spec-chips">
                        {feat.specIds.slice(0, 2).map((sid) => {
                          const spec = specById.get(sid);
                          return (
                            <button
                              key={sid}
                              type="button"
                              className="spec-chip"
                              onClick={() => spec && onSelectSpec(spec)}
                            >
                              {sid}
                            </button>
                          );
                        })}
                        {feat.specIds.length > 2 && (
                          <span className="row-sub">
                            +{feat.specIds.length - 2}
                          </span>
                        )}
                      </span>
                    </td>
                    <td>
                      <span
                        className={
                          feat.usageDaily !== null
                            ? 'usage-value'
                            : 'usage-value usage-value--none'
                        }
                      >
                        {formatUsagePct(feat.usageDaily)}
                      </span>
                      <span className="usage-bar-track" aria-hidden="true">
                        <span
                          className="usage-bar-fill"
                          style={{
                            width: `${usageToLogBarPct(feat.usageDaily)}%`,
                            background: TIER_META[feat.adoptionTier].color,
                          }}
                        />
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${feat.baseline}`}>
                        {BASELINE_LABELS[feat.baseline]}
                      </span>
                    </td>
                    <td>
                      <span className="browser-chips">
                        {BROWSER_KEYS.map((b) => {
                          const impl = feat.browsers[b.key];
                          const ok = impl?.status === 'available';
                          return (
                            <span
                              key={b.key}
                              className={`browser-chip ${ok ? 'yes' : 'no'}`}
                              title={`${b.label}: ${
                                ok ? `version ${impl.version}` : 'unavailable'
                              }`}
                            >
                              <span aria-hidden="true">{b.short}</span>
                              <span className="visuallyhidden">
                                {b.label} {ok ? 'supported' : 'not supported'}
                              </span>
                            </span>
                          );
                        })}
                      </span>
                    </td>
                    <td className="mono">{formatPct(feat.wptScore)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function SortButton({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: 'asc' | 'desc';
  onClick: () => void;
}) {
  return (
    <button type="button" className="sort-button" onClick={onClick}>
      {label}
      <span className="sort-button__arrow" aria-hidden="true">
        {active ? (dir === 'desc' ? '↓' : '↑') : '↕'}
      </span>
      <span className="visuallyhidden">
        {active
          ? `, sorted ${dir === 'desc' ? 'descending' : 'ascending'}`
          : ', not sorted'}
      </span>
    </button>
  );
}
