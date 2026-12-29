import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, Layers, BookOpen, Smartphone } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import SignupForm from '../components/auth/SignupForm';
import { Card } from '../components/ui/ds';

const BENEFITS = [
  { icon: Layers, text: 'Unified personal & business cashflow ledger' },
  { icon: BookOpen, text: 'Dedicated Khata, budgets, IPOs & SIP schedules' },
  { icon: Smartphone, text: 'Laptop Web + native Capacitor Android sync' },
];

const Signup = () => {
  const { theme } = useTheme();
  const logoSrc = theme === 'dark' ? '/logo-white.webp' : '/logo.webp';

  return (
    <div className="min-h-[100dvh] w-full bg-canvas text-ink grid grid-cols-1 lg:grid-cols-2">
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
              Get Started
            </p>
            <h1 className="text-[38px] xl:text-[44px] font-bold tracking-[-0.03em] leading-[1.08] text-ink">
              Build your personal operating system.
            </h1>
            <p className="text-[14.5px] text-ink-secondary leading-relaxed">
              Replace scattered spreadsheets and apps with one calm, connected workspace built for execution.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-elevated space-y-3.5">
            {BENEFITS.map(({ icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[10px] bg-accent-soft text-accent flex items-center justify-center shrink-0">
                  {React.createElement(icon, { className: 'w-4 h-4' })}
                </div>
                <span className="text-[13.5px] font-medium text-ink">{text}</span>
              </div>
            ))}
            <div className="pt-3 border-t border-line flex items-center gap-2 text-[12px] text-positive font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Full JSON backup &amp; export anytime</span>
            </div>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 text-[12px] text-ink-muted relative z-10">
          <ShieldCheck className="w-4 h-4 text-positive" />
          <span>Your data stays yours — zero ads, zero lock-in</span>
        </div>
      </div>

      {/* Right: Optically Centered Crisp Sign Up Form */}
      <div className="flex flex-col justify-center items-center px-5 py-8 sm:p-12 pt-safe pb-safe overflow-y-auto">
        <div className="w-full max-w-[400px] space-y-6">
          <Link to="/" className="lg:hidden inline-flex flex-col items-center gap-2 justify-center w-full">
            <img src={logoSrc} alt="LifeOS" className="w-11 h-11 object-contain" />
            <span className="text-[20px] font-bold tracking-[-0.025em] text-ink">LifeOS</span>
          </Link>

          <div className="space-y-1 text-center lg:text-left">
            <h2 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Create account</h2>
            <p className="text-[13.5px] text-ink-secondary">
              Start organizing your life and business for free.
            </p>
          </div>

          <Card padding="lg" className="shadow-elevated">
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
};

export default Signup;
