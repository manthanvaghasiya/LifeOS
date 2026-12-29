// File: src/components/ui/PullToRefresh.jsx
import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { Loader2, ArrowDown } from 'lucide-react';
import { Haptics } from '../../utils/haptics';

const MotionDiv = motion.div;

/**
 * PullToRefresh — Material 3 RefreshIndicator with smooth elastic resistance curve
 * and reliable threshold-lock haptic tick (no stale closure).
 */
export const PullToRefresh = ({ onRefresh, children, className = '' }) => {
  const [pullY, setPullY] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [locked, setLocked] = useState(false);

  const startYRef = useRef(0);
  const isPullingRef = useRef(false);
  const hasTickedRef = useRef(false);
  const containerRef = useRef(null);

  const TRIGGER_THRESHOLD = 68;
  const MAX_PULL = 112;

  const handleTouchStart = (e) => {
    if (isRefreshing) return;
    if (containerRef.current && containerRef.current.scrollTop <= 0) {
      startYRef.current = e.touches[0].clientY;
      isPullingRef.current = true;
      hasTickedRef.current = false;
    }
  };

  const handleTouchMove = (e) => {
    if (!isPullingRef.current || isRefreshing) return;

    const currentY = e.touches[0].clientY;
    const rawDiff = currentY - startYRef.current;

    if (rawDiff > 0 && containerRef.current && containerRef.current.scrollTop <= 0) {
      // Smooth asymptotic resistance curve feels genuinely native
      const dampened = Math.min(MAX_PULL * (1 - Math.exp(-rawDiff / 160)), MAX_PULL);
      setPullY(dampened);

      if (dampened >= TRIGGER_THRESHOLD && !hasTickedRef.current) {
        hasTickedRef.current = true;
        setLocked(true);
        Haptics.light();
      } else if (dampened < TRIGGER_THRESHOLD && hasTickedRef.current) {
        hasTickedRef.current = false;
        setLocked(false);
      }
    } else {
      setPullY(0);
      setLocked(false);
      hasTickedRef.current = false;
    }
  };

  const handleTouchEnd = async () => {
    if (!isPullingRef.current) return;
    isPullingRef.current = false;

    if (hasTickedRef.current && !isRefreshing && onRefresh) {
      setIsRefreshing(true);
      setPullY(TRIGGER_THRESHOLD);
      Haptics.medium();

      try {
        await onRefresh();
      } catch (err) {
        console.error('Refresh error:', err);
      } finally {
        setIsRefreshing(false);
        setLocked(false);
        hasTickedRef.current = false;
        setPullY(0);
        Haptics.light();
      }
    } else {
      setPullY(0);
      setLocked(false);
      hasTickedRef.current = false;
    }
  };

  const progress = Math.min(1, pullY / TRIGGER_THRESHOLD);

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`relative overflow-y-auto overscroll-y-contain no-scrollbar ${className}`}
    >
      {/* Elevated Material 3 Circular Refresh Indicator */}
      <MotionDiv
        animate={{
          y: pullY > 0 || isRefreshing ? pullY - 34 : -56,
          scale: pullY > 12 || isRefreshing ? 0.8 + progress * 0.2 : 0.6,
          opacity: pullY > 10 || isRefreshing ? 1 : 0,
        }}
        transition={{ type: 'spring', damping: 28, stiffness: 380 }}
        className="absolute top-2 left-1/2 -translate-x-1/2 z-40 pointer-events-none will-change-transform"
      >
        <div
          className={`w-10 h-10 rounded-full bg-surface border shadow-elevated flex items-center justify-center transition-colors ${
            locked || isRefreshing ? 'border-accent/40 text-accent' : 'border-line text-ink-secondary'
          }`}
        >
          {isRefreshing ? (
            <Loader2 className="w-[18px] h-[18px] animate-spin" />
          ) : (
            <ArrowDown
              className="w-[18px] h-[18px] transition-transform duration-150"
              style={{
                transform: `rotate(${locked ? 180 : Math.round(progress * 140)}deg)`,
              }}
            />
          )}
        </div>
      </MotionDiv>

      <MotionDiv
        animate={{ y: pullY > 0 ? pullY * 0.28 : 0 }}
        transition={{ type: 'spring', damping: 32, stiffness: 360 }}
        className="will-change-transform"
      >
        {children}
      </MotionDiv>
    </div>
  );
};

export default PullToRefresh;
