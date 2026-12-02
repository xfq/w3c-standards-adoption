import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateAdoptionGap,
  buildDataset,
  buildW3cSpecIndex,
  classifyAdoptionTier,
  classifyFeatureAdoptionGap,
  classifyMaturity,
  normalizeSpecUrl,
  updateHistory,
  validateDataset,
} from './lib/pipeline.mjs';

test('normalizeSpecUrl strips fragments, query params, index/Overview filenames, and trailing slashes', () => {
  assert.equal(
    normalizeSpecUrl('https://drafts.csswg.org/scroll-animations-1/#view-timelines'),
    'https://drafts.csswg.org/scroll-animations-1'
  );
  assert.equal(
    normalizeSpecUrl('http://W3C.github.io/csswg-drafts/css-grid-2/Overview.html?foo=1'),
    'https://w3c.github.io/csswg-drafts/css-grid-2'
  );
  assert.equal(
    normalizeSpecUrl('https://www.w3.org/TR/webauthn-2/index.html'),
    'https://www.w3.org/TR/webauthn-2'
  );
  assert.equal(normalizeSpecUrl('not-a-url'), null);
});

test('classifyMaturity maps W3C status labels accurately', () => {
  assert.equal(classifyMaturity('Recommendation'), 'REC');
  assert.equal(classifyMaturity('Candidate Recommendation Snapshot'), 'CR');
  assert.equal(classifyMaturity('Candidate Recommendation Draft'), 'CR');
  assert.equal(classifyMaturity('Working Draft'), 'WD');
  assert.equal(classifyMaturity('First Public Working Draft'), 'WD');
  assert.equal(classifyMaturity('Draft Community Group Report'), 'CG');
  assert.equal(classifyMaturity('Note'), 'NOTE');
  assert.equal(classifyMaturity('Discontinued Draft'), 'DISCONTINUED');
  assert.equal(classifyMaturity("Editor's Draft"), 'ED');
});

test('classifyAdoptionTier buckets usage cleanly and preserves missing telemetry', () => {
  assert.equal(classifyAdoptionTier(null), 'no-telemetry');
  assert.equal(classifyAdoptionTier(undefined), 'no-telemetry');
  assert.equal(classifyAdoptionTier(0.25), 'ubiquitous');
  assert.equal(classifyAdoptionTier(0.03), 'mainstream');
  assert.equal(classifyAdoptionTier(0.004), 'growing');
  assert.equal(classifyAdoptionTier(0.0002), 'niche');
});

test('feature-level gap signals require their own Baseline and maturity evidence', () => {
  assert.equal(
    classifyFeatureAdoptionGap({ maturity: 'REC', baseline: 'widely', usageDaily: 0.001 }),
    'underadopted'
  );
  assert.equal(
    classifyFeatureAdoptionGap({ maturity: 'WD', baseline: 'limited', usageDaily: 0.08 }),
    'ahead-of-spec'
  );
  // A mature feature in an early draft is not "ahead of spec" by itself.
  assert.equal(
    classifyFeatureAdoptionGap({ maturity: 'WD', baseline: 'newly', usageDaily: 0.08 }),
    'aligned'
  );
  assert.equal(
    classifyFeatureAdoptionGap({ maturity: 'REC', baseline: 'widely', usageDaily: null }),
    'unmeasured'
  );
});

