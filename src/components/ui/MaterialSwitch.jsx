// File: src/components/ui/MaterialSwitch.jsx
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Haptics } from '../../utils/haptics';

const MotionSpan = motion.span;

/**
 * Material 3 & Cupertino Style Animated Switch.
 * Exact pixel geometry (fixes invalid Tailwind v3 spacing classes) with spring thumb stretch & haptics.
 */
export const MaterialSwitch = ({
  checked = false,
  onChange,
  disabled = false,
  activeColor = 'bg-accent',
  inactiveColor = 'bg-line dark:bg-[#2E3A52]',
  size = 'md',
}) => {
  const [pressed, setPressed] = useState(false);
  const isSmall = size === 'sm';

  const trackWidth = isSmall ? 44 : 52;
  const thumbHeight = isSmall ? 18 : 22;
  const thumbWidth = pressed ? (isSmall ? 22 : 27) : thumbHeight;
  const padding = 3;
  const targetX = checked ? trackWidth - thumbWidth - padding : padding;

  const toggle = () => {
    if (disabled) return;
    Haptics.selection();
    onChange?.(!checked);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={toggle}
      onPointerDown={() => !disabled && setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      disabled={disabled}
      style={{ width: trackWidth, height: isSmall ? 24 : 28 }}
      className={`relative inline-flex shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 select-none ${
        checked ? activeColor : inactiveColor
      } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      <MotionSpan
        initial={false}
        animate={{
          x: targetX,
          width: thumbWidth,
        }}
        transition={{
          type: 'spring',
          stiffness: 560,
          damping: 36,
          mass: 0.7,
        }}
        style={{ height: thumbHeight }}
        className="inline-block rounded-full bg-white shadow-[0_2px_6px_rgba(15,23,42,0.2)] pointer-events-none"
      />
    </button>
  );
};

export default MaterialSwitch;
