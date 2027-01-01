import React from 'react';
import { Link } from 'react-router-dom';
import PublicNavbar from '../components/landing/PublicNavbar';
import PublicFooter from '../components/landing/PublicFooter';
import { ArrowRight, Github, Linkedin } from 'lucide-react';

const About = () => (
  <div className="min-h-[100dvh] bg-canvas text-ink transition-colors duration-200">
    <PublicNavbar />

    <main className="pt-32 pb-24 px-5 sm:px-6 lg:px-8">
      <header className="max-w-3xl mx-auto mb-16">
        <div className="inline-flex items-center px-3 py-1 rounded-full bg-accent-soft text-accent text-[11px] font-semibold uppercase tracking-wider mb-6">
          Our Story
        </div>

        <h1 className="text-[42px] md:text-[58px] font-bold tracking-[-0.03em] leading-[1.05] mb-6">
          Built to cure <span className="text-ink-muted">app fatigue.</span>
        </h1>

        <p className="text-[18px] text-ink-secondary leading-relaxed">
          We were tired of splitting personal finance, business khata, habits, goals, and investments across a dozen disconnected tools.
        </p>
      </header>

      <section className="max-w-3xl mx-auto space-y-14 mb-20">
        <div className="space-y-4 text-[15.5px] text-ink-secondary leading-relaxed">
          <p>
            One app for bank balances, another for client receivables, a notebook for habits, and spreadsheets for SIPs and IPOs. None of them shared context — and maintaining all of them felt like extra work.
          </p>
          <p>
            LifeOS brings them together into one calm, opinionated operating system designed for clarity, speed, and daily execution across both Laptop Web and Android.
          </p>
        </div>

        <div className="rounded-3xl bg-surface border border-line p-7 sm:p-8 shadow-card flex flex-col sm:flex-row items-start gap-6">
          <div className="w-16 h-16 rounded-2xl bg-accent text-white flex items-center justify-center shrink-0 font-bold text-[20px]">
            MV
          </div>
          <div className="space-y-2.5">
            <div>
              <h2 className="text-[18px] font-bold text-ink">Manthan Vaghasiya</h2>
              <p className="text-[13px] font-medium text-accent">Founder &amp; Builder</p>
            </div>
            <p className="text-[13.5px] text-ink-secondary leading-relaxed max-w-md">
              Full-stack developer from Surat, India. Focused on building fast, quiet software that helps individuals and small builders stay on top of money, routines, and long-term goals.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center justify-center transition-colors"
                aria-label="GitHub"
              >
                <Github className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle inline-flex items-center justify-center transition-colors"
                aria-label="LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-3xl mx-auto text-center pt-12 border-t border-line">
        <p className="text-[24px] md:text-[30px] font-bold tracking-tight mb-5 text-ink">
          Ready to organize your daily system?
        </p>
        <Link
          to="/signup"
          className="group inline-flex items-center gap-2 h-11 px-7 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-[14px] transition-colors"
        >
          Get Started Free
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </section>
    </main>

    <PublicFooter />
  </div>
);

export default About;
