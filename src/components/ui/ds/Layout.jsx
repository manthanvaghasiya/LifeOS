import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const MAX_WIDTHS = {
  narrow: 'max-w-[960px]',
  default: 'max-w-[1440px]',
  wide: 'max-w-[1440px]',
  full: 'max-w-full',
};

/**
 * PageContainer — consistent width, gutters, and Capacitor safe-area clearance.
 */
export const PageContainer = ({
  children,
  size = 'default',
  bottomPad = true,
  className = '',
}) => (
  <div
    className={`w-full ${MAX_WIDTHS[size] || MAX_WIDTHS.default} mx-auto px-3 min-[375px]:px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 ${
      bottomPad ? 'pb-[104px] md:pb-24 lg:pb-10' : ''
    } ${className}`}
  >
    {children}
  </div>
);

/**
 * PageHeader — title, subtitle, optional breadcrumb/date eyebrow, and right-aligned actions.
 */
export const PageHeader = ({
  title,
  subtitle,
  eyebrow,
  breadcrumbs,
  primaryAction,
  secondaryActions,
  className = '',
}) => (
  <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 ${className}`}>
    <div className="min-w-0">
      {Array.isArray(breadcrumbs) && breadcrumbs.length > 0 ? (
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11.5px] font-medium text-ink-muted mb-1.5 flex-wrap">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                {idx > 0 && <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />}
                {crumb.to && !isLast ? (
                  <Link to={crumb.to} className="hover:text-ink transition-colors">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={isLast ? 'text-ink-secondary' : ''}>{crumb.label}</span>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      ) : eyebrow ? (
        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent mb-1">
          {eyebrow}
        </div>
      ) : null}

      <h1 className="ds-page-title truncate">{title}</h1>
      {subtitle && (
        <p className="text-[13.5px] text-ink-secondary mt-1 max-w-2xl leading-snug">
          {subtitle}
        </p>
      )}
    </div>

    {(secondaryActions || primaryAction) && (
      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto shrink-0">
        {secondaryActions}
        {primaryAction}
      </div>
    )}
  </div>
);

/**
 * SectionHeader — compact heading row inside a page or card.
 */
export const SectionHeader = ({ title, subtitle, action, className = '' }) => (
  <div className={`flex items-start sm:items-center justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <h2 className="text-[15px] font-semibold text-ink tracking-[-0.01em] truncate">{title}</h2>
      {subtitle && <p className="text-[12px] text-ink-secondary mt-0.5">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
