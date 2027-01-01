import React from 'react';
import { Link } from 'react-router-dom';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import usePrivacyBlur from '../../../hooks/usePrivacyBlur';

const CARD_VARIANTS = {
  default: 'bg-surface border border-line/80 shadow-bento lg:bg-white/80 lg:dark:bg-[#171F30]/75 lg:backdrop-blur-xl lg:border-white/80 lg:dark:border-white/[0.08] lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_18px_38px_-22px_rgba(30,58,138,0.16),0_6px_16px_-8px_rgba(15,23,42,0.05),0_0_0_1px_rgba(148,163,184,0.14)] lg:dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_22px_46px_-20px_rgba(0,0,0,0.6),0_0_0_1px_rgba(148,163,184,0.08)]',
  subtle: 'bg-subtle border border-transparent lg:bg-white/45 lg:dark:bg-white/[0.035] lg:border-white/70 lg:dark:border-white/[0.06] lg:backdrop-blur-md',
  interactive:
    'bg-surface border border-line/80 shadow-bento lg:bg-white/80 lg:dark:bg-[#171F30]/75 lg:backdrop-blur-xl lg:border-white/80 lg:dark:border-white/[0.08] lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_18px_38px_-22px_rgba(30,58,138,0.16),0_6px_16px_-8px_rgba(15,23,42,0.05),0_0_0_1px_rgba(148,163,184,0.14)] lg:dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_22px_46px_-20px_rgba(0,0,0,0.6),0_0_0_1px_rgba(148,163,184,0.08)] hover:border-accent/40 hover:shadow-bento-hover hover:-translate-y-0.5 transition-all duration-200 cursor-pointer',
  elevated: 'bg-surface border border-line/80 shadow-elevated lg:bg-white/88 lg:dark:bg-[#192235]/85 lg:backdrop-blur-2xl lg:border-white/90 lg:dark:border-white/[0.1]',
};

const KPI_GLOWS = {
  accent: 'from-blue-500/[0.09] via-transparent to-transparent dark:from-blue-400/[0.12]',
  positive: 'from-emerald-500/[0.09] via-transparent to-transparent dark:from-teal-400/[0.12]',
  negative: 'from-rose-500/[0.09] via-transparent to-transparent dark:from-rose-400/[0.12]',
  warning: 'from-amber-500/[0.09] via-transparent to-transparent dark:from-amber-400/[0.12]',
  neutral: 'from-slate-400/[0.07] via-transparent to-transparent dark:from-slate-300/[0.07]',
};

const CARD_PADDING = {
  none: '',
  sm: 'p-3.5 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

/**
 * Card — uniform soft-bento surface with subtle hairline border and whisper-soft ambient shadow.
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
      className={`rounded-2xl lg:rounded-[24px] ${CARD_VARIANTS[resolvedVariant] || CARD_VARIANTS.default} ${CARD_PADDING[padding] || ''} ${className}`}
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
  const { blurCls } = usePrivacyBlur();
  const hasRupee = (v) => typeof v === 'string' && v.includes('₹');
  const valBlur = hasRupee(value) ? blurCls : '';
  const subBlur = hasRupee(sublabel) ? blurCls : '';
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
      className={`relative overflow-hidden p-3.5 sm:p-4 lg:p-5 flex flex-col justify-between gap-2.5 h-full ${className}`}
    >
      <span
        aria-hidden="true"
        className={`hidden lg:block pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br ${
          KPI_GLOWS[iconTone] || KPI_GLOWS.accent
        }`}
      />
      <div className="relative z-10 flex items-start justify-between gap-2">
        <span className="text-[11.5px] sm:text-[12px] font-medium text-ink-secondary leading-snug truncate">
          {label}
        </span>
        {Icon && (
          <div
            className={`w-8 h-8 lg:w-9 lg:h-9 rounded-[10px] lg:rounded-xl flex items-center justify-center shrink-0 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.65)] lg:dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] ${
              iconTones[iconTone] || iconTones.accent
            }`}
          >
            <Icon className="w-4 h-4" strokeWidth={2} />
          </div>
        )}
      </div>

      <div className="relative z-10 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className={`num text-[20px] sm:text-[24px] font-semibold tracking-[-0.025em] text-ink leading-none truncate ${valBlur}`}>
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
                <span className={`text-[11px] text-ink-muted truncate ${subBlur}`}>{sublabel}</span>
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
