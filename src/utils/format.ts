import type {
  AdoptionGap,
  AdoptionTier,
  BaselineStatus,
  FeatureAdoptionGap,
  Maturity,
  SpecRecord,
} from '../types';

export function formatUsagePct(fraction: number | null | undefined): string {
  if (fraction === null || fraction === undefined || Number.isNaN(fraction)) {
    return 'No telemetry';
  }
  const pct = fraction * 100;
  if (pct >= 10) return `${pct.toFixed(1)}%`;
  if (pct >= 1) return `${pct.toFixed(2)}%`;
  if (pct >= 0.01) return `${pct.toFixed(3)}%`;
  if (pct > 0) return `<0.01%`;
  return '0.00%';
}

export function formatPct(fraction: number | null | undefined): string {
  if (fraction === null || fraction === undefined || Number.isNaN(fraction)) return '—';
  return `${Math.round(fraction * 100)}%`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatTimestampUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      hour12: false,
    }) + ' UTC'
  );
}

/**
 * Convert a usage fraction (0..1) into a log-scaled visual bar width (0..100%).
 * Maps 0.0001% (1e-6) -> 4% width, 100% (1) -> 100% width.
 */
export function usageToLogBarPct(fraction: number | null | undefined): number {
  if (fraction === null || fraction === undefined || fraction <= 0) return 0;
  const clamped = Math.min(1, Math.max(1e-6, fraction));
  const minLog = -6;
  const maxLog = 0;
  const normalized = (Math.log10(clamped) - minLog) / (maxLog - minLog);
  return Math.round(Math.max(4, Math.min(100, normalized * 100)));
}

export const MATURITY_LABELS: Record<Maturity, string> = {
  REC: 'W3C Recommendation',
  CR: 'Candidate Rec',
  WD: 'Working Draft',
  ED: "Editor's Draft",
  CG: 'Community Group',
  NOTE: 'W3C Note',
  DISCONTINUED: 'Discontinued',
};

export const TIER_META: Record<
  AdoptionTier,
  { label: string; range: string; color: string }
> = {
  ubiquitous: { label: 'Ubiquitous', range: '≥ 10% page loads', color: '#005A9C' },
  mainstream: { label: 'Mainstream', range: '1% – 10%', color: '#237978' },
  growing: { label: 'Growing', range: '0.1% – 1%', color: '#1BC0D7' },
  niche: { label: 'Niche', range: '< 0.1%', color: '#545454' },
  'no-telemetry': { label: 'No telemetry', range: 'No UseCounter', color: '#CAC9C9' },
};

export const GAP_META: Record<AdoptionGap, { label: string; color: string }> = {
  underadopted: { label: 'Under-adopted', color: '#A82615' },
  'ahead-of-spec': { label: 'Ahead of spec', color: '#C28605' },
  aligned: { label: 'Aligned', color: '#046704' },
  partial: { label: 'Partial telemetry', color: '#6E7781' },
  unmeasured: { label: 'Unmeasured', color: '#545454' },
};

export const BASELINE_LABELS: Record<BaselineStatus, string> = {
  widely: 'Widely Available',
  newly: 'Newly Available',
  limited: 'Limited',
};

export const GAP_LABELS: Record<AdoptionGap, string> = {
  underadopted: 'Under-adopted',
  'ahead-of-spec': 'Ahead of spec',
  aligned: 'Aligned',
  partial: 'Partial telemetry',
  unmeasured: 'Unmeasured',
};

export function classifyFeatureGap({
  baseline,
  usageDaily,
  maturity,
}: {
  baseline: BaselineStatus;
  usageDaily: number | null;
  maturity: Maturity;
}): FeatureAdoptionGap {
  if (usageDaily === null || usageDaily === undefined || Number.isNaN(usageDaily)) {
    return 'unmeasured';
  }
  if (baseline === 'widely' && usageDaily < 0.005) return 'underadopted';
  const earlySpec = maturity === 'ED' || maturity === 'WD' || maturity === 'CG';
  if (earlySpec && baseline === 'limited' && usageDaily >= 0.05) return 'ahead-of-spec';
  return 'aligned';
}

export function formatFeatureGapSummary(spec: SpecRecord): string | null {
  const parts: string[] = [];
  if (spec.underadoptedFeatureCount > 0) {
    parts.push(
      `${spec.underadoptedFeatureCount} under-adopted feature${
        spec.underadoptedFeatureCount === 1 ? '' : 's'
      }`
    );
  }
  if (spec.aheadOfSpecFeatureCount > 0) {
    parts.push(
      `${spec.aheadOfSpecFeatureCount} ahead-of-spec feature${
        spec.aheadOfSpecFeatureCount === 1 ? '' : 's'
      }`
    );
  }
  return parts.length ? parts.join(' · ') : null;
}

export function specsToCsv(specs: SpecRecord[]): string {
  const header = [
    'Spec ID',
    'Title',
    'Maturity',
    'Raw Status',
    'W3C Working Groups',
    'Features',
    'Feature Telemetry Coverage (%)',
    'Peak Chrome Usage (%)',
    'Median Chrome Usage (%)',
    'Adoption Tier',
    'Baseline Widely (%)',
    'Avg Browser Support (/4)',
    'Avg WPT Score (%)',
    'Adoption Gap',
    'Spec URL',
  ];
  const escape = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = specs.map((s) =>
    [
      s.id,
      s.fullTitle,
      s.maturity,
      s.rawStatus,
      s.groups.join('; '),
      s.featureCount,
      Math.round((s.featureCoverage ?? 0) * 100),
      s.maxUsageDaily !== null ? (s.maxUsageDaily * 100).toFixed(5) : '',
      s.medianUsageDaily !== null ? (s.medianUsageDaily * 100).toFixed(5) : '',
      s.adoptionTier,
      Math.round(s.widelyRatio * 100),
      s.avgBrowserSupport,
      s.avgWptScore !== null ? Math.round(s.avgWptScore * 100) : '',
      s.adoptionGap,
      s.specUrl,
    ]
      .map(escape)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}
