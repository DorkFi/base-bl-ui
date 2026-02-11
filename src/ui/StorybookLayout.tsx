import { Outlet, Link } from 'react-router-dom';

export function StorybookLayout() {
  return (
    <div className="min-h-screen flex flex-col bg-[#070b14] text-[#e6edf3]">
      <header className="border-b border-white/10 bg-black/20 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/markets" className="flex items-center gap-3 hover:opacity-90">
              <div className="h-8 w-8 rounded-xl bg-white/10 grid place-items-center font-bold">
                D
              </div>
              <div className="font-semibold tracking-tight">DorkFi</div>
            </Link>
            <span className="text-white/40">·</span>
            <span className="text-white/70 text-sm">Storybook</span>
          </div>
          <Link
            to="/markets"
            className="text-sm text-white/70 hover:text-white transition"
          >
            ← Back to app
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <Outlet />
        </div>
      </main>

      <footer className="border-t border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-4 text-sm text-white/60">
          © {new Date().getFullYear()} DorkFi
        </div>
      </footer>
    </div>
  );
}
