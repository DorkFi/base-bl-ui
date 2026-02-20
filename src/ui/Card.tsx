import { ReactNode } from 'react';
import clsx from 'clsx';

export function Card({
  title,
  right,
  children,
  className,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={clsx(
        'rounded-xl dark-glow-card bg-card/80 border border-ocean-teal/20',
        'transition-all duration-300',
        className
      )}
    >
      {title ? (
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="font-medium text-card-foreground">{title}</div>
          {right}
        </div>
      ) : null}
      <div className="p-5 text-foreground">{children}</div>
    </section>
  );
}
