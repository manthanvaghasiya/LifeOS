import React from 'react';

export const Card = ({ children, className = '', interactive = false, ...rest }) => (
  <div
    className={`${interactive ? 'ds-card-hover' : 'ds-card'} ${className}`}
    {...rest}
  >
    {children}
  </div>
);

export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}) => {
  const variants = {
    primary: 'bg-accent hover:bg-accent-hover text-white border border-transparent',
    secondary: 'bg-surface hover:bg-subtle text-ink border border-line',
    ghost: 'bg-transparent hover:bg-subtle text-muted hover:text-ink border border-transparent',
    danger: 'bg-danger hover:opacity-90 text-white border border-transparent',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-[12px] gap-1.5',
    md: 'px-3.5 py-2 text-[13px] gap-2',
    lg: 'px-4 py-2.5 text-[14px] gap-2',
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium rounded-[9px] transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export const Badge = ({ children, tone = 'neutral', className = '' }) => {
  const tones = {
    neutral: 'bg-subtle text-muted border-line',
    accent: 'bg-accent-soft text-accent border-transparent',
    success: 'bg-success-soft text-success border-transparent',
    warning: 'bg-warning-soft text-warning border-transparent',
    danger: 'bg-danger-soft text-danger border-transparent',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium leading-tight ${tones[tone] || tones.neutral} ${className}`}
    >
      {children}
    </span>
  );
};

export const ProgressBar = ({ value = 0, tone = 'accent', className = '' }) => {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const barColors = {
    accent: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
  };
  return (
    <div className={`w-full h-1.5 bg-subtle rounded-full overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ease-out ${barColors[tone] || barColors.accent}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

export const SectionHeader = ({ title, subtitle, action, className = '' }) => (
  <div className={`flex items-start sm:items-center justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <h2 className="text-[15px] font-semibold text-ink tracking-[-0.01em] truncate">{title}</h2>
      {subtitle && <p className="text-[12px] text-muted mt-0.5">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const EmptyState = ({ icon: Icon, title, description, action, className = '' }) => (
  <div className={`flex flex-col items-center justify-center text-center py-10 px-4 ${className}`}>
    {Icon && (
      <div className="w-10 h-10 rounded-xl bg-subtle border border-line flex items-center justify-center text-muted mb-3">
        <Icon className="w-5 h-5" />
      </div>
    )}
    <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
    {description && <p className="text-[12px] text-muted mt-1 max-w-xs">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
