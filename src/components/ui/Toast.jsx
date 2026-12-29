import React, { useEffect } from 'react';
import { motion, useAnimation } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X, AlertTriangle } from 'lucide-react';

const MotionDiv = motion.div;

const toastStyles = {
  success: {
    icon: CheckCircle2,
    badge: 'bg-positive-soft text-positive',
    bar: 'bg-positive',
  },
  error: {
    icon: AlertCircle,
    badge: 'bg-negative-soft text-negative',
    bar: 'bg-negative',
  },
  warning: {
    icon: AlertTriangle,
    badge: 'bg-warning-soft text-warning',
    bar: 'bg-warning',
  },
  info: {
    icon: Info,
    badge: 'bg-accent-soft text-accent',
    bar: 'bg-accent',
  },
};

/**
 * Toast — Sleek floating pill snackbar styled with Soft Blue Bento tokens.
 * Positioned safely above the bottom nav bar on mobile and top-right on desktop.
 */
const Toast = ({ message, type = 'info', duration = 4000, onClose }) => {
  const { icon: Icon, badge, bar } = toastStyles[type] || toastStyles.info;
  const controls = useAnimation();

  useEffect(() => {
    controls.start({
      width: '0%',
      transition: { duration: duration / 1000, ease: 'linear' },
    });
  }, [controls, duration]);

  return (
    <MotionDiv
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.16 } }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 40 }}
      dragElastic={0.2}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.y) > 36 || Math.abs(info.velocity.y) > 350) {
          onClose();
        }
      }}
      className="pointer-events-auto relative overflow-hidden flex items-center gap-3 px-3.5 py-3 rounded-2xl bg-surface/95 backdrop-blur-xl border border-line shadow-popover text-ink w-full max-w-[360px] cursor-grab active:cursor-grabbing"
    >
      <div className={`shrink-0 w-8 h-8 rounded-xl flex items-center justify-center ${badge}`}>
        <Icon className="w-4 h-4" strokeWidth={2.25} />
      </div>

      <p className="flex-1 min-w-0 text-[13px] font-medium leading-snug text-ink break-words">
        {message}
      </p>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="shrink-0 w-7 h-7 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>

      <MotionDiv
        initial={{ width: '100%' }}
        animate={controls}
        className={`absolute bottom-0 left-0 h-[2.5px] ${bar} opacity-70`}
      />
    </MotionDiv>
  );
};

export default Toast;
