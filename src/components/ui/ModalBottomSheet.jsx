// File: src/components/ui/ModalBottomSheet.jsx
import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { Haptics } from '../../utils/haptics';
import { useKeyboardViewport } from '../../hooks/useKeyboardViewport';

const MotionDiv = motion.div;

/**
 * ModalBottomSheet — Flagship Flutter-grade native bottom sheet.
 * Includes spring physics tuned for zero bounce jitter, swipe-down-to-dismiss with
 * velocity threshold, sticky header & sticky footer, Soft Blue Bento surfaces,
 * and dynamic Android virtual keyboard awareness via useKeyboardViewport.
 */
export const ModalBottomSheet = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  showCloseButton = true,
  maxHeight = 'max-h-[88dvh]',
}) => {
  const { keyboardHeight, isKeyboardOpen } = useKeyboardViewport();

  useEffect(() => {
    if (isOpen) {
      Haptics.light();
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end"
          style={{
            paddingBottom: isKeyboardOpen ? `${keyboardHeight}px` : undefined,
          }}
        >
          {/* Backdrop Scrim */}
          <MotionDiv
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={() => {
              Haptics.light();
              onClose();
            }}
            className="fixed inset-0 bg-[#0F1423]/50 backdrop-blur-[6px] -z-10"
          />

          {/* Draggable Sheet Surface */}
          <MotionDiv
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{
              type: 'spring',
              stiffness: 400,
              damping: 36,
              mass: 0.85,
            }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 460) {
                Haptics.light();
                onClose();
              }
            }}
            className={`w-full bg-surface border-t border-line rounded-t-[28px] shadow-[0_-12px_40px_rgba(26,33,56,0.16)] dark:shadow-[0_-14px_42px_rgba(0,0,0,0.55)] flex flex-col ${maxHeight} relative z-10 overflow-hidden will-change-transform`}
          >
            {/* Top Centered 36px x 4px Grab Handle Pill */}
            <div className="w-full flex justify-center pt-3 pb-1.5 cursor-grab active:cursor-grabbing select-none shrink-0">
              <div className="w-9 h-1 rounded-full bg-[#D8DCE8] dark:bg-[#384364] transition-colors" />
            </div>

            {/* Sticky Header */}
            {(title || showCloseButton) && (
              <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-1 border-b border-line shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h3 className="text-[16px] font-semibold text-ink tracking-[-0.015em] truncate">
                      {title}
                    </h3>
                  )}
                  {subtitle && (
                    <p className="text-[12px] text-ink-muted mt-0.5 truncate">
                      {subtitle}
                    </p>
                  )}
                </div>
                {showCloseButton && (
                  <button
                    type="button"
                    onClick={() => {
                      Haptics.light();
                      onClose();
                    }}
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink bg-subtle transition-all active:scale-90 shrink-0"
                    aria-label="Close bottom sheet"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Scrollable Body */}
            <div
              className="px-5 py-4 overflow-y-auto overscroll-contain flex-1 no-scrollbar [-webkit-overflow-scrolling:touch]"
              style={{
                paddingBottom: footer
                  ? '1rem'
                  : isKeyboardOpen
                  ? '1rem'
                  : 'max(env(safe-area-inset-bottom, 0px), 1.25rem)',
              }}
            >
              {children}
            </div>

            {/* Sticky Action Footer (Always visible above Android keyboard) */}
            {footer && (
              <div
                className="px-5 pt-3 border-t border-line bg-surface shrink-0"
                style={{
                  paddingBottom: isKeyboardOpen
                    ? '0.75rem'
                    : 'max(env(safe-area-inset-bottom, 0px), 0.9rem)',
                }}
              >
                {footer}
              </div>
            )}
          </MotionDiv>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ModalBottomSheet;
