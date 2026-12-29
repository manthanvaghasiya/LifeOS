import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const FinalCTA = () => (
  <section className="py-20 lg:py-24 px-5 sm:px-6 lg:px-8 border-t border-line bg-surface/60">
    <div className="max-w-3xl mx-auto text-center">
      <h2 className="text-[30px] sm:text-[42px] md:text-[52px] font-bold text-ink tracking-[-0.03em] leading-[1.08] md:leading-[1.06] mb-5">
        Stop juggling apps.
        <br />
        <span className="text-accent">Start executing.</span>
      </h2>

      <p className="text-[16px] text-ink-secondary mb-9 max-w-lg mx-auto leading-relaxed">
        Bring your finances, Khata, investments, routines, and habits into one clean operating system.
      </p>

      <Link
        to="/signup"
        className="group inline-flex items-center gap-2 h-12 px-8 rounded-xl bg-accent hover:bg-accent-hover text-white font-semibold text-[15px] shadow-[0_10px_24px_rgba(37,99,235,0.25)] transition-all active:scale-[0.98]"
      >
        <span>Create Free Account</span>
        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
      </Link>

      <p className="mt-5 text-[12.5px] text-ink-muted">
        No credit card required · 2-minute setup · Full JSON export anytime
      </p>
    </div>
  </section>
);

export default FinalCTA;
