// File: src/components/navigation/NativePageTransition.jsx
import React from 'react';
import { motion } from 'framer-motion';

const MotionDiv = motion.div;

/**
 * NativePageTransition — Lightweight GPU-accelerated fade + micro-slide.
 * Uses strictly `transform` (y) and `opacity` for zero-jank 120fps Android WebView transitions.
 */
const pageVariants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: {
      duration: 0.14,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

export const NativePageTransition = ({ children, className = '' }) => (
  <MotionDiv
    variants={pageVariants}
    initial="initial"
    animate="animate"
    exit="exit"
    className={`w-full min-h-full will-change-transform ${className}`}
  >
    {children}
  </MotionDiv>
);

export default NativePageTransition;
