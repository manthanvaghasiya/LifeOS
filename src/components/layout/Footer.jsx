import React from 'react';
import { Link } from 'react-router-dom';
import { Github, Linkedin, Instagram } from 'lucide-react';

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-surface border-t border-line transition-colors duration-200 mt-auto print:hidden">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-2.5">
            <img src="/logo.webp" alt="LifeOS" className="w-6 h-6 rounded-md object-cover" />
            <div>
              <span className="text-[14px] font-semibold text-ink tracking-tight">LifeOS</span>
              <span className="text-[12px] text-muted ml-2 hidden sm:inline">Personal &amp; Business Command Center</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] text-muted">
            <Link to="/" className="hover:text-ink transition-colors">Overview</Link>
            <Link to="/transactions" className="hover:text-ink transition-colors">Finance</Link>
            <Link to="/assets" className="hover:text-ink transition-colors">Investments</Link>
            <Link to="/routine" className="hover:text-ink transition-colors">Focus</Link>
            <Link to="/habits" className="hover:text-ink transition-colors">Habits</Link>
            <Link to="/review" className="hover:text-ink transition-colors">Reports</Link>
            <Link to="/settings" className="hover:text-ink transition-colors">Settings</Link>
          </div>

          <div className="flex items-center gap-2">
            <a href="https://github.com/manthanvaghasiya" target="_blank" rel="noreferrer" aria-label="GitHub" className="p-2 rounded-lg text-muted hover:text-ink hover:bg-subtle transition-colors">
              <Github className="w-4 h-4" />
            </a>
            <a href="https://www.linkedin.com/in/manthan-vaghasiya-b213a8267" target="_blank" rel="noreferrer" aria-label="LinkedIn" className="p-2 rounded-lg text-muted hover:text-ink hover:bg-subtle transition-colors">
              <Linkedin className="w-4 h-4" />
            </a>
            <a href="https://www.instagram.com/manthan_vaghasiya_07" target="_blank" rel="noreferrer" aria-label="Instagram" className="p-2 rounded-lg text-muted hover:text-ink hover:bg-subtle transition-colors">
              <Instagram className="w-4 h-4" />
            </a>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-line flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-[11.5px] text-muted">
          <span>&copy; {currentYear} LifeOS. Built by Manthan.</span>
          <span>Personal · Business · Wealth</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
