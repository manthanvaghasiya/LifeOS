import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp, Flame, Zap, CheckCircle2, Wallet } from 'lucide-react';

const SPARK = [42, 58, 50, 71, 64, 83, 96];

const HeroSection = () => (
  <section
    className="relative pt-24 pb-14 sm:pt-28 sm:pb-20 lg:pt-36 lg:pb-24 px-5 sm:px-6 lg:px-8 overflow-hidden"
    style={{
      backgroundImage: 'radial-gradient(var(--border-subtle) 1px, transparent 1px)',
      backgroundSize: '28px 28px',
    }}
  >
    {/* Subtle gradient mask fading dots cleanly at edges */}
    <div
      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-canvas/40 via-transparent to-canvas"
      aria-hidden="true"
    />

    <div className="max-w-5xl mx-auto w-full relative z-10">
      {/* Eyebrow */}
      <div className="flex justify-center mb-7">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-line shadow-xs">
          <span className="relative flex h-1.5 w-1.5">
            <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-positive opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-positive" />
          </span>
          <span className="text-[12px] font-medium text-ink-secondary">
            Personal &amp; Business Command Center · Free to start
          </span>
        </div>
      </div>

      {/* Editorial Display Headline */}
      <div className="text-center mb-9">
        <h1 className="text-[36px] sm:text-[58px] lg:text-[72px] font-bold tracking-[-0.04em] leading-[1.04] lg:leading-[1.02] text-ink mb-5 lg:mb-6">
          Your life &amp; wealth,
          <br />
          <span className="text-accent">calmly organized.</span>
        </h1>

        <p className="text-[16px] sm:text-[18px] text-ink-secondary max-w-xl mx-auto leading-relaxed">
          Finance, Business Khata, Indian investments, routines, and habits — unified in one fast workspace across Web and Android.
        </p>
      </div>

      {/* Dual High-Contrast CTAs */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-16">
        <Link
          to="/signup"
          className="group w-full sm:w-auto h-12 px-7 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-[14.5px] shadow-[0_10px_24px_rgba(37,99,235,0.25)] transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2"
        >
          <span>Start Free</span>
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
        </Link>

        <a
          href="#features"
          className="w-full sm:w-auto h-12 px-7 rounded-xl bg-surface hover:bg-subtle border border-line text-ink font-semibold text-[14.5px] transition-colors inline-flex items-center justify-center gap-2"
        >
          <span>Explore Modules</span>
        </a>
      </div>

      {/* Crisp Desktop Product Showcase Frame */}
      <div className="relative max-w-4xl mx-auto">
        <div className="rounded-3xl bg-surface border border-line p-5 lg:p-6 shadow-elevated">
          {/* Browser Chrome */}
          <div className="flex items-center gap-2 mb-5 pb-4 border-b border-line">
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-negative/60" />
              <span className="w-2.5 h-2.5 rounded-full bg-warning/60" />
              <span className="w-2.5 h-2.5 rounded-full bg-positive/60" />
            </div>
            <div className="flex-1 text-center">
              <span className="num text-[11.5px] text-ink-muted font-medium px-3 py-1 rounded-md bg-subtle border border-line/60">
                app.lifeos.in / dashboard
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-positive">
              <CheckCircle2 className="w-3.5 h-3.5" /> Live Sync
            </span>
          </div>

          {/* 3 Mini Bento Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-subtle/60 border border-line p-5 space-y-3 hover:border-accent/35 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Saved this month</span>
                <Wallet className="w-4 h-4 text-accent" />
              </div>
              <p className="num text-[26px] font-bold text-ink leading-none">₹47,250</p>
              <div className="flex items-end gap-1.5 h-10">
                {SPARK.map((h, i) => (
                  <div key={i} className="flex-1 rounded-sm bg-accent/15 flex items-end overflow-hidden h-full">
                    <div className="w-full rounded-sm bg-accent" style={{ height: `${h}%` }} />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-subtle/60 border border-line p-5 space-y-3 hover:border-positive/35 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Habits Streak</span>
                <Flame className="w-4 h-4 text-warning" />
              </div>
              <p className="num text-[26px] font-bold text-ink leading-none">18 days</p>
              <div className="flex gap-1.5 pt-2">
                {Array.from({ length: 7 }, (_, i) => (
                  <div
                    key={i}
                    className={`flex-1 h-7 rounded-md ${
                      i < 6 ? 'bg-positive' : 'bg-surface border border-line'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-subtle/60 border border-line p-5 space-y-3 hover:border-accent/35 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">Portfolio &amp; XP</span>
                <TrendingUp className="w-4 h-4 text-positive" />
              </div>
              <div className="flex items-baseline gap-2">
                <p className="num text-[26px] font-bold text-ink leading-none">Level 12</p>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-positive">
                  <Zap className="w-3 h-3" /> +14.2%
                </span>
              </div>
              <div className="space-y-1.5 pt-2">
                <div className="w-full h-2 bg-surface border border-line/60 rounded-full overflow-hidden">
                  <div className="h-full bg-accent rounded-full" style={{ width: '78%' }} />
                </div>
                <p className="num text-[11px] text-ink-muted font-medium">7,800 / 10,000 XP to Level 13</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default HeroSection;
