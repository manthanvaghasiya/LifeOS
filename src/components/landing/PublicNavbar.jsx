import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Moon, Sun, Menu, X, ArrowRight } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const PublicNavbar = () => {
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const logoSrc = theme === 'dark' ? '/logo-white.webp' : '/logo.webp';

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 16);
    handleScroll();
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Pricing', href: '/pricing' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  const isActive = (href) => location.pathname === href;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-200 ${
        isScrolled
          ? 'bg-surface/85 backdrop-blur-xl border-b border-line shadow-xs'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="inline-flex items-center gap-2.5 z-20" aria-label="LifeOS home">
            <img src={logoSrc} alt="LifeOS" className="w-8 h-8 object-contain" />
            <span className="text-[17px] font-bold tracking-[-0.025em] text-ink">LifeOS</span>
          </Link>

          {/* Desktop Navigation — Center */}
          <nav className="hidden md:flex items-center gap-1 absolute left-1/2 -translate-x-1/2 p-1 rounded-full bg-surface/80 border border-line/80 backdrop-blur-md">
            {navLinks.map((link) => (
              <Link
                key={link.label}
                to={link.href}
                className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                  isActive(link.href)
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-secondary hover:text-ink hover:bg-subtle'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-[10px] text-ink-secondary hover:text-ink hover:bg-subtle inline-flex items-center justify-center transition-colors"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="w-px h-5 bg-line mx-1" />

            <Link
              to="/login"
              className="h-9 px-3.5 rounded-[10px] inline-flex items-center text-[13px] font-medium text-ink-secondary hover:text-ink hover:bg-subtle transition-colors"
            >
              Log in
            </Link>

            <Link
              to="/signup"
              className="group h-9 px-4 rounded-[10px] inline-flex items-center gap-1.5 bg-accent hover:bg-accent-hover text-white text-[13px] font-semibold shadow-xs transition-all active:scale-[0.98]"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>

          {/* Mobile Actions */}
          <div className="md:hidden flex items-center gap-1.5 z-20">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl text-ink-secondary hover:bg-subtle inline-flex items-center justify-center"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-9 h-9 rounded-xl text-ink hover:bg-subtle inline-flex items-center justify-center"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Full-Screen Sheet */}
      <div
        className={`md:hidden fixed inset-0 top-16 bg-surface/95 backdrop-blur-2xl transition-all duration-200 ${
          mobileMenuOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <div className="px-6 py-8 flex flex-col gap-1">
          {navLinks.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`block text-[20px] font-semibold tracking-tight py-3.5 px-4 rounded-2xl transition-colors ${
                isActive(link.href)
                  ? 'text-accent bg-accent-soft'
                  : 'text-ink-secondary hover:text-ink hover:bg-subtle'
              }`}
            >
              {link.label}
            </Link>
          ))}

          <div className="mt-6 pt-6 border-t border-line space-y-2.5">
            <Link
              to="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-3 text-[14px] font-semibold text-ink border border-line rounded-xl hover:bg-subtle"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-3 text-[14px] font-semibold text-white bg-accent rounded-xl"
            >
              Get Started
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
};

export default PublicNavbar;
