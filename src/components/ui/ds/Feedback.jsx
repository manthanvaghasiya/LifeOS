import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import ModalBottomSheet from '../ModalBottomSheet';

/**
 * EmptyState — minimal icon in tinted circle, concise title, 1-line helper, single CTA.
 */
export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className = '',
}) => (
  <div
    className={`flex flex-col items-center justify-center text-center px-4 ${
      compact ? 'py-6' : 'py-10'
    } ${className}`}
  >
    {Icon && (
      <div className="w-11 h-11 rounded-full bg-subtle border border-line flex items-center justify-center text-ink-muted mb-3">
        <Icon className="w-5 h-5" strokeWidth={1.8} />
      </div>
    )}
    <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
    {description && (
      <p className="text-[12.5px] text-ink-secondary mt-1 max-w-xs leading-snug">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

const MODAL_SIZES = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isDesktop;
};

/**
 * ResponsiveModal — centered crisp dialog on lg+ desktop, native swipe-down
 * ModalBottomSheet on mobile & Capacitor Android (< 1024px).
 */
export const ResponsiveModal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  showCloseButton = true,
  maxHeight = 'max-h-[88dvh]',
}) => {
  const isDesktop = useIsDesktop();

  // Desktop Escape-to-close + scroll lock (ModalBottomSheet handles its own lock on mobile)
  useEffect(() => {
    if (!isDesktop || !isOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isDesktop, isOpen, onClose]);

  if (!isDesktop) {
    return (
      <ModalBottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        footer={footer}
        showCloseButton={showCloseButton}
        maxHeight={maxHeight}
      >
        {children}
      </ModalBottomSheet>
    );
  }

  const dialog = (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Dialog'}
        >
          {/* Frosted Scrim */}
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0B101B]/45 backdrop-blur-sm"
          />

          {/* Centered Crisp Glass Dialog */}
          <Motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 w-full ${MODAL_SIZES[size] || MODAL_SIZES.md} bg-white/95 dark:bg-[#141B2B]/95 backdrop-blur-2xl border border-white/80 dark:border-white/[0.1] rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_32px_70px_-16px_rgba(15,23,42,0.32)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_32px_72px_-12px_rgba(0,0,0,0.75)] flex flex-col max-h-[86dvh] overflow-hidden`}
          >
            {(title || showCloseButton) && (
              <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-line/70 shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h2 className="text-[16.5px] font-bold text-ink tracking-[-0.02em] truncate">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="text-[12.5px] text-ink-secondary mt-0.5">{subtitle}</p>
                  )}
                </div>
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="w-8 h-8 rounded-xl text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center justify-center shrink-0 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>

            {footer && (
              <div className="px-6 py-3.5 border-t border-line/70 bg-subtle/40 flex items-center justify-end gap-2 shrink-0">
                {footer}
              </div>
            )}
          </Motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(dialog, document.body) : dialog;
};
