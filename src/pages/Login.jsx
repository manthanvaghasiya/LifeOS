import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Wallet, CalendarCheck, TrendingUp } from 'lucide-react';
import LoginForm from '../components/auth/LoginForm';
import { Card } from '../components/ui/ds';

const HIGHLIGHTS = [
  { icon: Wallet, title: 'Finance & Business Khata', desc: 'Bank-wise ledger, budgets, and party settlements.' },
  { icon: TrendingUp, title: 'Investments & IPOs', desc: 'Holdings, SIP schedules, metals, and mandate locks.' },
  { icon: CalendarCheck, title: 'Routines, Habits & Focus', desc: 'Daily execution timelines and weekly review digests.' },
];

const Login = () => (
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
            Personal &amp; Business OS
          </p>
          <h1 className="text-[36px] xl:text-[42px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            Calm clarity for every part of your day.
          </h1>
          <p className="text-[14.5px] text-ink-secondary leading-relaxed">
            Sign in to continue tracking finances, business khata, routines, habits, and investments in one quiet workspace.
          </p>
        </div>

        <div className="space-y-4">
          {HIGHLIGHTS.map(({ icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-accent-soft text-accent flex items-center justify-center shrink-0">
                {React.createElement(icon, { className: 'w-4 h-4' })}
              </div>
              <div>
                <div className="text-[13.5px] font-semibold text-ink">{title}</div>
                <div className="text-[12.5px] text-ink-secondary">{desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="inline-flex items-center gap-2 text-[12px] text-ink-muted">
        <ShieldCheck className="w-4 h-4 text-positive" />
        <span>Private, encrypted authentication</span>
      </div>
    </div>

    {/* Right: Ultra-crisp Sign In Form */}
    <div className="lg:col-span-6 flex flex-col justify-center items-center px-5 py-10 sm:p-12 pt-safe pb-safe">
      <div className="w-full max-w-[400px] space-y-6">
        <Link to="/" className="lg:hidden inline-flex items-center gap-2.5 justify-center w-full">
          <img src="/logo.webp" alt="LifeOS" className="w-8 h-8 rounded-lg object-cover" />
          <span className="text-[18px] font-semibold tracking-[-0.025em] text-ink">LifeOS</span>
        </Link>

        <div className="space-y-1 text-center lg:text-left">
          <h2 className="text-[24px] font-semibold tracking-[-0.025em] text-ink">Sign in</h2>
          <p className="text-[13.5px] text-ink-secondary">
            Enter your account credentials to continue.
          </p>
        </div>

        <Card padding="lg">
          <LoginForm />
        </Card>

        <p className="text-center text-[13px] text-ink-secondary">
          New to LifeOS?{' '}
          <Link to="/signup" className="font-semibold text-accent hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  </div>
);

export default Login;
