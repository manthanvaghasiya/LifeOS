import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ChevronDown, Check, Sparkles, TrendingUp, Wallet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Haptics } from '../../utils/haptics';
import { formatCurrency } from '../../utils/helpers';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import HeadlineScoreCard from './HeadlineScoreCard';
import HabitHeatmapCard from './HabitHeatmapCard';
import MonthlyFinanceCard from './MonthlyFinanceCard';
import ReflectionNotesCard from './ReflectionNotesCard';

const MotionSpan = motion.span;

const DONUT_COLORS = ['#5B67F1', '#34D399', '#FB923C', '#F472B6', '#A78BFA'];

const ANALYTICS_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'finance', label: 'Finance' },
];

const PERIOD_OPTIONS = [
  { offset: 0, label: 'This Week' },
  { offset: -1, label: 'Last Week' },
  { offset: -2, label: '2 Weeks Ago' },
  { offset: -3, label: '3 Weeks Ago' },
];

const NavyAreaTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  return (
    <div className="rounded-[14px] bg-[#1A2138] text-white px-3 py-2 shadow-[0_12px_28px_-6px_rgba(26,33,56,0.45)] border border-white/10">
      <div className="text-[10.5px] font-medium text-white/65 mb-0.5">{label}</div>
      <div className="num text-[14px] font-bold leading-tight">{pt?.rate ?? 0}% done</div>
      {pt && (
        <div className="num text-[10.5px] text-white/75 mt-0.5">
          {pt.doneCount} / {pt.totalTarget} items
        </div>
      )}
    </div>
  );
};

const NavyDonutTooltip = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0]?.payload;
  return (
    <div className="rounded-[12px] bg-[#1A2138] text-white px-3 py-2 shadow-[0_10px_24px_-6px_rgba(26,33,56,0.45)] border border-white/10">
      <div className="text-[11px] font-semibold">{entry?.name}</div>
      <div className="num text-[12.5px] font-bold text-white/90 mt-0.5">
        {entry?.pct}%{entry?.valueLabel ? ` · ${entry.valueLabel}` : ''}
      </div>
    </div>
  );
};

