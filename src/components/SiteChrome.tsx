export function SiteHeader() {
  return (
    <header className="global-header" id="top">
      <div className="banner">
        <div className="banner__inner l-center">
          <p>
            <span className="banner__label">Independent project</span>
            A daily view of W3C standard adoption, joining the W3C specification
            registry with Chrome usage telemetry.{' '}
            <a href="#methodology">About the data</a>
          </p>
        </div>
      </div>

      <nav className="site-nav" aria-label="Main">
        <div className="site-nav__inner l-center">
          <a className="site-brand" href="#top">
            <span className="site-brand__text">
              <span className="site-brand__name">Web Standards Adoption Observatory</span>
            </span>
          </a>

          <ul className="site-nav__list clean-list">
            <li>
              <a href="#overview">Overview</a>
            </li>
            <li>
              <a href="#adoption">Adoption</a>
            </li>
            <li>
              <a href="#explorer">Explorer</a>
            </li>
            <li>
              <a href="#methodology">Methodology</a>
            </li>
          </ul>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="global-footer">
      <div className="l-center">
        {/* <div className="global-footer__links">
          <div className="l-cluster">
            <ul className="clean-list">
            </ul>
          </div>

          <ul className="clean-list footer-resources">
            <li>
              <a href="https://github.com/w3c/browser-specs">browser-specs</a>
            </li>
            <li>
              <a href="https://webstatus.dev/">webstatus.dev</a>
            </li>
            <li>
              <a href="https://github.com/web-platform-dx/web-features">
                web-features
              </a>
            </li>
          </ul>
        </div> */}

        <p className="copyright">
          An independent observatory. Not an official publication of the World
          Wide Web Consortium. W3C<sup>®</sup> is a registered trademark of the{' '}
          <a href="https://www.w3.org/">World Wide Web Consortium</a>.
        </p>
      </div>
    </footer>
  );
}
