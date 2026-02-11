import { Outlet, Link, useParams, NavLink } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import readme from '../../docs/README.md?raw';
import architecture from '../../docs/architecture.md?raw';
import marketsTable from '../../docs/markets-table.md?raw';
import environment from '../../docs/environment.md?raw';
import clientIntegration from '../../docs/client-integration.md?raw';
import lendingPoolV2 from '../../docs/lending-pool-v2.md?raw';

const DOCS: { slug: string; title: string; content: string }[] = [
  { slug: 'architecture', title: 'Architecture', content: architecture },
  { slug: 'markets-table', title: 'Markets Table', content: marketsTable },
  { slug: 'environment', title: 'Environment', content: environment },
  { slug: 'client-integration', title: 'Client Integration', content: clientIntegration },
  { slug: 'lending-pool-v2', title: 'LendingPoolV2', content: lendingPoolV2 },
];

function DocLink({ slug, title }: { slug: string; title: string }) {
  return (
    <NavLink
      to={`/docs/${slug}`}
      className={({ isActive }) =>
        `block py-1.5 text-sm ${isActive ? 'text-white font-medium' : 'text-white/70 hover:text-white'}`
      }
    >
      {title}
    </NavLink>
  );
}

const mdComponents = {
  a: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    href?.startsWith('/docs') ? (
      <Link to={href} {...props}>
        {children}
      </Link>
    ) : (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    ),
  table: ({ children, ...props }: React.HTMLAttributes<HTMLTableElement>) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-white/10">
      <table className="min-w-full divide-y divide-white/10" {...props}>
        {children}
      </table>
    </div>
  ),
  th: ({ children, ...props }: React.HTMLAttributes<HTMLTableCellElement>) => (
    <th
      className="px-4 py-2 text-left text-sm font-medium text-white/80 bg-white/5"
      {...props}
    >
      {children}
    </th>
  ),
  td: ({ children, ...props }: React.HTMLAttributes<HTMLTableCellElement>) => (
    <td className="px-4 py-2 text-sm text-white/90 border-t border-white/5" {...props}>
      {children}
    </td>
  ),
};

export function DocsIndex() {
  return (
    <div className="prose prose-invert prose-sm max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>{readme}</ReactMarkdown>
      <div className="mt-6 grid gap-2">
        {DOCS.map((d) => (
          <Link
            key={d.slug}
            to={`/docs/${d.slug}`}
            className="block p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition"
          >
            <span className="font-medium">{d.title}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function DocViewer() {
  const { slug } = useParams<{ slug: string }>();
  const doc = DOCS.find((d) => d.slug === slug);

  if (!doc) {
    return (
      <div className="text-white/70">
        Doc not found. <Link to="/docs" className="text-white hover:underline">Back to index</Link>.
      </div>
    );
  }

  return (
    <div className="prose prose-invert prose-sm max-w-none">
      <Link to="/docs" className="text-white/60 hover:text-white text-sm mb-4 inline-block">
        ← Back to docs
      </Link>
      <h1 className="text-xl font-semibold mb-4">{doc.title}</h1>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>{doc.content}</ReactMarkdown>
    </div>
  );
}

export function DocsPage() {
  return (
    <div className="flex gap-8">
      <aside className="w-48 shrink-0 hidden sm:block">
        <nav className="sticky top-6 space-y-1">
          <Link to="/docs" className="block py-1.5 text-sm text-white/70 hover:text-white">
            Overview
          </Link>
          {DOCS.map((d) => (
            <DocLink key={d.slug} slug={d.slug} title={d.title} />
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
