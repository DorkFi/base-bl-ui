import { Outlet, Link, useParams, NavLink } from 'react-router-dom';
import { STORIES } from '../stories';

function StoryLink({ slug, title }: { slug: string; title: string }) {
  return (
    <NavLink
      to={`/storybook/${slug}`}
      className={({ isActive }) =>
        `block py-1.5 text-sm ${isActive ? 'text-white font-medium' : 'text-white/70 hover:text-white'}`
      }
    >
      {title}
    </NavLink>
  );
}

export function StorybookIndex() {
  const categories = [...new Set(STORIES.map((s) => s.category))];

  return (
    <div className="space-y-6">
      <h1 className="text-lg font-medium text-white/60">Component stories</h1>
      <p className="text-sm text-white/70 max-w-xl">
        Browse UI components and composite layouts. Use the sidebar to navigate.
      </p>
      <div className="grid gap-4">
        {categories.map((cat) => (
          <div key={cat}>
            <h2 className="text-xs font-medium text-white/50 uppercase tracking-wider mb-2">
              {cat}
            </h2>
            <div className="flex flex-wrap gap-2">
              {STORIES.filter((s) => s.category === cat).map((s) => (
                <Link
                  key={s.slug}
                  to={`/storybook/${s.slug}`}
                  className="block p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition"
                >
                  <span className="font-medium text-sm">{s.title}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StoryViewer() {
  const { slug } = useParams<{ slug: string }>();
  const story = STORIES.find((s) => s.slug === slug);

  if (!story) {
    return (
      <div className="text-white/70">
        Story not found.{' '}
        <Link to="/storybook" className="text-white hover:underline">
          Back to index
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/storybook" className="text-white/60 hover:text-white text-sm inline-block">
        ← Back to stories
      </Link>
      <h1 className="text-xl font-semibold">{story.title}</h1>
      <div className="rounded-lg border border-white/10 bg-black/20 p-6">{story.render()}</div>
    </div>
  );
}

export function StorybookPage() {
  return (
    <div className="flex gap-8">
      <aside className="w-48 shrink-0 hidden sm:block">
        <nav className="sticky top-6 space-y-1">
          <Link to="/storybook" className="block py-1.5 text-sm text-white/70 hover:text-white">
            Overview
          </Link>
          {STORIES.map((s) => (
            <StoryLink key={s.slug} slug={s.slug} title={s.title} />
          ))}
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <Outlet />
      </div>
    </div>
  );
}
