import React, { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext();

const UI_STYLE_KEY = 'lifeos_ui_style';

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(() => {
    if (localStorage.getItem('theme')) {
      return localStorage.getItem('theme');
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [uiStyle, setUiStyleState] = useState(() => {
    const saved = localStorage.getItem(UI_STYLE_KEY);
    return saved === 'classic' || saved === 'minimal' ? saved : 'minimal';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.setAttribute('data-ui-style', uiStyle);
    localStorage.setItem(UI_STYLE_KEY, uiStyle);
  }, [uiStyle]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setUiStyle = (style) => {
    if (style === 'classic' || style === 'minimal') {
      setUiStyleState(style);
    }
  };

  const toggleUiStyle = () => {
    setUiStyleState((prev) => (prev === 'minimal' ? 'classic' : 'minimal'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, uiStyle, setUiStyle, toggleUiStyle }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
