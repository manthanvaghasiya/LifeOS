import React, { useId } from 'react';
import { motion as Motion } from 'framer-motion';
import { Haptics } from '../../../utils/haptics';

/**
 * SegmentedTabs — smooth Framer Motion layoutId sliding pill switcher.
 * Horizontally scrollable on mobile with keyboard arrow navigation and safe ARIA tab semantics.
 */
export const SegmentedTabs = ({
  tabs = [],
  activeTab,
  onChange,
  layoutId,
  size = 'md',
  fullWidth = false,
  ariaLabel = 'Section tabs',
  className = '',
}) => {
  const autoId = useId();
  const resolvedLayoutId = layoutId || `ds-segmented-${autoId}`;

  const sizes = {
    sm: 'h-8 px-3 text-[12px]',
    md: 'h-10 md:h-9 px-3.5 text-[13px]',
  };

  const handleKeyDown = (e, idx) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const enabled = tabs.filter((t) => !t.disabled);
    if (enabled.length === 0) return;
    const currentIdx = enabled.findIndex((t) => t.id === tabs[idx]?.id);
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const next = enabled[(currentIdx + delta + enabled.length) % enabled.length];
    if (next) {
      Haptics.selection();
      onChange?.(next.id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-1 rounded-[12px] bg-subtle border border-line overflow-x-auto no-scrollbar max-w-full ${
        fullWidth ? 'w-full flex' : ''
      } ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => {
              if (!isActive && !tab.disabled) {
                Haptics.selection();
                onChange?.(tab.id);
              }
            }}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-[9px] font-medium whitespace-nowrap transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              fullWidth ? 'flex-1' : ''
            } ${sizes[size] || sizes.md} ${
              isActive
                ? 'text-ink'
                : 'text-ink-secondary hover:text-ink disabled:opacity-40'
            }`}
          >
            {isActive && (
              <Motion.span
                layoutId={resolvedLayoutId}
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-[9px] bg-surface border border-line shadow-xs"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {Icon && <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={isActive ? 2.2 : 1.9} />}
              <span>{tab.label}</span>
              {tab.count !== undefined && tab.count !== null && (
                <span
                  className={`num px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none ${
                    isActive
                      ? 'bg-accent-soft text-accent'
                      : 'bg-surface/80 text-ink-muted border border-line/60'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
};
