/**
 * Pure data-normalization, URL-matching, and adoption-scoring logic
 * for the W3C Standards Adoption Dashboard.
 */

export const CORE_BROWSERS = ['chrome', 'edge', 'firefox', 'safari'];

/**
 * Normalize a specification URL for reliable matching across web-specs and web-features.
 * Strips hash fragments, query strings, trailing index/Overview filenames, and trailing slashes.
 * @param {string} rawUrl
 * @returns {string | null}
 */
export function normalizeSpecUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const u = new URL(rawUrl.trim());
    const protocol = 'https:';
    const host = u.hostname.toLowerCase();
    let pathname = u.pathname
      .replace(/\/(index|Overview|Spec)\.html$/i, '')
      .replace(/\/+$/, '');
    return `${protocol}//${host}${pathname}`;
  } catch {
    return null;
  }
}

/**
 * Map raw W3C spec status string to a canonical maturity bucket.
 * @param {string | undefined | null} rawStatus
 * @returns {'REC' | 'CR' | 'WD' | 'ED' | 'CG' | 'NOTE' | 'DISCONTINUED'}
 */
export function classifyMaturity(rawStatus) {
  const s = (rawStatus || '').toLowerCase();
  if (s.includes('discontinued')) return 'DISCONTINUED';
  if (s === 'recommendation' || s.startsWith('w3c recommendation')) return 'REC';
  if (s.includes('candidate recommendation')) return 'CR';
  if (s.includes('working draft')) return 'WD';
  if (s.includes('community group') || s.includes('unofficial')) return 'CG';
  if (s.includes('note') || s.includes('statement') || s.includes('registry') || s.includes('finding')) return 'NOTE';
  return 'ED';
}

/**
 * Classify Chrome daily page-load usage fraction (0..1) into an adoption tier.
 * @param {number | null | undefined} usage
 * @returns {'ubiquitous' | 'mainstream' | 'growing' | 'niche' | 'no-telemetry'}
 */
export function classifyAdoptionTier(usage) {
  if (usage === null || usage === undefined || Number.isNaN(usage)) return 'no-telemetry';
  if (usage >= 0.1) return 'ubiquitous';
  if (usage >= 0.01) return 'mainstream';
  if (usage >= 0.001) return 'growing';
  return 'niche';
}

/**
 * Compute median of a non-empty numeric array, or null if empty.
 * @param {number[]} values
 * @returns {number | null}
 */
export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

/**
 * Round a floating point metric to a fixed number of decimals.
 * @param {number | null} val
 * @param {number} digits
 * @returns {number | null}
 */