const MobileAnalyticsView = ({
  weekOffset,
  setWeekOffset,
  weekRangeLabel,
  weeklyMetrics,
  previousWeeklyMetrics,
  dailyRoutinesCount,
  habits,
  reportMonth,
  setReportMonth,
  monthlyReport,
  onExportCsv,
  onPrintPdf,
  weekStartKey,
  leads,
  todayKey,
  onStageChange,
  onDeleteLead,
  onOpenWrapped,
}) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [periodSheetOpen, setPeriodSheetOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const selectedPeriodLabel =
    PERIOD_OPTIONS.find((o) => o.offset === weekOffset)?.label || weekRangeLabel;

  // Build honest daily completion percentage curve from weeklyMetrics.chartData
  const areaData = useMemo(() => {
    const totalTarget = Math.max(dailyRoutinesCount + habits.length, 0);
    return (weeklyMetrics.chartData || []).map((d) => {
      const doneCount = (Number(d.Routine) || 0) + (Number(d.Habits) || 0);
      const rate = totalTarget > 0 ? Math.min(100, Math.round((doneCount / totalTarget) * 100)) : 0;
      return {
        name: d.name,
        rate,
        doneCount,
        totalTarget,
      };
    });
  }, [weeklyMetrics.chartData, dailyRoutinesCount, habits.length]);

  // Real Category Breakdown donut: prefer monthly spending categories when present,
  // otherwise fall back to honest activity mix from the selected week
  const { donutData, donutTitle, donutSubtitle } = useMemo(() => {
    const cats = monthlyReport.topCategories || [];
    if (cats.length > 0) {
      const top5 = cats.slice(0, 4);
      const restSum = cats.slice(4).reduce((s, c) => s + (Number(c.amount) || 0), 0);
      const merged = restSum > 0 ? [...top5, { name: 'Others', amount: restSum }] : top5;
      const total = merged.reduce((s, c) => s + (Number(c.amount) || 0), 0) || 1;
      return {
        donutTitle: 'Category Breakdown',
        donutSubtitle: reportMonth,
        donutData: merged.map((c, idx) => ({
          name: c.name,
          value: Number(c.amount) || 0,
          pct: Math.round(((Number(c.amount) || 0) / total) * 100),
          color: DONUT_COLORS[idx % DONUT_COLORS.length],
          valueLabel: formatCurrency(c.amount),
        })),
      };
    }

    const rSum = (weeklyMetrics.chartData || []).reduce((s, d) => s + (Number(d.Routine) || 0), 0);
    const hSum = (weeklyMetrics.chartData || []).reduce((s, d) => s + (Number(d.Habits) || 0), 0);
    const lSum = Number(weeklyMetrics.leadsContacted) || 0;
    const pSum = Number(weeklyMetrics.proposalsSent) || 0;
    const raw = [
      { name: 'Routines', value: rSum },
      { name: 'Habits', value: hSum },
      { name: 'Leads', value: lSum },
      { name: 'Proposals', value: pSum },
    ].filter((x) => x.value > 0);
    const total = raw.reduce((s, x) => s + x.value, 0) || 1;
    return {
      donutTitle: 'Activity Breakdown',
      donutSubtitle: selectedPeriodLabel,
      donutData: raw.map((x, idx) => ({
        ...x,
        pct: Math.round((x.value / total) * 100),
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        valueLabel: `${x.value} logged`,
      })),
    };
  }, [monthlyReport.topCategories, reportMonth, weeklyMetrics, selectedPeriodLabel]);

  const handleBack = () => {
    Haptics.light();
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };

  const scoreDelta =
    previousWeeklyMetrics && typeof previousWeeklyMetrics.overallScore === 'number'
      ? weeklyMetrics.overallScore - previousWeeklyMetrics.overallScore
      : null;

  return (
    <div className="md:hidden min-h-[100dvh] bg-[#F5F6FA] dark:bg-[#0F1423] px-4 pb-28 space-y-4 animate-fade-in">
      {/* Sticky Native Analytics Top Bar */}
      <div
        className={`sticky top-0 z-30 -mx-4 px-4 pb-2.5 flex items-center justify-between gap-3 transition-[background-color,border-color,box-shadow] duration-200 ${
          scrolled
            ? 'bg-[#F5F6FA]/88 dark:bg-[#0F1423]/88 backdrop-blur-2xl border-b border-[#0B0F19]/[0.06] dark:border-white/[0.08] shadow-[0_10px_24px_-16px_rgba(11,15,25,0.2)]'
            : 'bg-[#F5F6FA] dark:bg-[#0F1423] border-b border-transparent'
        }`}
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="w-10 h-10 -ml-2 rounded-full inline-flex items-center justify-center text-[#1A2138] dark:text-white hover:bg-black/5 dark:hover:bg-white/10 tap-scale shrink-0"
          >
            <ArrowLeft className="w-[21px] h-[21px]" strokeWidth={2.2} />
          </button>
          <h1 className="text-[21px] font-extrabold tracking-[-0.025em] text-[#1A2138] dark:text-white truncate">
            Analytics
          </h1>
        </div>

        <button
          type="button"
          onClick={() => { Haptics.selection(); setPeriodSheetOpen(true); }}
          className="h-9 px-3.5 rounded-full bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] m-card-shadow inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1A2138] dark:text-white shrink-0 tap-scale"
        >
          <span>{selectedPeriodLabel}</span>
          <ChevronDown className="w-3.5 h-3.5 text-ink-muted" strokeWidth={2.4} />
        </button>
      </div>

      {/* Spotify-Wrapped Story Deck Launcher */}
      {onOpenWrapped && (
        <button
          type="button"
          onClick={() => { Haptics.medium(); onOpenWrapped(); }}
          className="w-full rounded-[22px] bg-gradient-to-r from-[#312E81] via-[#5B67F1] to-[#EC4899] text-white px-4 py-3.5 flex items-center justify-between gap-3 shadow-[0_14px_30px_-12px_rgba(91,103,241,0.55)] tap-scale"
        >
          <div className="flex items-center gap-3 text-left min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-white/20 border border-white/25 inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[14px] font-bold leading-tight">LifeOS Wrapped</div>
              <div className="text-[11.5px] text-white/80 truncate">8 swipeable story cards + shareable PNG</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold shrink-0">Play</span>
        </button>
      )}

      {/* Segmented Pill Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        {ANALYTICS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => { Haptics.selection(); setActiveTab(tab.id); }}
              className={`relative h-9 px-4 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors tap-scale ${
                active
                  ? 'text-white'
                  : 'text-[#6B7280] dark:text-ink-muted bg-white/80 dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E]'
              }`}
            >
              {active && (
                <MotionSpan
                  layoutId="mobile-analytics-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-full bg-[#5B67F1] shadow-[0_6px_16px_-4px_rgba(91,103,241,0.45)]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* OVERVIEW & PRODUCTIVITY: Hero Productivity Score Card */}
      {(activeTab === 'overview' || activeTab === 'productivity') && (
        <HeadlineScoreCard
          metrics={weeklyMetrics}
          previousScore={scoreDelta !== null ? previousWeeklyMetrics.overallScore : null}
          weekRangeLabel={weekRangeLabel}
        />
      )}

      {/* Smooth Area Spline Chart Card */}
      {(activeTab === 'overview' || activeTab === 'productivity') && (
        <div className="rounded-[24px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-5 m-card-shadow space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[15.5px] font-bold text-[#1A2138] dark:text-white tracking-[-0.015em]">
                Task Completion
              </h2>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                Daily routines &amp; habits rate
              </p>
            </div>
            <button
              type="button"
              onClick={() => { Haptics.selection(); setPeriodSheetOpen(true); }}
              className="h-7 px-2.5 rounded-full bg-[#F5F6FA] dark:bg-[#0F1423] text-[11px] font-semibold text-[#6B7280] dark:text-ink-muted inline-flex items-center gap-1 tap-scale"
            >
              <span>{selectedPeriodLabel}</span>
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>

          <div className="w-full h-[188px] min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
              <AreaChart data={areaData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="lifeosMobileAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5B67F1" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="#5B67F1" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#EEF0F6"
                  strokeOpacity={0.9}
                  strokeDasharray="3 4"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 500 }}
                  dy={6}
                />
                <YAxis
                  domain={[0, 100]}
                  ticks={[0, 50, 100]}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11, fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ stroke: '#5B67F1', strokeWidth: 1, strokeDasharray: '3 3', strokeOpacity: 0.45 }}
                  content={<NavyAreaTooltip />}
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#5B67F1"
                  strokeWidth={2.5}
                  fill="url(#lifeosMobileAreaFill)"
                  dot={{ r: 3, fill: '#FFFFFF', stroke: '#5B67F1', strokeWidth: 2 }}
                  activeDot={{ r: 5.5, fill: '#FFFFFF', stroke: '#5B67F1', strokeWidth: 2.5 }}
                  isAnimationActive
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Category Breakdown Donut Card */}
      {(activeTab === 'overview' || activeTab === 'finance') && (
        <div className="rounded-[24px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-5 m-card-shadow space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15.5px] font-bold text-[#1A2138] dark:text-white tracking-[-0.015em]">
              {donutTitle}
            </h2>
            <span className="num text-[11.5px] font-semibold text-ink-muted">
              {donutSubtitle}
            </span>
          </div>

          {donutData.length > 0 ? (
            <div className="grid grid-cols-12 gap-3 items-center">
              <div className="col-span-5 h-[140px] min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="64%"
                      outerRadius="92%"
                      paddingAngle={3}
                      cornerRadius={6}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<NavyDonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="col-span-7 space-y-2.5 pl-1">
                {donutData.map((entry) => (
                  <div key={entry.name} className="flex items-center justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-[13px] font-medium text-[#4B5563] dark:text-[#D1D5DB] truncate">
                        {entry.name}
                      </span>
                    </div>
                    <span className="num text-[13px] font-bold text-[#1A2138] dark:text-white shrink-0">
                      {entry.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-6 text-center text-[13px] text-ink-muted">
              Log habits, routines, or expenses to see your breakdown.
            </div>
          )}
        </div>
      )}

      {/* Quick Snapshot Strip on Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => { Haptics.selection(); setActiveTab('productivity'); }}
            className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 m-card-shadow text-left space-y-2 tap-scale"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EEF2FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] dark:text-[#98A0FB] inline-flex items-center justify-center">
              <TrendingUp className="w-4 h-4" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[11.5px] font-medium text-ink-muted">Habits &amp; Heatmap</div>
              <div className="num text-[16px] font-bold text-[#1A2138] dark:text-white mt-0.5">
                {weeklyMetrics.habitConsistency}% consistent
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => { Haptics.selection(); setActiveTab('finance'); }}
            className="rounded-[20px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 m-card-shadow text-left space-y-2 tap-scale"
          >
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 inline-flex items-center justify-center">
              <Wallet className="w-4 h-4" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[11.5px] font-medium text-ink-muted">Monthly Cashflow</div>
              <div className={`num text-[16px] font-bold mt-0.5 truncate ${monthlyReport.net >= 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-500'}`}>
                {monthlyReport.net >= 0 ? '+' : '−'}{formatCurrency(Math.abs(monthlyReport.net))}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Productivity Tab: Heatmap + Reflection Journal */}
      {activeTab === 'productivity' && (
        <div className="space-y-4">
          <HabitHeatmapCard habits={habits} chartData={weeklyMetrics.chartData} />
          <ReflectionNotesCard
            weekStartKey={weekStartKey}
            leads={leads}
            todayKey={todayKey}
            onStageChange={onStageChange}
            onDeleteLead={onDeleteLead}
          />
        </div>
      )}

      {/* Finance Tab: Monthly Finance + Leads Pipeline */}
      {activeTab === 'finance' && (
        <div className="space-y-4">
          <MonthlyFinanceCard
            reportMonth={reportMonth}
            onChangeMonth={setReportMonth}
            monthlyReport={monthlyReport}
            onExportCsv={onExportCsv}
            onPrintPdf={onPrintPdf}
          />
          <ReflectionNotesCard
            weekStartKey={weekStartKey}
            leads={leads}
            todayKey={todayKey}
            onStageChange={onStageChange}
            onDeleteLead={onDeleteLead}
          />
        </div>
      )}

      {/* Subtle Reflection Shortcut on Overview */}
      {activeTab === 'overview' && (
        <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] p-4 m-card-shadow flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#F5F3FF] dark:bg-violet-500/20 text-[#7C3AED] dark:text-violet-300 inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-[18px] h-[18px]" strokeWidth={2.1} />
            </div>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-[#1A2138] dark:text-white truncate">
                Weekly Reflection
              </div>
              <div className="text-[11.5px] text-ink-muted truncate">
                Capture wins, friction &amp; next focus
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { Haptics.selection(); setActiveTab('productivity'); }}
            className="h-9 px-3.5 rounded-full bg-[#EEF2FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] dark:text-[#98A0FB] text-[12px] font-bold shrink-0 tap-scale"
          >
            Write
          </button>
        </div>
      )}

      {/* Native Period Picker Bottom Sheet */}
      <ModalBottomSheet
        isOpen={periodSheetOpen}
        onClose={() => setPeriodSheetOpen(false)}
        title="Select Week"
      >
        <div className="p-4 space-y-2 pb-6">
          {PERIOD_OPTIONS.map((opt) => {
            const selected = opt.offset === weekOffset;
            return (
              <button
                key={opt.offset}
                type="button"
                onClick={() => {
                  Haptics.selection();
                  setWeekOffset(opt.offset);
                  setPeriodSheetOpen(false);
                }}
                className={`w-full h-[52px] px-4 rounded-[16px] flex items-center justify-between text-[14.5px] font-semibold transition-colors tap-scale ${
                  selected
                    ? 'bg-[#EEF2FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] dark:text-[#98A0FB]'
                    : 'bg-[#F5F6FA] dark:bg-[#0F1423] text-[#1A2138] dark:text-white'
                }`}
              >
                <span>{opt.label}</span>
                {selected && <Check className="w-4 h-4" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </ModalBottomSheet>
    </div>
  );
};

export default MobileAnalyticsView;