test('aggregateAdoptionGap requires coverage, a majority of all features, and respects peak usage', () => {
  assert.equal(
    aggregateAdoptionGap(['underadopted', 'underadopted', 'aligned'], { maxUsageDaily: 0.008 }),
    'underadopted'
  );
  // A mainstream/ubiquitous feature vetoes a spec-wide under-adopted label.
  assert.equal(
    aggregateAdoptionGap(['underadopted', 'underadopted', 'aligned'], { maxUsageDaily: 0.25 }),
    'aligned'
  );
  assert.equal(
    aggregateAdoptionGap(['ahead-of-spec', 'aligned', 'aligned']),
    'aligned'
  );
  assert.equal(aggregateAdoptionGap(['underadopted', 'aligned']), 'aligned');
  // Sparse telemetry (< 50% coverage) yields partial instead of a spec-wide gap signal.
  assert.equal(
    aggregateAdoptionGap(['underadopted', 'unmeasured', 'unmeasured'], { maxUsageDaily: 0.003 }),
    'partial'
  );
  // At 50% coverage, 1 of 2 is not a strict majority of all features in the spec.
  assert.equal(
    aggregateAdoptionGap(['ahead-of-spec', 'unmeasured']),
    'partial'
  );
  assert.equal(
    aggregateAdoptionGap(['underadopted', 'unmeasured'], { maxUsageDaily: 0.004 }),
    'partial'
  );
  assert.equal(
    aggregateAdoptionGap(['ahead-of-spec', 'ahead-of-spec', 'unmeasured']),
    'ahead-of-spec'
  );
  assert.equal(aggregateAdoptionGap(['unmeasured', 'unmeasured']), 'unmeasured');
});

test('buildW3cSpecIndex resolves shared nightly URLs to the current spec and handles aliases', () => {
  const pointerEvents3 = {
    shortname: 'pointerevents3',
    organization: 'W3C',
    title: 'Pointer Events Level 3',
    url: 'https://www.w3.org/TR/pointerevents3/',
    nightly: { url: 'https://w3c.github.io/pointerevents/', status: "Editor's Draft" },
    release: { url: 'https://www.w3.org/TR/pointerevents3/', status: 'Recommendation' },
    series: {
      shortname: 'pointerevents',
      currentSpecification: 'pointerevents4',
      nightlyUrl: 'https://w3c.github.io/pointerevents/',
    },
  };
  const pointerEvents4 = {
    ...pointerEvents3,
    shortname: 'pointerevents4',
    title: 'Pointer Events Level 4',
    url: 'https://www.w3.org/TR/pointerevents4/',
    release: { url: 'https://www.w3.org/TR/pointerevents4/', status: 'Working Draft' },
  };
  const longtasks = {
    shortname: 'longtasks',
    organization: 'W3C',
    title: 'Long Tasks',
    url: 'https://wicg.github.io/longtasks/',
    nightly: { url: 'https://wicg.github.io/longtasks/', status: "Editor's Draft" },
    series: { shortname: 'longtasks', currentSpecification: 'longtasks' },
  };
  const selectors4 = {
    shortname: 'selectors-4',
    organization: 'W3C',
    title: 'Selectors Level 4',
    url: 'https://www.w3.org/TR/selectors-4/',
    nightly: { url: 'https://drafts.csswg.org/selectors-4/', status: 'Working Draft' },
    series: { shortname: 'selectors', currentSpecification: 'selectors-4' },
  };
  const gamepad = {
    shortname: 'gamepad',
    organization: 'W3C',
    title: 'Gamepad',
    url: 'https://w3c.github.io/gamepad/',
    nightly: { url: 'https://w3c.github.io/gamepad/', status: "Editor's Draft" },
    series: { shortname: 'gamepad', currentSpecification: 'gamepad' },
  };

  const { matchUrl } = buildW3cSpecIndex([
    pointerEvents3,
    pointerEvents4,
    longtasks,
    selectors4,
    gamepad,
  ]);

  assert.equal(
    matchUrl('https://w3c.github.io/pointerevents/#the-click-event')?.shortname,
    'pointerevents4'
  );
  assert.equal(matchUrl('https://w3c.github.io/longtasks/#task')?.shortname, 'longtasks');
  assert.equal(
    matchUrl('https://www.w3.org/TR/2022/WD-selectors-4-20220507/#the-target-within-pseudo')
      ?.shortname,
    'selectors-4'
  );
  // A GitHub commit URL must never be treated as a spec shortname.
  assert.equal(
    matchUrl('https://github.com/w3c/gamepad/commit/789fd6beccaf6b42a1735bf6e8ba21d65e2d9632'),
    null
  );
});

