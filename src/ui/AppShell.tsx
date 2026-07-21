import { useState } from 'react';
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom';
import { WalletBar } from './WalletBar';
import { NetworkBanner } from './NetworkBanner';
import { NetworkSelector } from './NetworkSelector';

function LinkTab({ to, label, end = true }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        [
          'px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200',
          isActive
            ? 'bg-ocean-teal text-white shadow-lg shadow-black/30 -translate-y-0.5 ring-1 ring-ocean-teal/60'
            : 'text-white/70 hover:text-white hover:bg-white/10',
        ].join(' ')
      }
    >
      {label}
    </NavLink>
  );
}

export function AppShell() {
  const loc = useLocation();
  const [logoError, setLogoError] = useState(false);
  return (
    <div className="min-h-screen flex flex-col font-poppins relative dorkfi-dark-bg-with-overlay">
      <header className="header-nav-bg border-b border-ocean-teal/10 relative z-50">
        <div className="max-w-[1200px] mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex items-center hover:opacity-90 transition-opacity"
              aria-label="DorkFi home"
            >
              {logoError ? (
                <div className="h-8 w-8 rounded-xl bg-ocean-teal/30 grid place-items-center font-bold text-ocean-teal ring-1 ring-ocean-teal/50 text-sm">
                  D
                </div>
              ) : (
                <img
                  src="/dorkfi-logo.png"
                  alt="DorkFi"
                  className="h-8 sm:h-9 w-auto object-contain flex-shrink-0"
                  fetchPriority="high"
                  onError={() => setLogoError(true)}
                />
              )}
            </Link>
            <nav className="ml-4 hidden sm:flex items-center rounded-xl bg-white/5 p-1 border border-white/10 shadow-inner">
              <LinkTab to="/markets" label="Markets" />
              <LinkTab to="/portfolio" label="Portfolio" end={false} />
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <WalletBar />
          </div>
        </div>

        <NetworkBanner />
      </header>

      {/* Mobile: network selector below header */}
      <div className="sm:hidden border-b border-white/10 bg-header-navy/60 px-4 py-2 relative z-10">
        <div className="max-w-[1200px] mx-auto">
          <NetworkSelector className="sm:hidden" />
        </div>
      </div>

      <main className="flex-1 relative z-10">
        <div className="max-w-[1200px] mx-auto px-4 py-6 animate-fade-in">
          {/* Simple mobile nav */}
          <div className="sm:hidden mb-4 flex flex-wrap rounded-xl bg-white/5 p-1 border border-white/10">
            <LinkTab to="/markets" label="Markets" />
            <LinkTab to="/portfolio" label="Portfolio" end={false} />
          </div>
          <Outlet key={loc.pathname} />
        </div>
      </main>

      <footer className="border-t border-ocean-teal/10 bg-header-navy/50 relative z-10 backdrop-blur-sm">
        <div className="max-w-[1200px] mx-auto px-4 py-6 text-sm text-muted-foreground flex flex-wrap gap-4 justify-between items-center">
          <div>© {new Date().getFullYear()} DorkFi</div>
          <div className="flex items-center gap-4 md:gap-6">
            <a
              href="https://docs.dork.fi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-ocean-teal hover:text-ocean-teal/80 transition-colors font-medium"
            >
              Documentation
              <span aria-hidden className="text-[10px]">↗</span>
            </a>
            <a
              href="https://discord.gg/6KSrmWJK3E"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-ocean-teal transition-colors"
              aria-label="Join Discord"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419-.0002 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1568 2.4189Z" />
              </svg>
            </a>
            <a
              href="https://x.com/dork_fi"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-ocean-teal transition-colors"
              aria-label="Follow on X"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
