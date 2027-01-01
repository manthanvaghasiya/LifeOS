import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import PublicNavbar from '../components/landing/PublicNavbar';
import PublicFooter from '../components/landing/PublicFooter';
import { Check, X, ChevronDown } from 'lucide-react';

const plans = [
  {
    name: 'Free',
    description: 'For getting started',
    price: '₹0',
    period: '/month',
    cta: 'Get Started',
    ctaLink: '/signup',
    popular: false,
    features: [
      { name: 'Up to 50 transactions/month', included: true },
      { name: '3 active goals', included: true },
      { name: 'Basic habit tracking', included: true },
      { name: 'Standard XP system', included: true },
      { name: 'Basic analytics', included: true },
      { name: 'AI Quick-Capture', included: false },
      { name: 'Portfolio & IPO Cockpit', included: false },
      { name: 'Priority support', included: false },
    ],
  },
  {
    name: 'Pro',
    description: 'For power users',
    price: '₹299',
    period: '/month',
    cta: 'Start Free Trial',
    ctaLink: '/signup',
    popular: true,
    features: [
      { name: 'Unlimited transactions & Khata', included: true },
      { name: 'Unlimited goals & routines', included: true },
      { name: 'Advanced habit matrix & analytics', included: true },
      { name: 'Daily XP & streak system', included: true },
      { name: 'Weekly digest & CSV/PDF reports', included: true },
      { name: 'AI Quick-Capture (EN/HI/GU)', included: true },
      { name: 'Portfolio, SIPs & IPO Cockpit', included: true },
      { name: 'Priority support', included: true },
    ],
  },
];

const comparisonRows = [
  { feature: 'Transactions', free: '50/month', pro: 'Unlimited' },
  { feature: 'Goals & Routines', free: '3 active', pro: 'Unlimited' },
  { feature: 'Habit Tracking', free: 'Basic', pro: 'Matrix & Analytics' },
  { feature: 'XP System', free: 'Standard', pro: 'Full progression' },
  { feature: 'Reports', free: 'Basic', pro: 'CSV / PDF Digest' },
  { feature: 'AI Quick-Capture', free: '—', pro: '✓' },
  { feature: 'Investments & IPOs', free: '—', pro: '✓' },
  { feature: 'JSON Backup', free: 'Manual', pro: 'Full Restore' },
];

const faqs = [
  {
    q: 'Can I get a refund if I change my mind?',
    a: 'Yes. If you are not satisfied within the first 14 days of your Pro subscription, contact us for a full refund.',
  },
  {
    q: 'How secure is my financial data?',
    a: 'Your records are protected with encrypted authentication. We never store bank credentials, and you can export a full JSON backup anytime.',
  },
  {
    q: 'Can I cancel my subscription anytime?',
    a: 'Absolutely. Cancel anytime from Settings and your existing data remains preserved on the Free plan.',
  },
  {
    q: 'Does it work on Android too?',
    a: 'Yes — LifeOS ships with a native Capacitor Android app that syncs seamlessly with your desktop workspace.',
  },
];

const Pricing = () => {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink transition-colors duration-200">
      <PublicNavbar />

      <main className="pt-32 pb-24 px-5 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent mb-3">
              Pricing
            </p>
            <h1 className="text-[36px] sm:text-[42px] md:text-[58px] font-bold tracking-[-0.03em] leading-[1.06] mb-4">
              Invest in <span className="text-ink-muted">yourself.</span>
            </h1>
            <p className="text-[16px] text-ink-secondary">
              Simple, transparent pricing. No hidden fees.
            </p>
          </div>

          {/* Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto mb-24 items-stretch">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative rounded-3xl bg-surface p-8 flex flex-col border ${
                  plan.popular
                    ? 'border-accent shadow-elevated ring-1 ring-accent/20'
                    : 'border-line shadow-card'
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-8 px-3 py-1 rounded-full bg-accent text-white text-[10.5px] font-semibold uppercase tracking-wider">
                    Most Popular
                  </span>
                )}

                <h3 className="text-[20px] font-bold text-ink">{plan.name}</h3>
                <p className="text-[13px] text-ink-secondary mt-0.5 mb-5">{plan.description}</p>

                <div className="flex items-baseline gap-1 mb-6">
                  <span className="num text-[44px] font-bold tracking-tight text-ink leading-none">{plan.price}</span>
                  <span className="text-[13.5px] text-ink-muted">{plan.period}</span>
                </div>

                <Link
                  to={plan.ctaLink}
                  className={`h-11 rounded-xl font-semibold text-[13.5px] inline-flex items-center justify-center transition-colors mb-7 ${
                    plan.popular
                      ? 'bg-accent hover:bg-accent-hover text-white'
                      : 'bg-ink text-surface hover:opacity-90'
                  }`}
                >
                  {plan.cta}
                </Link>

                <div className="h-px bg-line mb-6" />

                <ul className="space-y-3">
                  {plan.features.map((f) => (
                    <li key={f.name} className="flex items-start gap-2.5 text-[13.5px]">
                      {f.included ? (
                        <span className="mt-0.5 w-4 h-4 rounded-full bg-positive-soft text-positive inline-flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                      ) : (
                        <X className="w-4 h-4 text-ink-muted/50 shrink-0 mt-0.5" />
                      )}
                      <span className={f.included ? 'text-ink-secondary' : 'text-ink-muted/60 line-through'}>
                        {f.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Comparison Table */}
          <div className="max-w-4xl mx-auto mb-24">
            <h2 className="text-[28px] md:text-[36px] font-bold text-center mb-10 tracking-[-0.025em]">
              Compare plans
            </h2>
            <div className="bg-surface border border-line rounded-2xl overflow-hidden shadow-card">
              <div className="grid grid-cols-3 gap-2 sm:gap-4 px-4 sm:px-6 py-3.5 bg-subtle/60 border-b border-line text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <span>Feature</span>
                <span className="text-center">Free</span>
                <span className="text-center text-accent">Pro</span>
              </div>
              {comparisonRows.map((row, idx) => (
                <div
                  key={row.feature}
                  className={`grid grid-cols-3 gap-2 sm:gap-4 px-4 sm:px-6 py-3.5 text-[12.5px] sm:text-[13.5px] ${
                    idx < comparisonRows.length - 1 ? 'border-b border-line' : ''
                  }`}
                >
                  <span className="font-medium text-ink">{row.feature}</span>
                  <span className="num text-center text-ink-muted">{row.free}</span>
                  <span className="num text-center font-semibold text-ink">{row.pro}</span>
                </div>
              ))}
            </div>
          </div>

          {/* FAQ */}
          <div className="max-w-3xl mx-auto">
            <h2 className="text-[28px] md:text-[36px] font-bold text-center mb-10 tracking-[-0.025em]">
              Questions &amp; Answers
            </h2>
            <div className="space-y-2.5">
              {faqs.map((faq, idx) => {
                const open = openFaq === idx;
                return (
                  <div
                    key={faq.q}
                    className={`rounded-2xl border bg-surface overflow-hidden transition-colors ${
                      open ? 'border-accent/40' : 'border-line'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left hover:bg-subtle/40 transition-colors"
                    >
                      <span className="text-[14px] font-semibold text-ink">{faq.q}</span>
                      <ChevronDown className={`w-4 h-4 text-ink-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && (
                      <p className="px-6 pb-5 text-[13.5px] text-ink-secondary leading-relaxed">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
};

export default Pricing;
