import * as React from 'react';
import { cn } from '../utils/cn';

export const inputClassName =
  'w-full rounded-xl border border-white/20 bg-slate-900/80 px-4 py-3 text-white placeholder:text-white/40 outline-none focus:border-ocean-teal focus:ring-1 focus:ring-ocean-teal transition [color-scheme:dark]';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(inputClassName, className)} {...props} />
  )
);
Input.displayName = 'Input';

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn(inputClassName, className)} {...props}>
    {children}
  </select>
));
Select.displayName = 'Select';
