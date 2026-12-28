import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import SignupForm from '../components/auth/SignupForm';
import { Card } from '../components/ui/ds';

const BENEFITS = [
  'Unified personal & business cashflow ledger',
  'Native Capacitor Android & Laptop Web sync',
  'Full JSON backup & offline capture queue',
];

const Signup = () => (
  <div className="min-h-[100dvh] w-full bg-canvas text-ink grid grid-cols-1 lg:grid-cols-12">
    {/* Left: Minimal Brand Showcase (Desktop) */}
    <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-12 xl:p-16 bg-surface border-r border-line">
      <Link to="/" className="inline-flex items-center gap-2.5 w-fit">
        <img src="/logo.webp" alt="LifeOS" className="w-8 h-8 rounded-lg object-cover" />
        <span className="text-[18px] font-semibold tracking-[-0.025em] text-ink">LifeOS</span>
      </Link>

      <div className="max-w-md space-y-8">
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">
            Get Started
          </p>
          <h1 className="text-[36px] xl:text-[42px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            Build your personal operating system.
          </h1>
          <p className="text-[14.5px] text-ink-secondary leading-relaxed">
            Set up your workspace in under two minutes and replace scattered spreadsheets and notes with one calm command center.
          </p>
        </div>

        <ul className="space-y-3">
          {BENEFITS.map((item) => (
            <li key={item} className="flex items-center gap-2.5 text-[13.5px] text-ink-secondary">
              <CheckCircle2 className="w-4 h-4 text-positive shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="inline-flex items-center gap-2 text-[12px] text-ink-muted">
        <ShieldCheck className="w-4 h-4 text-positive" />
        <span>Your data stays yours — export anytime</span>
      </div>
    </div>

    {/* Right: Ultra-crisp Sign Up Form */}
    <div className="lg:col-span-6 flex flex-col justify-center items-center px-5 py-10 sm:p-12 pt-safe pb-safe">
      <div className="w-full max-w-[420px] space-y-6">
        <Link to="/" className="lg:hidden inline-flex items-center gap-2.5 justify-center w-full">
          <img src="/logo.webp" alt="LifeOS" className="w-8 h-8 rounded-lg object-cover" />
          <span className="text-[18px] font-semibold tracking-[-0.025em] text-ink">LifeOS</span>
        </Link>

        <div className="space-y-1 text-center lg:text-left">
          <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">Create account</h2>
          <p className="text-[13.5px] text-ink-secondary">
            Start organizing your life and business for free.
          </p>
        </div>

        <Card padding="lg">
          <SignupForm />
        </Card>

        <p className="text-center text-[13px] text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  </div>
);

export default Signup;
