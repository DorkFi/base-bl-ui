import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';

/** Pages not linked in the main header or footer nav. */
const EXTRAS = [
  {
    path: '/docs',
    title: 'Documentation',
    description: 'Docs and guides.',
  },
  {
    path: '/storybook',
    title: 'Storybook',
    description: 'Component stories and UI catalog.',
  },
  {
    path: '/markets',
    title: 'Market detail',
    description: 'Open any market from the Markets list to view its detail page.',
  },
  {
    path: '/portfolio',
    title: 'Portfolio by address',
    description: 'View portfolio for a specific address; use /portfolio/0x… or navigate from Portfolio.',
  },
  {
    path: '/oracle',
    title: 'Oracle',
    description: 'Oracle and price feed configuration.',
  },
  {
    path: '/gas',
    title: 'Gas Station',
    description: 'Gas and fee utilities.',
  },
  {
    path: '/debug',
    title: 'Debug',
    description: 'Debug and development tools.',
  },
  {
    path: '/scheduler',
    title: 'Scheduler',
    description: 'Keeper and scheduling utilities (e.g. Hedera Testnet).',
  },
] as const;

function matchesQuery(
  query: string,
  item: { path: string; title: string; description: string }
): boolean {
  if (!query.trim()) return true;
  const q = query.toLowerCase().trim();
  return (
    item.title.toLowerCase().includes(q) ||
    item.description.toLowerCase().includes(q) ||
    item.path.toLowerCase().includes(q)
  );
}

export function ExtrasPage() {
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () => EXTRAS.filter((item) => matchesQuery(query, item)),
    [query]
  );

  return (
    <div className="animate-fade-in">
      <h1 className="dorkfi-h1 mb-2">Extras</h1>
      <p className="dorkfi-body mb-6 text-muted-foreground">
        Index of pages that are not linked in the main header or footer navigation.
      </p>
      <div className="mb-6">
        <label htmlFor="extras-search" className="sr-only">
          Search extras
        </label>
        <input
          id="extras-search"
          type="search"
          placeholder="Search by title, description, or path…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full max-w-md rounded-lg border border-border bg-card/80 px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:border-ocean-teal focus:outline-none focus:ring-2 focus:ring-ocean-teal/40"
          autoComplete="off"
        />
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {filtered.length === 0 ? (
          <li className="col-span-full dorkfi-body rounded-xl border border-border bg-card/40 py-8 text-center text-muted-foreground">
            No results for “{query}”. Try another search.
          </li>
        ) : (
          filtered.map(({ path, title, description }) => (
            <li key={path}>
              <Link
                to={path}
                className="dark-glow-card flex h-full flex-col rounded-xl bg-card/80 border border-ocean-teal/20 p-5 transition-all duration-300 hover:border-ocean-teal/40 hover:shadow-lg"
              >
                <span className="dorkfi-h3 mb-1 text-ocean-teal">{title}</span>
                <span className="dorkfi-body text-sm">{description}</span>
                <span className="mt-2 text-xs text-ocean-teal/80">{path}</span>
              </Link>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
