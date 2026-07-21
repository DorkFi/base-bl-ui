import * as React from 'react';
import { cn } from '../utils/cn';

type Variant =
  | 'primary'
  | 'secondary'
  | 'danger'
  | 'danger-outline'
  | 'borrow'
  | 'borrow-outline'
  | 'mint'
  | 'withdraw'
  | 'ghost';

interface DorkFiButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

const variantClasses: Record<Variant, string> = {
  primary: 'bg-ocean-teal hover:bg-ocean-teal/90 text-white',
  secondary: 'border border-ocean-teal text-ocean-teal hover:bg-ocean-teal/10',
  danger: 'bg-red-500 hover:bg-red-600 text-white',
  'danger-outline': 'border border-red-500 text-red-400 hover:bg-red-500 hover:text-white',
  borrow: 'bg-whale-gold text-black hover:bg-whale-gold/90',
  'borrow-outline': 'border border-whale-gold text-whale-gold hover:bg-whale-gold hover:text-black',
  mint: 'border border-pink-500 text-pink-400 hover:bg-pink-500 hover:text-white',
  withdraw:
    'border-2 border-orange-500 bg-orange-500/15 text-orange-400 hover:bg-orange-500 hover:text-white hover:border-orange-500',
  ghost: 'border border-white/20 bg-white/5 text-white/80 hover:bg-white/10',
};

export const DorkFiButton = React.forwardRef<HTMLButtonElement, DorkFiButtonProps>(
  ({ variant = 'primary', size = 'md', className, children, disabled, ...props }, ref) => {
    const isDisabled = Boolean(disabled);
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(
          'rounded-lg font-semibold shadow-sm transition-all flex items-center justify-center gap-1',
          size === 'sm' && 'px-3 py-1.5 text-xs min-h-[32px] min-w-[72px]',
          size === 'md' && 'px-4 py-2 text-sm min-h-[44px] min-w-[92px]',
          size === 'lg' && 'px-5 py-3 text-base min-h-[48px] min-w-[100px]',
          !isDisabled && 'btn-hover-lift hover:shadow-md',
          !isDisabled && variantClasses[variant],
          isDisabled &&
            '!opacity-60 !cursor-not-allowed !bg-slate-700 !border !border-slate-600 !text-slate-400 hover:!translate-y-0 hover:!shadow-sm',
          className
        )}
        type={props.type || 'button'}
        {...props}
      >
        {children}
      </button>
    );
  }
);

DorkFiButton.displayName = 'DorkFiButton';