export function roundMetric(val, digits = 6) {
  if (val === null || val === undefined || Number.isNaN(val)) return null;
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

/**
 * Candidate URLs that identify a spec, including nightly/release aliases.
 * @param {any} spec
 * @returns {string[]}
 */
function specCandidateUrls(spec) {
  return [
    spec.url,
    spec.nightly?.url,
    spec.release?.url,
    ...(spec.nightly?.alternateUrls || []),
    ...(spec.release?.alternateUrls || []),
  ];
}

/**
 * Add a spec to a normalized-URL candidate list without duplicating shortnames.
 * @param {Map<string, any[]>} map
 * @param {string | undefined | null} rawUrl
 * @param {any} spec
 */
function addUrlCandidate(map, rawUrl, spec) {
  const norm = normalizeSpecUrl(rawUrl);
  if (!norm || !spec?.shortname) return;
  const candidates = map.get(norm) || [];
  if (!candidates.some((candidate) => candidate.shortname === spec.shortname)) {
    candidates.push(spec);
  }
  map.set(norm, candidates);
}

/**
 * Resolve a shared URL to one spec. A nightly URL can be shared by every level
 * of a series; in that case prefer the series' current specification.
 * @param {any[] | undefined} candidates
 * @returns {any | null}
 */
function resolveSpecCandidates(candidates) {
  if (!candidates || candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const current = candidates.find(
    (spec) => spec.shortname && spec.shortname === spec.series?.currentSpecification
  );
  if (current) return current;
  const released = candidates.find((spec) => spec.release?.url);
  return released || candidates[0];
}

/**
 * Hosts whose URL path may safely be used as a shortname fallback.
 * Deliberately excludes arbitrary hosts such as github.com, where a commit
 * URL path could otherwise be mistaken for a specification shortname.
 * @param {string} hostname
 */
function isTrustedSpecHost(hostname) {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  return (
    host === 'w3.org' ||
    host === 'w3c.github.io' ||
    host === 'wicg.github.io' ||
    host === 'drafts.csswg.org' ||
    host === 'drafts.css-houdini.org' ||
    host === 'drafts.fxtf.org' ||
    host === 'svgwg.org'
  );
}

/**
 * Extract a likely shortname from a trusted specification URL.
 * Handles dated W3C TR URLs such as /TR/2022/WD-selectors-4-20220507/.
 * @param {string} rawUrl
 * @returns {string | null}
 */
function shortnameFromSpecUrl(rawUrl) {
  try {
    const u = new URL(rawUrl.trim());
    if (!isTrustedSpecHost(u.hostname)) return null;
    const dated = u.pathname.match(/\/(?:TR\/\d{4}|TR)\/(?:[A-Z]+-)?([^/]+?)-\d{8}(?:\/|$)/i);
    if (dated) return dated[1].toLowerCase();
    const segments = u.pathname.replace(/\/+$/, '').split('/').filter(Boolean);
    if (segments.length === 0) return null;
    return segments[segments.length - 1].replace(/\.(?:html?|txt)$/i, '').toLowerCase() || null;
  } catch {
    return null;
  }
}

/**
 * w3c.github.io and wicg.github.io are aliases for the same GitHub Pages
 * repositories in practice; return the alternate URL for lookup.
 * @param {string} rawUrl
 * @returns {string[]}
 */
function alternateSpecUrls(rawUrl) {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    if (host !== 'w3c.github.io' && host !== 'wicg.github.io') return [];
    u.hostname = host === 'w3c.github.io' ? 'wicg.github.io' : 'w3c.github.io';
    const alternate = normalizeSpecUrl(u.toString());
    return alternate ? [alternate] : [];
  } catch {
    return [];
  }
}

/**
 * Build URL lookup maps for W3C specs from web-specs index.json.
 * @param {Array<any>} allSpecs
 */
export function buildW3cSpecIndex(allSpecs) {
  const w3cSpecs = allSpecs.filter((s) => s.organization === 'W3C');
  const byShortname = new Map(w3cSpecs.map((s) => [s.shortname, s]));

  /** @type {Map<string, any[]>} */
  const exactUrlMap = new Map();
  /** @type {Map<string, any[]>} */
  const seriesUrlMap = new Map();

  for (const spec of w3cSpecs) {
    for (const url of specCandidateUrls(spec)) {
      addUrlCandidate(exactUrlMap, url, spec);
    }

    const currentSpec =
      (spec.series?.currentSpecification && byShortname.get(spec.series.currentSpecification)) ||
      spec;
    for (const url of [spec.series?.nightlyUrl, spec.series?.releaseUrl]) {
      addUrlCandidate(seriesUrlMap, url, currentSpec);
    }
  }

  // Pre-sort exact URLs by descending length for prefix matching (e.g. multipage subpaths)
  const exactUrlEntries = [...exactUrlMap.entries()].sort((a, b) => b[0].length - a[0].length);
  const seriesUrlEntries = [...seriesUrlMap.entries()].sort((a, b) => b[0].length - a[0].length);

  /**
   * @param {Map<string, any[]>} map
   * @param {string} norm
   */
  function resolveFromMap(map, norm) {
    return resolveSpecCandidates(map.get(norm));
  }

  /**
   * Match a feature spec link URL to a W3C spec object.
   * @param {string} link
   */
  function matchUrl(link) {
    const norm = normalizeSpecUrl(link);
    if (!norm) return null;

    const exact = resolveFromMap(exactUrlMap, norm);
    if (exact) return exact;
    const series = resolveFromMap(seriesUrlMap, norm);
    if (series) return series;

    for (const [prefix, candidates] of exactUrlEntries) {
      if (norm.startsWith(prefix + '/')) return resolveSpecCandidates(candidates);
    }
    for (const [prefix, candidates] of seriesUrlEntries) {
      if (norm.startsWith(prefix + '/')) return resolveSpecCandidates(candidates);
    }

    // Try w3c.github.io <-> wicg.github.io aliases.
    for (const alternate of alternateSpecUrls(link)) {
      const aliasExact = resolveFromMap(exactUrlMap, alternate);
      if (aliasExact) return aliasExact;
      const aliasSeries = resolveFromMap(seriesUrlMap, alternate);
      if (aliasSeries) return aliasSeries;
      for (const [prefix, candidates] of exactUrlEntries) {
        if (alternate.startsWith(prefix + '/')) return resolveSpecCandidates(candidates);
      }
      for (const [prefix, candidates] of seriesUrlEntries) {
        if (alternate.startsWith(prefix + '/')) return resolveSpecCandidates(candidates);
      }
    }

    // Last resort: a trusted host path segment that exactly matches a
    // known shortname. This covers www.w3.org/TR/device-memory/ and dated TR
    // URLs without allowing arbitrary GitHub commit URLs to match.
    const shortname = shortnameFromSpecUrl(link);
    if (shortname && byShortname.has(shortname)) {
      return byShortname.get(shortname);
    }

    return null;
  }

  return { w3cSpecs, byShortname, matchUrl };
}

function isEarlySpec(maturity) {
  return maturity === 'ED' || maturity === 'WD' || maturity === 'CG';
}

/**
 * Classify an individual feature's supply/demand signal.
 * @param {object} params
 * @param {'widely' | 'newly' | 'limited'} params.baseline
 * @param {number | null} params.usageDaily
 * @param {'REC' | 'CR' | 'WD' | 'ED' | 'CG' | 'NOTE' | 'DISCONTINUED'} params.maturity
 * @returns {'underadopted' | 'ahead-of-spec' | 'aligned' | 'unmeasured'}
 */
export function classifyFeatureAdoptionGap({ baseline, usageDaily, maturity }) {
  if (usageDaily === null || usageDaily === undefined || Number.isNaN(usageDaily)) {
    return 'unmeasured';
  }
  if (baseline === 'widely' && usageDaily < 0.005) return 'underadopted';
  if (isEarlySpec(maturity) && baseline === 'limited' && usageDaily >= 0.05) return 'ahead-of-spec';
  return 'aligned';
}

export const MIN_SPEC_TELEMETRY_COVERAGE = 0.5;
export const UNDERADOPTED_PEAK_USAGE_CAP = 0.01;

/**
 * Aggregate feature-level signals into a specification-level signal.
 * - Flags early specifications whose mapped features have all reached Baseline,
 *   regardless of Chrome usage coverage.
 * - For usage-based signals, requires at least 50% feature telemetry coverage before making a spec-level
 *   judgment; otherwise returns `partial` (or `unmeasured` when nothing is measured).
 * - For usage-based signals, promotes a spec to `underadopted` or `ahead-of-spec` only when a majority of
 *   ALL mapped features agree (not just measured ones), and never marks a spec
 *   `underadopted` when at least one feature already has mainstream usage (>= 1%).
 * - If measured features lean toward a gap signal but unmeasured features keep
 *   it from a majority of the whole spec, returns `partial` rather than `aligned`.
 * @param {Array<'underadopted' | 'ahead-of-spec' | 'aligned' | 'unmeasured'>} signals
 * @param {{ maxUsageDaily?: number | null, allFeaturesBaseline?: boolean, maturity?: Parameters<typeof classifyFeatureAdoptionGap>[0]["maturity"] }} [options]
 * @returns {'underadopted' | 'ahead-of-spec' | 'aligned' | 'partial' | 'unmeasured'}
 */
export function aggregateAdoptionGap(
  signals,
  { maxUsageDaily = null, allFeaturesBaseline = false, maturity } = {}
) {
  if (!signals.length) return 'unmeasured';
  if (allFeaturesBaseline && isEarlySpec(maturity)) return 'ahead-of-spec';
  const measured = signals.filter((signal) => signal !== 'unmeasured');
  if (measured.length === 0) return 'unmeasured';

  const coverage = measured.length / signals.length;
  if (coverage < MIN_SPEC_TELEMETRY_COVERAGE) return 'partial';

  const underadopted = measured.filter((signal) => signal === 'underadopted').length;
  const aheadOfSpec = measured.filter((signal) => signal === 'ahead-of-spec').length;
  const hasMainstreamFeature =
    typeof maxUsageDaily === 'number' &&
    !Number.isNaN(maxUsageDaily) &&
    maxUsageDaily >= UNDERADOPTED_PEAK_USAGE_CAP;

  if (underadopted / signals.length > 0.5 && !hasMainstreamFeature) {
    return 'underadopted';
  }
  if (aheadOfSpec / signals.length > 0.5) {
    return 'ahead-of-spec';
  }
  if (
    (underadopted / measured.length > 0.5 && !hasMainstreamFeature) ||
    aheadOfSpec / measured.length > 0.5
  ) {
    return 'partial';
  }
  return 'aligned';
}

export const WEB_SPECS_MAPPING_URL =
  'https://raw.githubusercontent.com/web-platform-dx/web-features-mappings/main/mappings/web-specs.json';

/**
 * Join W3C specs and feature data using the WebDX CG mapping.
 * @param {object} input
 * @param {Array<any>} input.allSpecs
 * @param {Array<any>} input.webstatusFeatures
 * @param {Record<string, { shortname: string }[]>} input.webSpecsMapping
 * @param {{ features?: Record<string, any>, groups?: Record<string, any> }} input.webFeaturesMeta
 * @param {string} [input.generatedAt]
 * @param {{ webSpecs: string, webstatusApi: string, webFeatures: string, webSpecsMapping: string }} [input.sources]
 */
export function buildDataset({
  allSpecs,
  webstatusFeatures,
  webSpecsMapping,
  webFeaturesMeta = {},
  generatedAt = new Date().toISOString(),
  sources = {
    webSpecs: 'https://unpkg.com/web-specs@latest/index.json',
    webstatusApi: 'https://api.webstatus.dev/v1/features',
    webFeatures: 'https://unpkg.com/web-features@latest/data.json',
    webSpecsMapping: WEB_SPECS_MAPPING_URL,
  },
}) {
  if (!webSpecsMapping || typeof webSpecsMapping !== 'object' || Array.isArray(webSpecsMapping) ||
      Object.values(webSpecsMapping).some((entries) =>
        !Array.isArray(entries) || entries.some((entry) => typeof entry?.shortname !== 'string')
      )) {
    throw new Error('Invalid WebDX web-specs mapping.');
  }

  const w3cSpecs = allSpecs.filter((spec) => spec.organization === 'W3C');
  const w3cSpecIds = new Set(w3cSpecs.map((spec) => spec.shortname));
  const metaFeatures = webFeaturesMeta.features || {};
  const metaGroups = webFeaturesMeta.groups || {};

  /** @type {Map<string, any[]>} */
  const featuresBySpecId = new Map();
  const mappedFeatures = [];

  for (const wf of webstatusFeatures) {
    const specIds = [...new Set(
      (Object.hasOwn(webSpecsMapping, wf.feature_id) ? webSpecsMapping[wf.feature_id] : [])
        .map(({ shortname }) => shortname)
        .filter((shortname) => w3cSpecIds.has(shortname))
    )];
    if (specIds.length === 0) continue;

    const meta = metaFeatures[wf.feature_id] || {};
    const groupIds = Array.isArray(meta.group)
      ? meta.group
      : meta.group
        ? [meta.group]
        : [];
    const groupNames = groupIds.map((gid) => metaGroups[gid]?.name || gid);

    const browsers = {};
    let browserSupportCount = 0;
    for (const b of CORE_BROWSERS) {
      const impl = wf.browser_implementations?.[b];
      const available = impl?.status === 'available';
      if (available) browserSupportCount += 1;
      browsers[b] = {
        status: available ? 'available' : 'unavailable',
        version: impl?.version || null,
        date: impl?.date || null,
      };
    }

    const wptByBrowser = {};
    const wptScores = [];
    for (const b of CORE_BROWSERS) {
      const score = wf.wpt?.stable?.[b]?.score;
      if (typeof score === 'number') {
        wptByBrowser[b] = roundMetric(score, 4);
        wptScores.push(score);
      }
    }
    const wptScore = wptScores.length
      ? roundMetric(wptScores.reduce((a, b) => a + b, 0) / wptScores.length, 4)
      : null;

    const rawUsage = wf.usage?.chrome?.daily;
    const usageDaily = typeof rawUsage === 'number' && !Number.isNaN(rawUsage)
      ? roundMetric(rawUsage, 7)
      : null;

    const baselineRaw = wf.baseline?.status;
    if (baselineRaw !== 'widely' && baselineRaw !== 'newly' && baselineRaw !== 'limited') {
      throw new Error(
        `Feature ${wf.feature_id || '(unknown)'} has no recognised baseline.status: ${String(
          baselineRaw
        )}. Refusing to invent a Baseline value.`
      );
    }
    const baseline = baselineRaw;

    const featureRecord = {
      id: wf.feature_id,
      name: wf.name || meta.name || wf.feature_id,
      description: meta.description || '',
      groups: groupNames,
      specIds,
      specLinks: (wf.spec?.links || []).map((l) => l.link).filter(Boolean),
      baseline,
      baselineLowDate: wf.baseline?.low_date || null,
      baselineHighDate: wf.baseline?.high_date || null,
      usageDaily,
      adoptionTier: classifyAdoptionTier(usageDaily),
      browsers,
      browserSupportCount,
      wptScore,
      wptByBrowser,
      developerUpvotes: wf.developer_signals?.upvotes ?? null,
      vendorPositions: (wf.vendor_positions || []).map((v) => ({
        vendor: v.vendor,
        position: v.position,
        url: v.url,
      })),
    };

    mappedFeatures.push(featureRecord);
    for (const sid of specIds) {
      if (!featuresBySpecId.has(sid)) featuresBySpecId.set(sid, []);
      featuresBySpecId.get(sid).push(featureRecord);
    }
  }

  const specs = [];
  for (const spec of w3cSpecs) {
    const feats = featuresBySpecId.get(spec.shortname);
    if (!feats || feats.length === 0) continue;

    const rawStatus = spec.release?.status || spec.nightly?.status || "Editor's Draft";
    const maturity = classifyMaturity(rawStatus);

    const measuredFeatures = feats.filter((f) => typeof f.usageDaily === 'number');
    const usageValues = measuredFeatures.map((f) => f.usageDaily);
    const maxUsageDaily = usageValues.length ? roundMetric(Math.max(...usageValues), 7) : null;
    const medianUsageDaily = roundMetric(median(usageValues), 7);
    const featureCoverage = roundMetric(feats.length ? measuredFeatures.length / feats.length : 0, 4) ?? 0;

    const baselineBreakdown = { widely: 0, newly: 0, limited: 0 };
    for (const f of feats) {
      baselineBreakdown[f.baseline] += 1;
    }
    const widelyRatio = roundMetric(baselineBreakdown.widely / feats.length, 4) ?? 0;
    const baselineDominant =
      baselineBreakdown.widely >= baselineBreakdown.newly &&
      baselineBreakdown.widely >= baselineBreakdown.limited
        ? 'widely'
        : baselineBreakdown.newly >= baselineBreakdown.limited
          ? 'newly'
          : 'limited';

    const wptVals = feats.map((f) => f.wptScore).filter((s) => typeof s === 'number');
    const avgWptScore = wptVals.length
      ? roundMetric(wptVals.reduce((a, b) => a + b, 0) / wptVals.length, 4)
      : null;

    const avgBrowserSupport = roundMetric(
      feats.reduce((sum, f) => sum + f.browserSupportCount, 0) / feats.length,
      2
    ) ?? 0;

    // The spec tier is based on the median measured feature, not the single
    // most-used feature. This keeps a broad spec from becoming "ubiquitous"
    // because one of its many features is widely used.
    const adoptionTier = classifyAdoptionTier(medianUsageDaily);
    const featureGapSignals = feats.map((f) =>
      classifyFeatureAdoptionGap({
        baseline: f.baseline,
        usageDaily: f.usageDaily,
        maturity,
      })
    );
    const adoptionGap = aggregateAdoptionGap(featureGapSignals, {
      maxUsageDaily,
      allFeaturesBaseline: baselineBreakdown.limited === 0,
      maturity,
    });
    const underadoptedFeatureCount = featureGapSignals.filter(
      (signal) => signal === 'underadopted'
    ).length;
    const aheadOfSpecFeatureCount = featureGapSignals.filter(
      (signal) => signal === 'ahead-of-spec'
    ).length;

    specs.push({
      id: spec.shortname,
      title: spec.shortTitle || spec.title,
      fullTitle: spec.title,
      seriesId: spec.series?.shortname || spec.shortname,
      seriesTitle: spec.series?.title || spec.title,
      maturity,
      rawStatus,
      groups: (spec.groups || []).map((g) => g.name).filter(Boolean),
      specUrl: spec.release?.url || spec.nightly?.url || spec.url,
      nightlyUrl: spec.nightly?.url || spec.url,
      releaseUrl: spec.release?.url || null,
      featureIds: feats.map((f) => f.id),
      featureCount: feats.length,
      featuresWithTelemetryCount: measuredFeatures.length,
      featureCoverage,
      maxUsageDaily,
      medianUsageDaily,
      adoptionTier,
      baselineBreakdown,
      baselineDominant,
      widelyRatio,
      avgWptScore,
      avgBrowserSupport,
      adoptionGap,
      underadoptedFeatureCount,
      aheadOfSpecFeatureCount,
    });
  }

  // Sort specs by median usage descending, then by feature count descending.
  specs.sort((a, b) => {
    const ua = a.medianUsageDaily ?? -1;
    const ub = b.medianUsageDaily ?? -1;
    if (ub !== ua) return ub - ua;
    return b.featureCount - a.featureCount;
  });

  // Sort features by usage descending
  mappedFeatures.sort((a, b) => (b.usageDaily ?? -1) - (a.usageDaily ?? -1));

  const specsWithTelemetry = specs.filter((s) => s.maxUsageDaily !== null);
  const featuresWithTelemetry = mappedFeatures.filter((f) => f.usageDaily !== null);
  const allGroups = [...new Set(specs.flatMap((s) => s.groups))].sort();

  const summary = {
    totalW3cSpecs: w3cSpecs.length,
    mappedSpecs: specs.length,
    specsWithTelemetry: specsWithTelemetry.length,
    mappedFeatures: mappedFeatures.length,
    featuresWithTelemetry: featuresWithTelemetry.length,
    medianSpecUsage: roundMetric(
      median(specsWithTelemetry.map((s) => s.medianUsageDaily)),
      7
    ),
    measuredFeatureCoverage: specsWithTelemetry.length
      ? roundMetric(
          specsWithTelemetry.reduce((sum, s) => sum + s.featuresWithTelemetryCount, 0) /
            specsWithTelemetry.reduce((sum, s) => sum + s.featureCount, 0),
          4
        )
      : null,
    lowCoverageSpecCount: specsWithTelemetry.filter((s) => s.featureCoverage < 0.5).length,
    widelyBaselineFeaturesPct: mappedFeatures.length
      ? roundMetric(
          mappedFeatures.filter((f) => f.baseline === 'widely').length / mappedFeatures.length,
          4
        )
      : 0,
    underadoptedCount: specs.filter((s) => s.adoptionGap === 'underadopted').length,
    aheadOfSpecCount: specs.filter((s) => s.adoptionGap === 'ahead-of-spec').length,
    tierCounts: {
      ubiquitous: specs.filter((s) => s.adoptionTier === 'ubiquitous').length,
      mainstream: specs.filter((s) => s.adoptionTier === 'mainstream').length,
      growing: specs.filter((s) => s.adoptionTier === 'growing').length,
      niche: specs.filter((s) => s.adoptionTier === 'niche').length,
      'no-telemetry': specs.filter((s) => s.adoptionTier === 'no-telemetry').length,
    },
  };

  return {
    schemaVersion: 1,
    generatedAt,
    sources,
    summary,
    groups: allGroups,
    specs,
    features: mappedFeatures,
  };
}

/**
 * Append or replace today's snapshot in the historical time-series structure.
 * Keeps up to `maxDays` most recent snapshots sorted chronologically.
 * @param {{ snapshots?: Array<any> }} existingHistory
 * @param {ReturnType<typeof buildDataset>} dataset
 * @param {number} [maxDays]
 */
export function updateHistory(existingHistory, dataset, maxDays = 365) {
  const date = dataset.generatedAt.slice(0, 10);
  const specUsage = {};
  for (const s of dataset.specs) {
    if (s.maxUsageDaily !== null) {
      // Kept as peak feature usage for the modal sparkline. The spec adoption
      // tier itself is based on medianUsageDaily.
      specUsage[s.id] = roundMetric(s.maxUsageDaily, 6);
    }
  }

  const nextSnapshot = {
    date,
    generatedAt: dataset.generatedAt,
    summary: {
      mappedSpecs: dataset.summary.mappedSpecs,
      specsWithTelemetry: dataset.summary.specsWithTelemetry,
      mappedFeatures: dataset.summary.mappedFeatures,
      featuresWithTelemetry: dataset.summary.featuresWithTelemetry,
      medianSpecUsage: dataset.summary.medianSpecUsage,
      measuredFeatureCoverage: dataset.summary.measuredFeatureCoverage,
      lowCoverageSpecCount: dataset.summary.lowCoverageSpecCount,
      widelyBaselineFeaturesPct: dataset.summary.widelyBaselineFeaturesPct,
      underadoptedCount: dataset.summary.underadoptedCount,
      aheadOfSpecCount: dataset.summary.aheadOfSpecCount,
    },
    specUsage,
  };

  const prev = Array.isArray(existingHistory?.snapshots) ? existingHistory.snapshots : [];
  const filtered = prev.filter((s) => s.date !== date);
  filtered.push(nextSnapshot);
  filtered.sort((a, b) => a.date.localeCompare(b.date));

  return {
    schemaVersion: 1,
    snapshots: filtered.slice(-maxDays),
  };
}

/**
 * Structural and sanity validation for a generated dataset. This runs before
 * writing, so a partial or empty upstream response cannot replace good data.
 * @param {ReturnType<typeof buildDataset>} dataset
 * @param {object} [options]
 * @param {ReturnType<typeof buildDataset> | null} [options.previous]
 * @param {number} [options.minRawSpecs]
 * @param {number} [options.minMappedSpecs]
 * @param {number} [options.minMappedFeatures]
 */
export function validateDataset(
  dataset,
  {
    previous = null,
    minRawSpecs = 0,
    minMappedSpecs = 0,
    minMappedFeatures = 0,
  } = {}
) {
  if (!dataset || typeof dataset !== 'object') {
    throw new Error('Dataset is missing or is not an object.');
  }
  if (dataset.schemaVersion !== 1) {
    throw new Error(`Unexpected dataset schemaVersion: ${String(dataset.schemaVersion)}`);
  }
  if (!dataset.generatedAt || Number.isNaN(Date.parse(dataset.generatedAt))) {
    throw new Error(`Invalid generatedAt: ${String(dataset.generatedAt)}`);
  }
  if (!Array.isArray(dataset.specs) || !Array.isArray(dataset.features)) {
    throw new Error('Dataset specs/features must be arrays.');
  }
  if (!dataset.summary || typeof dataset.summary !== 'object') {
    throw new Error('Dataset summary is missing.');
  }
  if (dataset.summary.totalW3cSpecs < minRawSpecs) {
    throw new Error(
      `Only ${dataset.summary.totalW3cSpecs} W3C specs were loaded; expected at least ${minRawSpecs}.`
    );
  }
  if (dataset.features.length < minMappedFeatures) {
    throw new Error(
      `Only ${dataset.features.length} features mapped; expected at least ${minMappedFeatures}.`
    );
  }
  if (dataset.specs.length < minMappedSpecs) {
    throw new Error(
      `Only ${dataset.specs.length} specs mapped; expected at least ${minMappedSpecs}.`
    );
  }
  if (dataset.summary.mappedSpecs !== dataset.specs.length) {
    throw new Error('Summary mappedSpecs does not match specs.length.');
  }
  if (dataset.summary.mappedFeatures !== dataset.features.length) {
    throw new Error('Summary mappedFeatures does not match features.length.');
  }
  if (
    dataset.summary.measuredFeatureCoverage !== null &&
    (typeof dataset.summary.measuredFeatureCoverage !== 'number' ||
      !Number.isFinite(dataset.summary.measuredFeatureCoverage) ||
      dataset.summary.measuredFeatureCoverage < 0 ||
      dataset.summary.measuredFeatureCoverage > 1)
  ) {
    throw new Error('Invalid summary.measuredFeatureCoverage.');
  }

  const featureIds = new Set();
  for (const feature of dataset.features) {
    if (!feature?.id || typeof feature.id !== 'string') {
      throw new Error('A feature is missing its id.');
    }
    if (featureIds.has(feature.id)) {
      throw new Error(`Duplicate feature id: ${feature.id}`);
    }
    featureIds.add(feature.id);
    if (feature.usageDaily !== null && (typeof feature.usageDaily !== 'number' || !Number.isFinite(feature.usageDaily))) {
      throw new Error(`Invalid usageDaily for feature ${feature.id}`);
    }
    if (!['widely', 'newly', 'limited'].includes(feature.baseline)) {
      throw new Error(`Invalid baseline for feature ${feature.id}`);
    }
  }

  const specIds = new Set();
  for (const spec of dataset.specs) {
    if (!spec?.id || specIds.has(spec.id)) {
      throw new Error(`Missing or duplicate spec id: ${String(spec?.id)}`);
    }
    specIds.add(spec.id);
    if (
      typeof spec.featureCoverage !== 'number' ||
      !Number.isFinite(spec.featureCoverage) ||
      spec.featureCoverage < 0 ||
      spec.featureCoverage > 1
    ) {
      throw new Error(`Invalid featureCoverage for spec ${spec.id}`);
    }
    if (
      spec.medianUsageDaily !== null &&
      (typeof spec.medianUsageDaily !== 'number' || !Number.isFinite(spec.medianUsageDaily))
    ) {
      throw new Error(`Invalid medianUsageDaily for spec ${spec.id}`);
    }
    if (
      spec.maxUsageDaily !== null &&
      (typeof spec.maxUsageDaily !== 'number' || !Number.isFinite(spec.maxUsageDaily))
    ) {
      throw new Error(`Invalid maxUsageDaily for spec ${spec.id}`);
    }
    if (!['ubiquitous', 'mainstream', 'growing', 'niche', 'no-telemetry'].includes(spec.adoptionTier)) {
      throw new Error(`Invalid adoptionTier for spec ${spec.id}`);
    }
    if (!['underadopted', 'ahead-of-spec', 'aligned', 'partial', 'unmeasured'].includes(spec.adoptionGap)) {
      throw new Error(`Invalid adoptionGap for spec ${spec.id}`);
    }
    if (!Array.isArray(spec.featureIds) || spec.featureIds.length === 0) {
      throw new Error(`Spec ${spec.id} has no featureIds`);
    }
    for (const featureId of spec.featureIds) {
      if (!featureIds.has(featureId)) {
        throw new Error(`Spec ${spec.id} references unknown feature ${featureId}`);
      }
    }
  }

  if (previous?.summary && previous.summary.mappedSpecs > 0) {
    const previousFeatures = previous.summary.mappedFeatures || 0;
    const previousSpecs = previous.summary.mappedSpecs;
    if (dataset.summary.mappedSpecs < previousSpecs * 0.8) {
      throw new Error(
        `Mapped specs dropped from ${previousSpecs} to ${dataset.summary.mappedSpecs} (>20% drop).`
      );
    }
    if (
      previousFeatures > 0 &&
      dataset.summary.mappedFeatures < previousFeatures * 0.8
    ) {
      throw new Error(
        `Mapped features dropped from ${previousFeatures} to ${dataset.summary.mappedFeatures} (>20% drop).`
      );
    }
  }

  return dataset;
}
