const SOURCES = [
  {
    index: '01',
    kicker: 'Specifications',
    title: 'W3C specifications',
    body: 'Every W3C Web Platform specification, its Working Group or Community Group, and its maturity.',
    href: 'https://github.com/w3c/browser-specs',
    linkLabel: 'w3c/browser-specs on GitHub',
  },
  {
    index: '02',
    kicker: 'Supply',
    title: 'Baseline, implementations and WPT',
    body: 'The Web Platform Dashboard records Baseline availability, browser implementation versions for Chrome, Edge, Firefox and Safari, and interoperability scores from Web Platform Tests.',
    href: 'https://webstatus.dev/',
    linkLabel: 'webstatus.dev',
  },
  {
    index: '03',
    kicker: 'Demand',
    title: 'Chrome UseCounter telemetry',
    body: 'Daily page-load percentages from Chrome UseCounters show how much of the real web actually exercises each feature. Feature names, descriptions and groups come from web-features. Specifications without telemetry are labelled “No telemetry”, never 0%.',
    href: 'https://github.com/web-platform-dx/web-features',
    linkLabel: 'web-features metadata',
  },
];

export function Methodology() {
  return (
    <section
      className="component methodology"
      id="methodology"
      aria-labelledby="methodology-heading"
    >
      <header className="section-header">
        <p className="section-eyebrow">Methodology</p>
        <h2 id="methodology-heading">How the observatory is put together</h2>
        {/* <p className="section-intro">
        </p> */}
      </header>

      <div className="method-grid">
        {SOURCES.map((source) => (
          <article className="method-card" key={source.index}>
            <p className="method-card__index">
              {source.index} · {source.kicker}
            </p>
            <h3>{source.title}</h3>
            <p>{source.body}</p>
            <a href={source.href}>{source.linkLabel}</a>
          </article>
        ))}
      </div>

      <div className="l-box note note--info method-note">
        <h3 className="h5">Supply is not the same as demand</h3>
        <p>
          A specification can be widely implemented and rarely used, or used at scale while still being an early draft. <strong>Supply</strong> is browser support, Baseline status and WPT interop; <strong>demand</strong> is the share of Chrome page loads that exercise a feature.
        </p>
        <p>
          Usage-based gap signals are evaluated per feature first and then rolled up. A specification is flagged <strong>Under-adopted</strong> only when at least 50% of its mapped features have telemetry, a majority of all mapped features are Baseline Widely below 0.5% usage, and no feature in the specification reaches 1% of Chrome page loads. <strong>Ahead of spec</strong> flags early-stage specifications when all mapped features are Baseline Newly or Widely Available, regardless of telemetry coverage. It also flags early-stage specifications with at least 50% telemetry coverage where a majority of mapped features are Baseline Limited and used on at least 5% of Chrome page loads. When sparse telemetry prevents a usage-based classification, the dashboard shows <strong>Partial telemetry</strong> if some usage is measured, or <strong>Unmeasured</strong> if none is measured. Individual feature signals remain visible in the explorer and detail view. Tiers use the median measured feature usage, while peak usage is shown separately in the explorer. A spec with no UseCounter data is never counted as zero usage.
        </p>
        <p>
          Usage is measured from Chrome page loads only. Features without a published UseCounter are reported as <strong>No telemetry</strong> with their feature-level coverage shown alongside the spec.
        </p>
      </div>
    </section>
  );
}
