// File: src/components/ui/InkWell.jsx
import React, { useState, useCallback } from 'react';
import { Haptics } from '../../utils/haptics';

/**
 * InkWell — Flutter / Material 3 tactile ripple wrapper.
 * Supports expanding radial ripple at touch coordinate, subtle press scale spring,
 * and optional haptic feedback (`haptic` / `enableHaptics`).
 */
export const InkWell = ({
  children,
  onClick,
  className = '',
  splashColor = 'rgba(37, 99, 235, 0.14)',
  disabled = false,
  haptic = 'light',
  enableHaptics = true,
  ...props
}) => {
  const [ripples, setRipples] = useState([]);

  const handlePointerDown = useCallback(
    (e) => {
      if (disabled) return;

      if (enableHaptics && haptic) {
        const fn = typeof haptic === 'string' ? Haptics[haptic] : Haptics.light;
        fn?.();
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2.2;
      const clientX = e.clientX ?? (e.touches?.[0]?.clientX ?? rect.left + rect.width / 2);
      const clientY = e.clientY ?? (e.touches?.[0]?.clientY ?? rect.top + rect.height / 2);

      const x = clientX - rect.left - size / 2;
      const y = clientY - rect.top - size / 2;
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setRipples((prev) => [...prev.slice(-2), { x, y, size, id }]);
    },
    [disabled, enableHaptics, haptic]
  );

  const removeRipple = useCallback((id) => {
    setRipples((prev) => prev.filter((r) => r.id !== id));
  }, []);

  return (
    <div
      onPointerDown={handlePointerDown}
      onClick={(e) => {
        if (!disabled && onClick) onClick(e);
      }}
      className={`relative overflow-hidden cursor-pointer select-none transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] ${
        disabled ? 'pointer-events-none opacity-50' : ''
      } ${className}`}
      style={{ WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation' }}
      {...props}
    >
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          onAnimationEnd={() => removeRipple(ripple.id)}
          className="absolute rounded-full pointer-events-none animate-inkwell"
          style={{
            top: ripple.y,
            left: ripple.x,
            width: ripple.size,
            height: ripple.size,
            backgroundColor: splashColor,
          }}
        />
      ))}
      {children}
    </div>
  );
};

export default InkWell;
