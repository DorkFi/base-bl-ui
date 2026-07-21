import * as React from 'react';
import { cn } from '../utils/cn';

interface DorkFiCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  elevation?: 'none' | 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const elevationClasses = {
  none: '',
  sm: 'shadow-sm',
  md: 'shadow-md',
  lg: 'shadow-lg',
};

export const DorkFiCard = React.forwardRef<HTMLDivElement, DorkFiCardProps>(
  ({ hoverable = true, elevation = 'md', className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-xl border bg-gradient-to-br from-slate-900 to-slate-800 border-ocean-teal/20 p-4',
        elevationClasses[elevation],
        hoverable && 'card-hover hover:shadow-lg hover:border-ocean-teal/40 transition-all',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
);

DorkFiCard.displayName = 'DorkFiCard';
