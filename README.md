# W3C Standards Adoption Observatory

An automatically updated web dashboard that evaluates the real-world adoption of W3C standards by combining **demand-side usage telemetry** (Chrome UseCounters) with **supply-side readiness** (Baseline status, browser implementations, and Web Platform Tests).

**Live:** https://xfq.github.io/w3c-standards-adoption/

[![W3C Standards Adoption Observatory dashboard screenshot](docs/screenshot.png)](https://xfq.github.io/w3c-standards-adoption/)

## Data Sources

The data pipeline (`scripts/fetch-data.mjs`) joins four open upstream datasets:

1. **W3C Specs** — [`w3c/browser-specs`](https://github.com/w3c/browser-specs) (`web-specs` `index.json`) for official W3C specifications, Working Groups / Community Groups, and maturity status (`REC`, `CR`, `WD`, `ED`, `CG`, `NOTE`).
2. **Web Platform Dashboard API** — [`api.webstatus.dev/v1/features`](https://webstatus.dev/) for daily Chrome UseCounter page-load percentages (`usage.chrome.daily`), Baseline status (`widely` / `newly` / `limited`), browser implementation versions, and WPT interop scores.
3. **Web Features Metadata** — [`web-platform-dx/web-features`](https://github.com/web-platform-dx/web-features) (`data.json`) for human-readable feature descriptions and groups.
4. **WebDX CG Spec Mapping** — [`web-specs.json`](https://github.com/web-platform-dx/web-features-mappings/blob/main/mappings/web-specs.json) for feature-to-spec shortnames. Each refresh reads the upstream mapping and indexes feature records by W3C spec shortname for aggregation.

> Specs or features without Chrome UseCounter telemetry are explicitly marked **`No telemetry`** rather than `0%`.

Upstream `web-specs` and `web-features` package versions are pinned in `scripts/fetch-data.mjs` to control which package versions each daily build uses. Bump them deliberately when adopting a newer data source version.

## Metrics & Classifications

- **Adoption tiers** (by the **median measured feature usage** within a spec, so one widely used feature cannot make a broad draft look ubiquitous):
  - Ubiquitous: `≥ 10%`
  - Mainstream: `1% – 10%`
  - Growing: `0.1% – 1%`
  - Niche: `< 0.1%`
  - No telemetry: No UseCounter published
  - Each spec also records **peak feature usage** and **feature telemetry coverage** (`measured features / mapped features`). Specs with less than 50% coverage are marked as partial in the explorer.
- **Supply vs. demand gap signals** (feature-level, then aggregated conservatively):
  - **Under-adopted:** at least 50% of mapped features have telemetry, a majority of **all** mapped features are Baseline Widely yet used on `< 0.5%` of Chrome page loads, and no feature in the spec reaches `1%` daily usage.
  - **Ahead of spec:** an early-stage specification (`ED`, `WD`, or `CG`) whose mapped features are all Baseline Newly or Widely Available, even without usage telemetry. Early-stage specifications also qualify when at least 50% of mapped features have telemetry and a majority of **all** mapped features are Baseline Limited and used on `≥ 5%` of Chrome page loads.
  - **Partial telemetry:** some features have telemetry, but coverage is below 50% or unmeasured features prevent a majority of all mapped features from agreeing; individual feature signals are surfaced in the explorer and detail modal instead of extrapolating to the entire spec.
  - **Aligned:** measured supply and demand are broadly consistent across the spec.

Usage currently includes Chrome page-load telemetry only, since I haven't yet found any other good, large-scale data sources.

## Quick Start

Requires Node.js 20+.

```bash
# Install dependencies
npm install

# Fetch fresh W3C spec & Chrome UseCounter snapshots
npm run fetch-data

# Start the local dev server
npm run dev
```

Then open **http://localhost:5173** in your browser (Vite prints the exact URL in your terminal if port `5173` is already in use).

To preview the production build instead:

```bash
npm run build
npm run preview
```

Then open **http://localhost:4173** in your browser.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run fetch-data` | Pulls latest upstream data, updates `public/data/latest.json`, and appends today's snapshot to `public/data/history.json`. |
| `npm run dev` | Starts the Vite development server. |
| `npm run build` | Type-checks with TypeScript (`tsc --noEmit`) and builds the static bundle to `dist/`. |
| `npm run preview` | Serves the production `dist/` bundle locally. |
| `npm test` | Runs unit tests for URL normalization, maturity mapping, and adoption scoring (`node --test`). |

## Automated Daily Updates

`.github/workflows/update-data.yml` runs daily at **06:00 UTC** (and supports manual `workflow_dispatch`):

1. Executes `npm run fetch-data` to refresh `public/data/latest.json` and append a compact daily entry to `public/data/history.json` (used to render per-spec trend sparklines).
2. Runs `npm test` and `npm run build` to verify integrity.
3. Commits updated snapshots if any data changed.

Connect the repository to Cloudflare Pages or GitHub Pages (build command: `npm run build`, output directory: `dist`) to redeploy automatically whenever a new daily snapshot is committed.

## Project Structure

```text
├── .github/workflows/update-data.yml   # Daily automated data refresh
├── public/data/
│   ├── latest.json                     # Latest normalized W3C specs & features
│   └── history.json                    # Daily time-series snapshots (up to 365 days)
├── public/w3c/                          # Vendored W3C Design System assets
│   ├── styles/                          # core.css & advanced.css
│   └── fonts/notosans/                  # Noto Sans webfont files
├── scripts/
│   ├── fetch-data.mjs                  # ETL entrypoint
│   ├── lib/pipeline.mjs                # Pure URL matching & adoption scoring
│   └── pipeline.test.mjs               # Pipeline unit tests
└── src/
    ├── App.tsx                         # Dashboard shell & state
    ├── styles.css                      # Dashboard layer on the W3C Design System
    ├── types.ts                        # Dataset TypeScript types
    ├── utils/format.ts                 # Formatters & CSV export
    └── components/
        ├── SiteChrome.tsx              # W3C-style global header & footer
        ├── KpiStrip.tsx                # Top-level Supply vs. Demand KPIs
        ├── AdoptionMix.tsx             # Hero adoption-mix donut
        ├── AdoptionCharts.tsx          # Tier distribution & readiness/usage plot
        ├── StandardsTable.tsx          # Spec & Feature explorer with filters/sorting
        ├── SpecDetailModal.tsx         # Native <dialog> detail view & sparkline
        └── Methodology.tsx             # Data sources & supply/demand note
```
