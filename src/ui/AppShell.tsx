import { Outlet, NavLink, Link, useLocation } from 'react-router-dom';
import { useChainId } from 'wagmi';
import { hederaTestnet } from 'wagmi/chains';
import { WalletBar } from './WalletBar';
import { NetworkBanner } from './NetworkBanner';

function LinkTab({ to, label, end = true }: { to: string; label: string; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        [
          'px-3 py-2 rounded-lg text-sm transition',
          isActive ? 'bg-white/10' : 'hover:bg-white/5 text-white/80',
        ].join(' ')
      }
    >
      {label}
    </NavLink>
  );
}

export function AppShell() {
  const loc = useLocation();
  const chainId = useChainId();
  const showScheduler = chainId === hederaTestnet.id;
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-white/10 bg-black/20 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-xl bg-white/10 grid place-items-center font-bold">
              D
            </div>
            <div className="font-semibold tracking-tight">DorkFi</div>
            <nav className="ml-4 hidden sm:flex items-center gap-2">
              <LinkTab to="/markets" label="Markets" />
              <LinkTab to="/portfolio" label="Portfolio" end={false} />
              <LinkTab to="/oracle" label="Oracle" />
              <LinkTab to="/gas" label="Gas Station" />
              {showScheduler && <LinkTab to="/scheduler" label="Scheduler" />}
              <LinkTab to="/debug" label="Debug" />
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <WalletBar />
          </div>
        </div>

        <NetworkBanner />
      </header>

      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 py-6">
          {/* Simple mobile nav */}
          <div className="sm:hidden mb-4 flex gap-2">
            <LinkTab to="/markets" label="Markets" />
            <LinkTab to="/portfolio" label="Portfolio" end={false} />
            <LinkTab to="/oracle" label="Oracle" />
            <LinkTab to="/gas" label="Gas Station" />
            {showScheduler && <LinkTab to="/scheduler" label="Scheduler" />}
            <LinkTab to="/debug" label="Debug" />
          </div>
          <Outlet key={loc.pathname} />
        </div>
      </main>

      <footer className="border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-6 text-sm text-white/60 flex flex-wrap gap-4 justify-between">
          <div>© {new Date().getFullYear()} DorkFi</div>
          <div className="flex gap-4">
            <Link to="/docs" className="hover:text-white">
              Docs
            </Link>
            <Link to="/storybook" className="hover:text-white">
              Storybook
            </Link>
            <a href="#" className="hover:text-white">
              Terms
            </a>
            <a href="#" className="hover:text-white">
              Governance (future)
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
