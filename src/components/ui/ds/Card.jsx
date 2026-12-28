import React from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

const CARD_VARIANTS = {
  default: 'bg-surface border border-line shadow-card',
  subtle: 'bg-subtle border border-transparent',
  interactive:
    'bg-surface border border-line shadow-card hover:border-accent/35 hover:shadow-elevated transition-all duration-150 cursor-pointer',
  elevated: 'bg-surface border border-line shadow-elevated',
};

const CARD_PADDING = {
  none: '',
  sm: 'p-3.5 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

/**
 * Card — uniform rounded-2xl surface with 1px hairline border and whisper-soft shadow.
 */
export const Card = ({
  children,
  variant = 'default',
  interactive = false,
  padding = 'none',
  className = '',
  ...rest
}) => {
  const resolvedVariant = interactive && variant === 'default' ? 'interactive' : variant;
  return (
    <div
      className={`rounded-2xl ${CARD_VARIANTS[resolvedVariant] || CARD_VARIANTS.default} ${CARD_PADDING[padding] || ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};

const SPARK_COLORS = {
  positive: 'var(--positive)',
  negative: 'var(--negative)',
  warning: 'var(--warning)',
  accent: 'var(--accent)',
  neutral: 'var(--text-muted)',
};

const MiniSparkline = ({ data, tone = 'accent' }) => {
  if (!Array.isArray(data) || data.length < 2) return null;
  const nums = data.map((v) => Number(v) || 0);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const w = 72;
  const h = 24;
  const pts = nums
    .map((v, i) => {
      const x = (i / (nums.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const stroke = SPARK_COLORS[tone] || SPARK_COLORS.accent;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0 overflow-visible">
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

const DELTA_STYLES = {
  positive: 'bg-positive-soft text-positive',
  negative: 'bg-negative-soft text-negative',
  warning: 'bg-warning-soft text-warning',
  neutral: 'bg-subtle text-ink-secondary',
};

/**
 * KpiCard — compact financial/status KPI tile with tabular numerals, trend delta badge,
 * optional Lucide icon, and optional inline sparkline (requires real series of >= 2 points).
 */
export const KpiCard = ({
  label,
  value,
  sublabel,
  delta,
  deltaTone = 'neutral',
  icon: Icon,
  iconTone = 'accent',
  sparkline,
  sparklineTone,
  to,
  onClick,
  className = '',
}) => {
  const resolvedDeltaText = typeof delta === 'object' && delta !== null ? delta.value : delta;
  const resolvedDeltaTone =
    (typeof delta === 'object' && delta !== null ? delta.tone : deltaTone) || 'neutral';

  const iconTones = {
    accent: 'bg-accent-soft text-accent',
    positive: 'bg-positive-soft text-positive',
    negative: 'bg-negative-soft text-negative',
    warning: 'bg-warning-soft text-warning',
    neutral: 'bg-subtle text-ink-secondary',
  };

  const DeltaIcon =
    resolvedDeltaTone === 'positive'
      ? TrendingUp
      : resolvedDeltaTone === 'negative'
      ? TrendingDown
      : Minus;

  const isInteractive = Boolean(to || onClick);

  const content = (
    <Card
      variant={isInteractive ? 'interactive' : 'default'}
      className={`p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 h-full ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11.5px] sm:text-[12px] font-medium text-ink-secondary leading-snug truncate">
          {label}
        </span>
        {Icon && (
          <div
            className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${
              iconTones[iconTone] || iconTones.accent
            }`}
          >
            <Icon className="w-4 h-4" strokeWidth={2} />
          </div>
        )}
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="num text-[20px] sm:text-[24px] font-semibold tracking-[-0.025em] text-ink leading-none truncate">
            {value}
          </div>
          {(resolvedDeltaText || sublabel) && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              {resolvedDeltaText && (
                <span
                  className={`num inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10.5px] font-semibold leading-none ${
                    DELTA_STYLES[resolvedDeltaTone] || DELTA_STYLES.neutral
                  }`}
                >
                  <DeltaIcon className="w-2.5 h-2.5" strokeWidth={2.5} />
                  {resolvedDeltaText}
                </span>
              )}
              {sublabel && (
                <span className="text-[11px] text-ink-muted truncate">{sublabel}</span>
              )}
            </div>
          )}
        </div>

        {sparkline && (
          <MiniSparkline data={sparkline} tone={sparklineTone || resolvedDeltaTone} />
        )}
      </div>
    </Card>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-2xl">
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-2xl"
      >
        {content}
      </button>
    );
  }
  return content;
};