function buildFixture({ includeBaseline = true } = {}) {
  const allSpecs = [
    {
      shortname: 'scroll-animations-1',
      title: 'Scroll-driven Animations',
      shortTitle: 'Scroll Animations 1',
      organization: 'W3C',
      url: 'https://drafts.csswg.org/scroll-animations-1/',
      nightly: {
        url: 'https://drafts.csswg.org/scroll-animations-1/',
        status: "Editor's Draft",
      },
      release: {
        url: 'https://www.w3.org/TR/scroll-animations-1/',
        status: 'Working Draft',
      },
      series: {
        shortname: 'scroll-animations',
        title: 'Scroll Animations',
        currentSpecification: 'scroll-animations-1',
      },
      groups: [{ name: 'Cascading Style Sheets (CSS) Working Group' }],
    },
    {
      shortname: 'early-spec',
      title: 'Early Spec',
      shortTitle: 'Early Spec',
      organization: 'W3C',
      url: 'https://www.w3.org/TR/early-spec/',
      nightly: { url: 'https://www.w3.org/TR/early-spec/', status: 'Working Draft' },
      series: { shortname: 'early-spec', currentSpecification: 'early-spec' },
      groups: [{ name: 'Test Working Group' }],
    },
    {
      shortname: 'html',
      title: 'HTML Standard',
      organization: 'WHATWG',
      url: 'https://html.spec.whatwg.org/multipage/',
      nightly: { url: 'https://html.spec.whatwg.org/multipage/', status: 'Living Standard' },
      groups: [{ name: 'WHATWG' }],
    },
  ];

  const webstatusFeatures = [
    {
      feature_id: 'scroll-driven-animations',
      name: 'Scroll-driven animations',
      spec: { links: [{ link: 'https://drafts.csswg.org/scroll-animations-1/#view-timelines' }] },
      baseline: includeBaseline ? { status: 'newly', low_date: '2026-10-27' } : undefined,
      usage: { chrome: { daily: 0.0878793 } },
      browser_implementations: {
        chrome: { status: 'available', version: '115' },
        edge: { status: 'available', version: '115' },
        firefox: { status: 'available', version: '159' },
        safari: { status: 'available', version: '26' },
      },
      wpt: {
        stable: {
          chrome: { score: 0.9 },
          edge: { score: 0.9 },
          firefox: { score: 0.8 },
          safari: { score: 0.8 },
        },
      },
    },
    {
      feature_id: 'early-feature',
      name: 'Early feature',
      baseline: { status: 'limited' },
      usage: { chrome: { daily: 0.06 } },
      browser_implementations: {
        chrome: { status: 'available', version: '120' },
      },
    },
    {
      feature_id: 'a',
      name: '<a>',
      spec: {
        links: [
          {
            link: 'https://html.spec.whatwg.org/multipage/text-level-semantics.html#the-a-element',
          },
        ],
      },
      baseline: { status: 'widely' },
      usage: { chrome: { daily: 0.99 } },
    },
  ];

  return {
    allSpecs,
    webstatusFeatures,
    webSpecsMapping: {
      'scroll-driven-animations': [{ shortname: 'scroll-animations-1' }, { shortname: 'scroll-animations-1' }],
      'early-feature': [{ shortname: 'early-spec' }, { shortname: 'missing-spec' }],
      a: [{ shortname: 'html' }],
    },
    webFeaturesMeta: {
      features: {
        'scroll-driven-animations': {
          description: 'Animate elements based on scroll progress.',
          group: ['css'],
        },
        'early-feature': { description: 'An early feature.' },
      },
      groups: { css: { name: 'CSS' } },
    },
  };
}

test('all mapped features reaching Baseline flags early specs independently of telemetry', () => {
  for (const maturity of ['ED', 'WD', 'CG']) {
    assert.equal(
      aggregateAdoptionGap(['unmeasured', 'underadopted'], { allFeaturesBaseline: true, maturity }),
      'ahead-of-spec'
    );
  }
  for (const maturity of ['CR', 'REC']) {
    assert.equal(
      aggregateAdoptionGap(['aligned'], { allFeaturesBaseline: true, maturity }),
      'aligned'
    );
  }
  assert.equal(aggregateAdoptionGap(['aligned'], { maturity: 'WD' }), 'aligned');
  assert.equal(
    aggregateAdoptionGap([], { allFeaturesBaseline: true, maturity: 'WD' }),
    'unmeasured'
  );
});

