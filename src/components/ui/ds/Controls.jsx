import React from 'react';
import { Loader2 } from 'lucide-react';

const BUTTON_VARIANTS = {
  primary: 'bg-accent hover:bg-accent-hover text-white border border-transparent shadow-xs',
  secondary: 'bg-surface hover:bg-subtle text-ink border border-line shadow-xs',
  ghost: 'bg-transparent hover:bg-subtle text-ink-secondary hover:text-ink border border-transparent',
  danger: 'bg-negative hover:opacity-90 text-white border border-transparent shadow-xs',
  icon: 'bg-surface hover:bg-subtle text-ink-secondary hover:text-ink border border-line shadow-xs',
};

// Consistent 44px mobile touch height / 40px desktop height on default md size
const BUTTON_SIZES = {
  sm: 'h-9 md:h-8 px-3 text-[12px] gap-1.5 rounded-[9px]',
  md: 'h-11 md:h-10 px-4 text-[13px] gap-2 rounded-[10px]',
  lg: 'h-12 md:h-11 px-5 text-[14px] gap-2 rounded-[10px]',
};

const ICON_SIZES = {
  sm: 'w-9 h-9 md:w-8 md:h-8 rounded-[9px] p-0',
  md: 'w-11 h-11 md:w-10 md:h-10 rounded-[10px] p-0',
  lg: 'w-12 h-12 md:w-11 md:h-11 rounded-[10px] p-0',
};

/**
 * Button — accessible primary/secondary/ghost/danger/icon control with built-in loading spinner.
 */
export const Button = React.forwardRef(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled = false,
      leftIcon: LeftIcon,
      rightIcon: RightIcon,
      className = '',
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const isIcon = variant === 'icon';
    const sizeClasses = isIcon ? ICON_SIZES[size] || ICON_SIZES.md : BUTTON_SIZES[size] || BUTTON_SIZES.md;

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
          BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary
        } ${sizeClasses} ${className}`}
        {...rest}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          LeftIcon && <LeftIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        {children}
        {!loading && RightIcon && <RightIcon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      </button>
    );
  }
);
Button.displayName = 'Button';

const BADGE_TONES = {
  neutral: 'bg-subtle text-ink-secondary border-transparent',
  accent: 'bg-accent-soft text-accent border-transparent',
  success: 'bg-positive-soft text-positive border-transparent',
  positive: 'bg-positive-soft text-positive border-transparent',
  danger: 'bg-negative-soft text-negative border-transparent',
  negative: 'bg-negative-soft text-negative border-transparent',
  warning: 'bg-warning-soft text-warning border-transparent',
  outline: 'bg-transparent text-ink-secondary border-line',
};

/**
 * Badge — compact status pill supporting neutral, accent, success, danger, warning, and outline tones.
 */
export const Badge = ({ children, tone, variant, className = '' }) => {
  const resolved = tone || variant || 'neutral';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium leading-tight whitespace-nowrap ${
        BADGE_TONES[resolved] || BADGE_TONES.neutral
      } ${className}`}
    >
      {children}
    </span>
  );
};

const BAR_COLORS = {
  accent: 'bg-accent',
  success: 'bg-positive',
  positive: 'bg-positive',
  warning: 'bg-warning',
  danger: 'bg-negative',
  negative: 'bg-negative',
};

/**
 * ProgressBar — slim accessible horizontal bar.
 */
export const ProgressBar = ({ value = 0, tone = 'accent', className = '', label }) => {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={`w-full h-1.5 bg-subtle rounded-full overflow-hidden ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ease-out ${
          BAR_COLORS[tone] || BAR_COLORS.accent
        }`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};
