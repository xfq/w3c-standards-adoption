export type Maturity = 'REC' | 'CR' | 'WD' | 'ED' | 'CG' | 'NOTE' | 'DISCONTINUED';
export type BaselineStatus = 'widely' | 'newly' | 'limited';
export type AdoptionTier = 'ubiquitous' | 'mainstream' | 'growing' | 'niche' | 'no-telemetry';
export type AdoptionGap = 'underadopted' | 'ahead-of-spec' | 'aligned' | 'partial' | 'unmeasured';
export type FeatureAdoptionGap = 'underadopted' | 'ahead-of-spec' | 'aligned' | 'unmeasured';
export type CoreBrowser = 'chrome' | 'edge' | 'firefox' | 'safari';

export interface BrowserImpl {
  status: 'available' | 'unavailable';
  version: string | null;
  date: string | null;
}

export interface VendorPosition {
  vendor: string;
  position: string;
  url: string;
}

export interface FeatureRecord {
  id: string;
  name: string;
  description: string;
  groups: string[];
  specIds: string[];
  specLinks: string[];
  baseline: BaselineStatus;
  baselineLowDate: string | null;
  baselineHighDate: string | null;
  usageDaily: number | null;
  adoptionTier: AdoptionTier;
  browsers: Record<CoreBrowser, BrowserImpl>;
  browserSupportCount: number;
  wptScore: number | null;
  wptByBrowser: Partial<Record<CoreBrowser, number>>;
  developerUpvotes: number | null;
  vendorPositions: VendorPosition[];
}

export interface SpecRecord {
  id: string;
  title: string;
  fullTitle: string;
  seriesId: string;
  seriesTitle: string;
  maturity: Maturity;
  rawStatus: string;
  groups: string[];
  specUrl: string;
  nightlyUrl: string;
  releaseUrl: string | null;
  featureIds: string[];
  featureCount: number;
  featuresWithTelemetryCount: number;
  /** 0..1 share of mapped features that publish Chrome UseCounter telemetry. */
  featureCoverage: number;
  /** Maximum daily Chrome usage across measured features. */
  maxUsageDaily: number | null;
  /** Median daily Chrome usage across measured features; drives the adoption tier. */
  medianUsageDaily: number | null;
  adoptionTier: AdoptionTier;
  baselineBreakdown: Record<BaselineStatus, number>;
  baselineDominant: BaselineStatus;
  widelyRatio: number;
  avgWptScore: number | null;
  avgBrowserSupport: number;
  adoptionGap: AdoptionGap;
  underadoptedFeatureCount: number;
  aheadOfSpecFeatureCount: number;
}

export interface DatasetSummary {
  totalW3cSpecs: number;
  mappedSpecs: number;
  specsWithTelemetry: number;
  mappedFeatures: number;
  featuresWithTelemetry: number;
  /** Median of each measured spec's median feature usage. */
  medianSpecUsage: number | null;
  /** Weighted share of mapped features with telemetry across measured specs. */
  measuredFeatureCoverage: number | null;
  /** Specs with telemetry but less than 50% feature coverage. */
  lowCoverageSpecCount: number;
  widelyBaselineFeaturesPct: number;
  underadoptedCount: number;
  aheadOfSpecCount: number;
  tierCounts: Record<AdoptionTier, number>;
}

export interface AdoptionDataset {
  schemaVersion: number;
  generatedAt: string;
  sources: {
    webSpecs: string;
    webstatusApi: string;
    webFeatures: string;
  };
  summary: DatasetSummary;
  groups: string[];
  specs: SpecRecord[];
  features: FeatureRecord[];
}

export interface HistorySnapshot {
  date: string;
  generatedAt: string;
  summary: {
    mappedSpecs: number;
    specsWithTelemetry: number;
    mappedFeatures: number;
    featuresWithTelemetry: number;
    medianSpecUsage: number | null;
    measuredFeatureCoverage?: number | null;
    lowCoverageSpecCount?: number;
    widelyBaselineFeaturesPct: number;
    underadoptedCount: number;
    aheadOfSpecCount: number;
  };
  /** Peak feature usage per spec. Kept separate from the median-based tier. */
  specUsage: Record<string, number>;
}

export interface HistoryDataset {
  schemaVersion?: number;
  snapshots: HistorySnapshot[];
}
