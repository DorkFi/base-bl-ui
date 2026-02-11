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
    <section className={clsx('rounded-2xl bg-white/5 border border-white/10', className)}>
      {title ? (
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="font-medium">{title}</div>
          {right}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}