test('buildDataset uses median feature usage for tiers and aggregates feature-level gaps', () => {
  const fixture = buildFixture();
  const dataset = buildDataset({
    ...fixture,
    generatedAt: '2026-11-29T12:00:00.000Z',
  });

  assert.equal(dataset.schemaVersion, 1);
  assert.equal(dataset.summary.totalW3cSpecs, 2);
  assert.equal(dataset.summary.mappedSpecs, 2);
  assert.equal(dataset.summary.mappedFeatures, 2);
  assert.equal(dataset.summary.measuredFeatureCoverage, 1);
  assert.equal(dataset.summary.lowCoverageSpecCount, 0);

  const scroll = dataset.specs.find((spec) => spec.id === 'scroll-animations-1');
  assert.ok(scroll);
  assert.equal(scroll.maxUsageDaily, 0.0878793);
  assert.equal(scroll.medianUsageDaily, 0.0878793);
  assert.equal(scroll.featureCoverage, 1);
  assert.equal(scroll.adoptionTier, 'mainstream');
  assert.equal(scroll.adoptionGap, 'ahead-of-spec');
  assert.equal(scroll.aheadOfSpecFeatureCount, 0);

  const early = dataset.specs.find((spec) => spec.id === 'early-spec');
  assert.ok(early);
  assert.equal(early.adoptionGap, 'ahead-of-spec');
  assert.equal(early.aheadOfSpecFeatureCount, 1);

  assert.equal(dataset.summary.aheadOfSpecCount, 2);
  assert.equal(dataset.summary.underadoptedCount, 0);
  assert.equal(dataset.summary.tierCounts.mainstream, 2);
  validateDataset(dataset);

  assert.throws(
    () =>
      validateDataset(dataset, {
        previous: { summary: { mappedSpecs: 10, mappedFeatures: 10 } },
      }),
    /dropped/
  );
  assert.throws(
    () => validateDataset(dataset, { minMappedSpecs: 10 }),
    /expected at least/
  );
});

test('buildDataset groups a feature under every W3C shortname in the WebDX mapping', () => {
  const fixture = buildFixture();
  fixture.webSpecsMapping['early-feature'].push({ shortname: 'scroll-animations-1' });
  delete fixture.webSpecsMapping['scroll-driven-animations'];

  const dataset = buildDataset(fixture);

  assert.deepEqual(dataset.features.map((feature) => feature.id), ['early-feature']);
  assert.deepEqual(dataset.features[0].specIds, ['early-spec', 'scroll-animations-1']);
  assert.deepEqual(dataset.specs.map((spec) => spec.featureIds), [
    ['early-feature'],
    ['early-feature'],
  ]);
});

test('buildDataset refuses to invent a Baseline status', () => {
  const fixture = buildFixture({ includeBaseline: false });
  assert.throws(
    () => buildDataset({ ...fixture, generatedAt: '2026-11-29T12:00:00.000Z' }),
    /baseline\.status|Baseline/
  );
});

test('updateHistory versions snapshots, replaces the same day, and preserves peak usage', () => {
  const dataset = buildDataset({
    ...buildFixture(),
    generatedAt: '2026-11-29T12:00:00.000Z',
  });
  const hist1 = updateHistory({ snapshots: [] }, dataset);
  assert.equal(hist1.schemaVersion, 1);
  assert.equal(hist1.snapshots.length, 1);
  assert.equal(hist1.snapshots[0].date, '2026-11-29');
  assert.equal(hist1.snapshots[0].summary.measuredFeatureCoverage, 1);
  assert.equal(hist1.snapshots[0].specUsage['scroll-animations-1'], 0.087879);

  const hist2 = updateHistory(hist1, dataset);
  assert.equal(hist2.snapshots.length, 1);
});
