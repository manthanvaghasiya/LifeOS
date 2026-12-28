import React from 'react';
import { useTheme } from '../../context/ThemeContext';

const AmbientBackground = () => {
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };

  if (uiStyle === 'classic') {
    return (
      <div className="fixed inset-0 w-full h-full overflow-hidden pointer-events-none z-0" aria-hidden="true">
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-blue-400/25 dark:bg-blue-600/10 rounded-full blur-[120px] animate-blob mix-blend-multiply dark:mix-blend-normal" />
        <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-rose-300/25 dark:bg-rose-600/10 rounded-full blur-[120px] animate-blob animation-delay-2000 mix-blend-multiply dark:mix-blend-normal" />
        <div className="absolute bottom-[-20%] left-[-10%] w-[50%] h-[50%] bg-indigo-400/25 dark:bg-indigo-600/10 rounded-full blur-[120px] animate-blob animation-delay-4000 mix-blend-multiply dark:mix-blend-normal" />
        <div className="absolute bottom-[-10%] right-[20%] w-[40%] h-[40%] bg-violet-400/25 dark:bg-violet-600/10 rounded-full blur-[100px] animate-blob animation-delay-2000" />
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 w-full h-full pointer-events-none z-0 bg-canvas transition-colors duration-200"
      aria-hidden="true"
    />
  );
};

export default AmbientBackground;
