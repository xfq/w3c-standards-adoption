import { useEffect, useMemo, useState } from 'react';
import { AdoptionCharts } from './components/AdoptionCharts';
import { AdoptionMix } from './components/AdoptionMix';
import { KpiStrip } from './components/KpiStrip';
import { Methodology } from './components/Methodology';
import { SiteFooter, SiteHeader } from './components/SiteChrome';
import { SpecDetailModal } from './components/SpecDetailModal';
import { StandardsTable } from './components/StandardsTable';
import type {
  AdoptionDataset,
  AdoptionGap,
  AdoptionTier,
  HistoryDataset,
  SpecRecord,
} from './types';
import { formatTimestampUtc, specsToCsv } from './utils/format';

export function App() {
  const [dataset, setDataset] = useState<AdoptionDataset | null>(null);
  const [history, setHistory] = useState<HistoryDataset>({ snapshots: [] });
  const [error, setError] = useState<string | null>(null);

  const [activeTier, setActiveTier] = useState<AdoptionTier | 'all'>('all');
  const [activeGap, setActiveGap] = useState<AdoptionGap | 'all'>('all');
  const [selectedSpec, setSelectedSpec] = useState<SpecRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [latestRes, histRes] = await Promise.all([
          fetch('./data/latest.json'),
          fetch('./data/history.json').catch(() => null),
        ]);
        if (!latestRes.ok) {
          throw new Error(`Failed to load latest.json (HTTP ${latestRes.status})`);
        }
        const latestData: AdoptionDataset = await latestRes.json();
        const histData: HistoryDataset =
          histRes && histRes.ok ? await histRes.json() : { snapshots: [] };

        if (!cancelled) {
          setDataset(latestData);
          setHistory(histData);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unknown error loading data');
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedSpecFeatures = useMemo(() => {
    if (!selectedSpec || !dataset) return [];
    const idSet = new Set(selectedSpec.featureIds);
    return dataset.features.filter((f) => idSet.has(f.id));
  }, [selectedSpec, dataset]);

  const handleExportCsv = (filteredSpecs: SpecRecord[]) => {
    const csv = specsToCsv(filteredSpecs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `w3c-standards-adoption-${dataset?.generatedAt.slice(0, 10) || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (error) {
    return (
      <div className="page">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">
          <div className="l-box note note--error" role="alert">
            <h1 className="h4">Unable to load the adoption dataset</h1>
            <p>{error}</p>
            <p>
              Run <code>npm run fetch-data</code> to generate{' '}
              <code>public/data/latest.json</code>, then reload this page.
            </p>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="page">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main">
          <div className="loading-panel" role="status">
            <span className="loading-dot" aria-hidden="true" />
            Loading the latest adoption snapshot…
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="page">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <SiteHeader />

      {/* <nav id="breadcrumb" aria-label="Breadcrumb">
        <div className="l-center">
          <div className="l-cluster">
            <ol className="breadcrumbs clean-list">
              <li>
                <a href="https://www.w3.org/">W3C</a>
              </li>
              <li>
                <a href="https://www.w3.org/standards/">Standards</a>
              </li>
              <li>
                <a href="#top" aria-current="page">
                  Adoption Observatory
                </a>
              </li>
            </ol>
          </div>
        </div>
      </nav> */}

      <main id="main">
        <div className="u-full-width hero hero--observatory">
          <div className="l-center">
            <div className="hero__grid">
              <div className="hero__copy">
                <p className="hero__eyebrow">
                  <span className="live-dot" aria-hidden="true" />
                  Live dataset · {formatTimestampUtc(dataset.generatedAt)}
                </p>
                <h1>How widely are W3C standards used on the web?</h1>
                <p className="lead">
                  The Adoption Observatory joins W3C specifications with Baseline, Web Platform Tests and Chrome page-load telemetry, so you can see where browser support and real-world use diverge. Usage figures are Chrome-only, not all browsers or users.
                </p>
                <div className="hero__actions">
                  <a className="button" href="#explorer">
                    Explore the standards
                  </a>
                  <a className="button button--alt" href="#methodology">
                    How to read this
                  </a>
                </div>
              </div>

              <AdoptionMix summary={dataset.summary} />
            </div>
          </div>
        </div>

        <KpiStrip
          summary={dataset.summary}
          activeGap={activeGap}
          onSelectGap={setActiveGap}
        />

        <section
          className="component"
          id="adoption"
          aria-labelledby="adoption-heading"
        >
          <header className="section-header">
            <p className="section-eyebrow">Distribution and quadrants</p>
            <h2 id="adoption-heading">Support is not the same as usage</h2>
            <p className="section-intro">
              Adoption tiers group specifications by median measured feature usage. The scatter plot places each measured specification by supply readiness (browsers and WPT) against its peak feature usage.
            </p>
          </header>

          <AdoptionCharts
            summary={dataset.summary}
            specs={dataset.specs}
            activeTier={activeTier}
            onSelectTier={setActiveTier}
            onSelectSpec={setSelectedSpec}
          />
        </section>

        <section
          className="component"
          id="explorer"
          aria-labelledby="explorer-heading"
        >
          <header className="section-header">
            <p className="section-eyebrow">Explorer</p>
            <h2 id="explorer-heading">Browse by specification or feature</h2>
            <p className="section-intro">
              Filter, sort and search the full dataset. Each specification shows its median feature usage, peak usage and telemetry coverage. Select one to see its mapped features, browser support and recorded history.
            </p>
          </header>

          <StandardsTable
            specs={dataset.specs}
            features={dataset.features}
            groups={dataset.groups}
            activeTier={activeTier}
            activeGap={activeGap}
            onChangeTier={setActiveTier}
            onChangeGap={setActiveGap}
            onSelectSpec={setSelectedSpec}
            onExportCsv={handleExportCsv}
          />
        </section>

        <Methodology />
      </main>

      <SpecDetailModal
        spec={selectedSpec}
        features={selectedSpecFeatures}
        historySnapshots={history.snapshots}
        onClose={() => setSelectedSpec(null)}
      />

      <SiteFooter />
    </div>
  );
}
