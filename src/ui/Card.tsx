import { ReactNode } from 'react';
import clsx from 'clsx';

export function Card({
  title,
  right,
  children,
  className,
  hoverable = false,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  hoverable?: boolean;
}) {
  return (
    <section
      className={clsx(
        'rounded-xl border bg-gradient-to-br from-slate-900/90 to-slate-800/80 border-ocean-teal/20',
        'shadow-md backdrop-blur-sm transition-all duration-300',
        hoverable && 'card-hover hover:shadow-lg hover:border-ocean-teal/40',
        !hoverable && 'dark-glow-card',
        className
      )}
    >
      {title ? (
        <div className="px-5 py-4 border-b border-ocean-teal/10 flex items-center justify-between gap-3">
          <div className="font-semibold text-card-foreground">{title}</div>
          {right}
        </div>
      ) : null}
      <div className="p-5 text-foreground">{children}</div>
    </section>
  );
}
