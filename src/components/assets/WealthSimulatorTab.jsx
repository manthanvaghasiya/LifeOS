import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Line,
} from 'recharts';
import {
  Sparkles, Target, TrendingUp, SlidersHorizontal, CheckCircle2,
  RotateCcw, Loader2, Award, Zap,
} from 'lucide-react';
import API from '../../services/api';
import { formatCurrency } from '../../utils/helpers';
import { getHoldingMetrics } from './assetConstants';
import { useToast } from '../../context/ToastContext';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';
import { Haptics } from '../../utils/haptics';
import { Card, Badge, Button, KpiCard } from '../ui/ds';
import { CHART_GRID_PROPS } from '../ui/ds/chartTokens';

const MILESTONES = [
  { label: '₹5 Lakh', value: 500000 },
  { label: '₹10 Lakh', value: 1000000 },
  { label: '₹25 Lakh', value: 2500000 },
  { label: '₹50 Lakh', value: 5000000 },
  { label: '₹1 Crore', value: 10000000 },
  { label: '₹2 Crore', value: 20000000 },
];

const formatCompactINR = (val) => {
  const n = Number(val) || 0;
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(n >= 100000000 ? 0 : 1)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L`;
  if (n >= 1000) return `₹${Math.round(n / 1000)}k`;
  return `₹${Math.round(n)}`;
};

// Exact month-by-month compounding projection (no fake estimates)
const simulateProjection = ({
  startingWealth,
  monthlySip,
  extraMonthlySave,
  annualStepUpPct,
  annualReturnPct,
  years,
  oneTimeOutflow = 0,
}) => {
  const monthlyRate = (annualReturnPct / 100) / 12;
  const startYear = new Date().getFullYear();
  const startMonth = new Date().getMonth();
  let balance = Math.max(0, startingWealth - oneTimeOutflow);
  let totalInvested = Math.max(0, startingWealth - oneTimeOutflow);
  let currentSip = Math.max(0, monthlySip);
  const currentExtra = Math.max(0, extraMonthlySave);

  const points = [
    {
      year: `${startYear}`,
      yearIdx: 0,
      balance: Math.round(balance),
      invested: Math.round(totalInvested),
      gain: 0,
    },
  ];
  const milestoneHits = {};

  for (const m of MILESTONES) {
    if (balance >= m.value) milestoneHits[m.value] = 'Achieved';
  }

  const totalMonths = Math.max(12, Math.round(years * 12));
  for (let mIdx = 1; mIdx <= totalMonths; mIdx += 1) {
    if (mIdx > 1 && (mIdx - 1) % 12 === 0 && annualStepUpPct > 0) {
      currentSip *= 1 + annualStepUpPct / 100;
    }
    const contribution = currentSip + currentExtra;
    balance = balance * (1 + monthlyRate) + contribution;
    totalInvested += contribution;

    for (const ms of MILESTONES) {
      if (!milestoneHits[ms.value] && balance >= ms.value) {
        const hitDate = new Date(startYear, startMonth + mIdx, 1);
        milestoneHits[ms.value] = hitDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      }
    }

    if (mIdx % 12 === 0) {
      const y = mIdx / 12;
      points.push({
        year: `${startYear + y}`,
        yearIdx: y,
        balance: Math.round(balance),
        invested: Math.round(totalInvested),
        gain: Math.round(Math.max(0, balance - totalInvested)),
      });
    }
  }

  return {
    points,
    finalBalance: Math.round(balance),
    finalInvested: Math.round(totalInvested),
    finalGain: Math.round(Math.max(0, balance - totalInvested)),
    milestoneHits,
  };
};

const SliderControl = ({ label, valueDisplay, min, max, step, value, onChange, hint }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12.5px] font-semibold text-ink">{label}</span>
      <span className="num text-[13px] font-bold text-accent">{valueDisplay}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-2 rounded-full appearance-none cursor-pointer bg-subtle accent-[#5B67F1]"
    />
    {hint && <p className="text-[11px] text-ink-muted">{hint}</p>}
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-2xl bg-[#0F172A] text-white px-3.5 py-2.5 border border-white/15 shadow-xl text-[12px] space-y-1">
      <div className="font-bold text-white/90">Year {label}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-blue-300">What-If Corpus</span>
        <span className="num font-bold">{formatCurrency(row?.whatIf || 0)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-300">Current Pace</span>
        <span className="num font-semibold">{formatCurrency(row?.baseline || 0)}</span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-emerald-300">Total Invested</span>
        <span className="num font-semibold">{formatCurrency(row?.invested || 0)}</span>
      </div>
    </div>
  );
};

const WealthSimulatorTab = ({ assets = [], sips = [] }) => {
  const toast = useToast();
  const { blurCls } = usePrivacyBlur();

  const [loadingSeed, setLoadingSeed] = useState(true);
  const [liveSeed, setLiveSeed] = useState({
    liquidCash: 0,
    portfolioValue: 0,
    activeSipMonthly: 2000,
    avgMonthlyIncome: 0,
    avgMonthlyExpense: 0,
    flatRemaining: 0,
  });

  // Scenario Sliders
  const [monthlySip, setMonthlySip] = useState(2000);
  const [extraMonthlySave, setExtraMonthlySave] = useState(5000);
  const [annualStepUpPct, setAnnualStepUpPct] = useState(10);
  const [annualReturnPct, setAnnualReturnPct] = useState(12);
  const [years, setYears] = useState(10);
  const [includeFlatGoal, setIncludeFlatGoal] = useState(false);
  const [lockingGoal, setLockingGoal] = useState(false);

  // Pull real live numbers once
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [txRes, projRes] = await Promise.all([
          API.get('/transactions').catch(() => ({ data: [] })),
          API.get('/projects').catch(() => ({ data: [] })),
        ]);
        if (!alive) return;

        const txns = Array.isArray(txRes.data) ? txRes.data : [];
        const projects = Array.isArray(projRes.data) ? projRes.data : [];
        const invSet = new Set(['Investment', 'SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto']);

        let liquid = 0;
        let flatPaid = 0;
        const incByMonth = {};
        const expByMonth = {};

        for (const t of txns) {
          const amt = Number(t.amount) || 0;
          if (t.projectId && t.type === 'expense') flatPaid += amt;
          if (!t.excludeFromBalance) {
            if (t.paymentMode === 'Bank' || t.paymentMode === 'Cash') {
              if (t.type === 'income') liquid += amt;
              else if (t.type === 'expense') liquid -= amt;
              else if (t.type === 'transfer' && t.transferTo !== 'Bank' && t.transferTo !== 'Cash') liquid -= amt;
            }
            if (t.type === 'transfer' && (t.transferTo === 'Bank' || t.transferTo === 'Cash') && t.paymentMode !== t.transferTo) {
              liquid += amt;
            }
          }
          const mk = String(t.date || '').slice(0, 7);
          if (!mk) continue;
          if (t.type === 'income') incByMonth[mk] = (incByMonth[mk] || 0) + amt;
          else if (t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !invSet.has(t.category)) {
            expByMonth[mk] = (expByMonth[mk] || 0) + amt;
          }
        }

        const pVal = assets.reduce((s, a) => s + (Number(getHoldingMetrics(a).currentValue) || 0), 0);
        const sipSum = sips
          .filter((s) => s.isActive !== false)
          .reduce((s, x) => s + (Number(x.amount) || 0), 0);

        const incVals = Object.values(incByMonth);
        const expVals = Object.values(expByMonth);
        const avgInc = incVals.length ? Math.round(incVals.reduce((a, b) => a + b, 0) / incVals.length) : 0;
        const avgExp = expVals.length ? Math.round(expVals.reduce((a, b) => a + b, 0) / expVals.length) : 0;
        const flatBudget = projects.reduce((s, p) => s + (Number(p.totalBudget) || 0), 0);
        const flatRem = Math.max(0, Math.round(flatBudget - flatPaid));

        setLiveSeed({
          liquidCash: Math.max(0, Math.round(liquid)),
          portfolioValue: Math.round(pVal),
          activeSipMonthly: sipSum > 0 ? Math.round(sipSum) : 2000,
          avgMonthlyIncome: avgInc,
          avgMonthlyExpense: avgExp,
          flatRemaining: flatRem,
        });

        if (sipSum > 0) setMonthlySip(Math.round(sipSum));
      } finally {
        if (alive) setLoadingSeed(false);
      }
    })();
    return () => { alive = false; };
  }, [assets, sips]);

  const startingWealth = liveSeed.liquidCash + liveSeed.portfolioValue;
  const oneTimeOutflow = includeFlatGoal ? liveSeed.flatRemaining : 0;

  const baseline = useMemo(
    () =>
      simulateProjection({
        startingWealth,
        monthlySip: liveSeed.activeSipMonthly,
        extraMonthlySave: 0,
        annualStepUpPct: 0,
        annualReturnPct: 10,
        years,
        oneTimeOutflow,
      }),
    [startingWealth, liveSeed.activeSipMonthly, years, oneTimeOutflow]
  );

  const scenario = useMemo(
    () =>
      simulateProjection({
        startingWealth,
        monthlySip,
        extraMonthlySave,
        annualStepUpPct,
        annualReturnPct,
        years,
        oneTimeOutflow,
      }),
    [startingWealth, monthlySip, extraMonthlySave, annualStepUpPct, annualReturnPct, years, oneTimeOutflow]
  );

  const chartData = useMemo(
    () =>
      scenario.points.map((pt, i) => ({
        year: pt.year,
        whatIf: pt.balance,
        invested: pt.invested,
        baseline: baseline.points[i]?.balance ?? pt.balance,
      })),
    [scenario.points, baseline.points]
  );

  const bonusVsBaseline = scenario.finalBalance - baseline.finalBalance;
  const multiple = scenario.finalInvested > 0 ? (scenario.finalBalance / scenario.finalInvested).toFixed(2) : '1.00';
  const targetYear = new Date().getFullYear() + years;

  const applyPreset = (id) => {
    Haptics.selection();
    const baseSip = Math.max(500, liveSeed.activeSipMonthly);
    if (id === 'current') {
      setMonthlySip(baseSip);
      setExtraMonthlySave(0);
      setAnnualStepUpPct(0);
      setAnnualReturnPct(10);
    } else if (id === 'booster') {
      setMonthlySip(baseSip + 3000);
      setExtraMonthlySave(2500);
      setAnnualStepUpPct(10);
      setAnnualReturnPct(12);
    } else if (id === 'aggressive') {
      setMonthlySip(Math.max(10000, baseSip * 3));
      setExtraMonthlySave(10000);
      setAnnualStepUpPct(15);
      setAnnualReturnPct(13);
    } else if (id === 'surge') {
      setMonthlySip(Math.max(15000, baseSip * 4));
      setExtraMonthlySave(15000);
      setAnnualStepUpPct(20);
      setAnnualReturnPct(14);
    }
  };

  const handleLockGoal = async () => {
    if (lockingGoal) return;
    setLockingGoal(true);
    try {
      const deadline = new Date(targetYear, 11, 31).toISOString();
      await API.post('/goals', {
        title: `Reach ${formatCompactINR(scenario.finalBalance)} Net Worth`,
        type: 'Long Term',
        lifeArea: 'Wealth & Finance',
        deadline,
        notes: `SIP ₹${monthlySip.toLocaleString('en-IN')}/mo (${annualStepUpPct}% step-up) + ₹${extraMonthlySave.toLocaleString('en-IN')}/mo extra @ ${annualReturnPct}% p.a.`,
      });
      Haptics.success();
      toast.success(`Locked ${formatCompactINR(scenario.finalBalance)} goal for ${targetYear}!`);
    } catch {
      toast.error('Could not save wealth goal.');
    } finally {
      setLockingGoal(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Top Seed Context + Presets */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-accent">
              <Sparkles className="w-3.5 h-3.5" /> What-If Wealth Simulator
            </div>
            <h3 className="text-[16.5px] font-bold text-ink mt-0.5">
              Seeded from your live LifeOS balance &amp; SIPs
            </h3>
            <p className={`text-[12px] text-ink-muted mt-0.5 num ${blurCls}`}>
              {loadingSeed
                ? 'Loading live balances...'
                : `Start: ${formatCurrency(startingWealth)} (Liquid ${formatCurrency(liveSeed.liquidCash)} + Portfolio ${formatCurrency(liveSeed.portfolioValue)}) · Active SIP ${formatCurrency(liveSeed.activeSipMonthly)}/mo`}
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'current', label: 'Current Pace' },
              { id: 'booster', label: 'SIP Booster' },
              { id: 'aggressive', label: 'Aggressive' },
              { id: 'surge', label: 'Income Surge' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="h-8 px-3 rounded-full bg-subtle hover:bg-accent-soft border border-line hover:border-accent/35 text-[12px] font-semibold text-ink hover:text-accent transition-colors tap-scale"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* 4 Headline KPI Results */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label={`Projected (${targetYear})`}
          value={<span className={blurCls}>{formatCompactINR(scenario.finalBalance)}</span>}
          icon={TrendingUp}
          iconTone="accent"
          sublabel={`${years}-year compounding`}
        />
        <KpiCard
          label="Wealth Gain"
          value={<span className={blurCls}>{formatCompactINR(scenario.finalGain)}</span>}
          icon={Zap}
          iconTone="positive"
          sublabel={`${multiple}× your money`}
        />
        <KpiCard
          label="Total Invested"
          value={<span className={blurCls}>{formatCompactINR(scenario.finalInvested)}</span>}
          icon={Target}
          iconTone="neutral"
          sublabel={`Avg @ ${annualReturnPct}% p.a.`}
        />
        <KpiCard
          label="vs Current Pace"
          value={
            <span className={blurCls}>
              {bonusVsBaseline >= 0 ? `+${formatCompactINR(bonusVsBaseline)}` : `−${formatCompactINR(Math.abs(bonusVsBaseline))}`}
            </span>
          }
          icon={Award}
          iconTone={bonusVsBaseline >= 0 ? 'positive' : 'warning'}
          sublabel={`Baseline ${formatCompactINR(baseline.finalBalance)}`}
        />
      </div>

      {/* Main Split: Interactive Sliders + Live Multi-Curve Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <Card padding="lg" className="lg:col-span-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-[14.5px] font-bold text-ink inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-accent" /> Adjust Your Plan
              </h4>
              <button
                type="button"
                onClick={() => applyPreset('current')}
                className="text-[11.5px] font-semibold text-ink-muted hover:text-ink inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>

            <SliderControl
              label="Monthly SIP"
              valueDisplay={<span className={blurCls}>{formatCurrency(monthlySip)}/mo</span>}
              min={500}
              max={50000}
              step={500}
              value={monthlySip}
              onChange={setMonthlySip}
            />

            <SliderControl
              label="Extra Monthly Savings"
              valueDisplay={<span className={blurCls}>{formatCurrency(extraMonthlySave)}/mo</span>}
              min={0}
              max={50000}
              step={500}
              value={extraMonthlySave}
              onChange={setExtraMonthlySave}
              hint="Cashflow surplus from cutting food/shopping or growing Webiox."
            />

            <SliderControl
              label="Yearly SIP Step-Up"
              valueDisplay={`${annualStepUpPct}% / yr`}
              min={0}
              max={25}
              step={1}
              value={annualStepUpPct}
              onChange={setAnnualStepUpPct}
              hint="Boost your SIP once every year as income rises."
            />

            <div className="grid grid-cols-2 gap-4">
              <SliderControl
                label="Return (p.a.)"
                valueDisplay={`${annualReturnPct}%`}
                min={6}
                max={18}
                step={0.5}
                value={annualReturnPct}
                onChange={setAnnualReturnPct}
              />
              <SliderControl
                label="Horizon"
                valueDisplay={`${years} yrs`}
                min={1}
                max={20}
                step={1}
                value={years}
                onChange={setYears}
              />
            </div>

            {liveSeed.flatRemaining > 0 && (
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-subtle/60 border border-line cursor-pointer">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-ink">Subtract remaining Flat budget</div>
                  <div className={`num text-[11px] text-ink-muted ${blurCls}`}>
                    Deducts {formatCurrency(liveSeed.flatRemaining)} one-time
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={includeFlatGoal}
                  onChange={(e) => setIncludeFlatGoal(e.target.checked)}
                  className="w-4 h-4 accent-[#5B67F1] shrink-0"
                />
              </label>
            )}
          </div>

          <Button
            leftIcon={lockingGoal ? Loader2 : Target}
            loading={lockingGoal}
            onClick={handleLockGoal}
            className="w-full"
          >
            Lock {formatCompactINR(scenario.finalBalance)} as {targetYear} Goal
          </Button>
        </Card>

        <Card padding="lg" className="lg:col-span-7 flex flex-col gap-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-[15px] font-bold text-ink">Compounding Trajectory</h4>
              <p className="text-[12px] text-ink-muted">What-If growth vs Current Pace vs Total Invested</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                <span className="w-2.5 h-2.5 rounded-full bg-[#5B67F1]" /> What-If
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                <span className="w-2.5 h-0.5 bg-slate-400" /> Current Pace
              </span>
              <span className="inline-flex items-center gap-1.5 text-ink-secondary">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" /> Invested
              </span>
            </div>
          </div>

          <div className="w-full h-[270px] sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="whatIfFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B67F1" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#5B67F1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="investedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...CHART_GRID_PROPS} />
                <XAxis
                  dataKey="year"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 500 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatCompactINR}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 500 }}
                  width={56}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="whatIf"
                  stroke="#5B67F1"
                  strokeWidth={2.6}
                  fill="url(#whatIfFill)"
                />
                <Area
                  type="monotone"
                  dataKey="invested"
                  stroke="#10B981"
                  strokeWidth={1.8}
                  fill="url(#investedFill)"
                />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  stroke="#94A3B8"
                  strokeWidth={1.8}
                  strokeDasharray="5 5"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Wealth Milestones Arrival Grid */}
          <div className="pt-2 border-t border-line space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Milestone Timeline (What-If)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {MILESTONES.map((m) => {
                const eta = scenario.milestoneHits[m.value];
                const reached = eta === 'Achieved';
                return (
                  <div
                    key={m.value}
                    className={`px-2.5 py-2 rounded-xl border text-center ${
                      reached
                        ? 'bg-emerald-500/12 border-emerald-500/30'
                        : eta
                        ? 'bg-accent-soft/60 border-accent/25'
                        : 'bg-subtle/50 border-line opacity-65'
                    }`}
                  >
                    <div className="text-[12px] font-bold text-ink">{m.label}</div>
                    <div className={`num text-[10.5px] font-semibold mt-0.5 inline-flex items-center justify-center gap-0.5 ${
                      reached ? 'text-emerald-600 dark:text-emerald-300' : eta ? 'text-accent' : 'text-ink-muted'
                    }`}>
                      {reached && <CheckCircle2 className="w-3 h-3" />}
                      <span>{eta || `>${years}y`}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* Quick disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted px-1">
        <span>Pure monthly compounding math — returns vary with market risk. Not financial advice.</span>
        <Badge tone="neutral">Live seed + Exact formula</Badge>
      </div>
    </div>
  );
};

export default WealthSimulatorTab;
