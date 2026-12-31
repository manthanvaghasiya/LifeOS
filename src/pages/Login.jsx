import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Wallet, Flame, TrendingUp, CheckCircle2, ArrowLeft, LayoutGrid } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useKeyboardViewport } from '../hooks/useKeyboardViewport';
import { Haptics } from '../utils/haptics';
import LoginForm from '../components/auth/LoginForm';
import { Card } from '../components/ui/ds';

const Login = () => {
  const { theme } = useTheme();
  const { isKeyboardOpen } = useKeyboardViewport();
  const logoSrc = theme === 'dark' ? '/logo-white.webp' : '/logo.webp';

  return (
    <>
      {/* Flagship Flutter Mobile Login (< 768px) */}
      <div className="md:hidden min-h-[100dvh] w-full bg-[#F5F6FA] dark:bg-[#0F1423] text-ink flex flex-col justify-between px-5 pt-safe pb-safe overflow-y-auto">
        <div className="flex items-center justify-between pt-2">
          <Link
            to="/"
            onClick={() => Haptics.light()}
            aria-label="Back"
            className="w-10 h-10 rounded-full bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] inline-flex items-center justify-center text-[#1A2138] dark:text-white shadow-xs tap-scale"
          >
            <ArrowLeft className="w-[18px] h-[18px]" />
          </Link>
          <div className="w-11 h-11 rounded-[14px] bg-gradient-to-br from-[#5B67F1] to-[#7579F7] text-white inline-flex items-center justify-center shadow-[0_10px_22px_-6px_rgba(91,103,241,0.46)]">
            <LayoutGrid className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div className="w-10" aria-hidden="true" />
        </div>

        <div className={`w-full max-w-[420px] mx-auto my-auto transition-[padding] duration-150 ${isKeyboardOpen ? 'py-4' : 'py-8'} space-y-5`}>
          <div className="text-center space-y-1.5">
            <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-[#1A2138] dark:text-white">
              Welcome back
            </h1>
            <p className="text-[13.5px] text-[#6B7280] dark:text-[#9CA3B8]">
              Sign in to continue to your LifeOS workspace.
            </p>
          </div>

          <div className="rounded-[28px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-6 shadow-[0_12px_34px_-10px_rgba(26,33,56,0.08)]">
            <LoginForm mobileNative />
          </div>
        </div>

        {!isKeyboardOpen && (
          <p className="text-center text-[13px] text-[#6B7280] dark:text-[#9CA3B8] pb-4">
            Don&apos;t have an account?{' '}
            <Link to="/signup" onClick={() => Haptics.light()} className="font-bold text-[#5B67F1] dark:text-[#8189FA]">
              Sign Up
            </Link>
          </p>
        )}
      </div>

      {/* Existing Desktop & Tablet Split-Screen Login (md+ — untouched) */}
      <div className="hidden md:grid min-h-[100dvh] w-full bg-canvas text-ink grid-cols-1 lg:grid-cols-2">
      {/* Left: Minimal Brand Showcase + Subtle Architectural Dot Grid (Desktop 50/50) */}
      <div
        className="hidden lg:flex flex-col justify-between p-12 xl:p-16 bg-surface border-r border-line relative overflow-hidden"
        style={{
          backgroundImage: 'radial-gradient(var(--border-subtle) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <Link to="/" className="inline-flex items-center gap-2.5 w-fit relative z-10">
          <img src={logoSrc} alt="LifeOS" className="w-8 h-8 object-contain" />
          <span className="text-[18px] font-semibold tracking-[-0.025em] text-ink">LifeOS</span>
        </Link>

        <div className="max-w-md space-y-8 relative z-10">
          <div className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
              Personal &amp; Business OS
            </p>
            <h1 className="text-[38px] xl:text-[44px] font-bold tracking-[-0.03em] leading-[1.08] text-ink">
              Calm clarity for every part of your day.
            </h1>
            <p className="text-[14.5px] text-ink-secondary leading-relaxed">
              Finance, business khata, routines, habits, and Indian investments — unified in one quiet command center.
            </p>
          </div>

          {/* Stylized Architectural Preview Card */}
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-elevated space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Snapshot Preview
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-positive">
                <CheckCircle2 className="w-3.5 h-3.5" /> Synced
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-subtle/75 border border-line/70">
                <Wallet className="w-4 h-4 text-accent mb-2" />
                <div className="num text-[15px] font-bold text-ink">₹47.2k</div>
                <div className="text-[10.5px] text-ink-muted">Net Cashflow</div>
              </div>
              <div className="p-3 rounded-xl bg-subtle/75 border border-line/70">
                <TrendingUp className="w-4 h-4 text-positive mb-2" />
                <div className="num text-[15px] font-bold text-ink">+14.2%</div>
                <div className="text-[10.5px] text-ink-muted">Portfolio</div>
              </div>
              <div className="p-3 rounded-xl bg-subtle/75 border border-line/70">
                <Flame className="w-4 h-4 text-warning mb-2" />
                <div className="num text-[15px] font-bold text-ink">18 days</div>
                <div className="text-[10.5px] text-ink-muted">Best Streak</div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="flex justify-between text-[11px] font-medium text-ink-secondary">
                <span>Daily Routine</span>
                <span className="num text-accent">8 / 10 blocks</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-subtle overflow-hidden">
                <div className="h-full w-4/5 rounded-full bg-accent" />
              </div>
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 text-[12px] text-ink-muted relative z-10">
          <ShieldCheck className="w-4 h-4 text-positive" />
          <span>Private, encrypted authentication</span>
        </div>
      </div>

      {/* Right: Optically Centered Crisp Sign In Form */}
      <div className="flex flex-col justify-center items-center px-5 py-8 sm:p-12 pt-safe pb-safe overflow-y-auto">
        <div className="w-full max-w-[400px] space-y-6">
          <Link to="/" className="lg:hidden inline-flex flex-col items-center gap-2 justify-center w-full">
            <img src={logoSrc} alt="LifeOS" className="w-11 h-11 object-contain" />
            <span className="text-[20px] font-bold tracking-[-0.025em] text-ink">LifeOS</span>
          </Link>

          <div className="space-y-1 text-center lg:text-left">
            <h2 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Welcome back</h2>
            <p className="text-[13.5px] text-ink-secondary">
              Enter your credentials to open your workspace.
            </p>
          </div>

          <Card padding="lg" className="shadow-elevated">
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
    </>
  );
};

export default Login;
