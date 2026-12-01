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
          The <strong>Under-adopted</strong> signal flags specifications where most measured features are Baseline Widely but used on less than 0.5% of Chrome page loads. <strong>Ahead of spec</strong> flags early drafts where most measured features are Baseline Limited yet used on at least 5% of page loads. Tiers use the median measured feature usage, while peak usage is shown separately in the explorer. A spec with no UseCounter data is never counted as zero usage.
        </p>
        <p>
          Usage is measured from Chrome page loads only. Features without a published UseCounter are reported as <strong>No telemetry</strong> with their feature-level coverage shown alongside the spec.
        </p>
      </div>
    </section>
  );
}
