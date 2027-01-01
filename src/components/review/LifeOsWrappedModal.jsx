import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, ChevronLeft, ChevronRight, Pause, Play, Download, Eye, EyeOff,
  Sparkles, Wallet, TrendingUp, Flame, CheckCircle2, Droplets, Trophy,
  Loader2, Home,
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';

const MotionDiv = motion.div;
const INV_SET = new Set(['Investment', 'SIP', 'IPO', 'Stocks', 'Mutual Fund', 'Gold', 'FD', 'Liquid Fund', 'Crypto']);
const SLIDE_MS = 6500;

const pickArchetype = (stats) => {
  if (stats.savingsRate >= 40 && stats.invested > 0) {
    return {
      title: 'The Compounder',
      badge: 'Wealth Builder',
      desc: 'You turn income into long-term freedom with rare discipline.',
      accent: '#34D399',
    };
  }
  if (stats.bestStreak >= 15) {
    return {
      title: 'Iron Routine',
      badge: 'Consistency Master',
      desc: 'Your daily streaks prove you show up even on busy days.',
      accent: '#A78BFA',
    };
  }
  if (stats.ipoGains > 0) {
    return {
      title: 'Smart Opportunist',
      badge: 'Market Strategist',
      desc: 'Sharp IPO timing and calm profit booking keep you ahead.',
      accent: '#38BDF8',
    };
  }
  if (stats.completedTasks >= 15) {
    return {
      title: 'Execution Engine',
      badge: 'Action Taker',
      desc: 'Ideas don’t sit around — you actually close the loop.',
      accent: '#FBBF24',
    };
  }
  return {
    title: 'Momentum Architect',
    badge: 'Rising Force',
    desc: 'Every logged day compounds into a stronger LifeOS.',
    accent: '#818CF8',
  };
};

// Generates a crisp 1080×1920 vertical Instagram/WhatsApp Story PNG directly on HTML5 Canvas
const downloadSummaryPng = ({ userName, level, scopeLabel, stats, archetype, hideAmounts }) => {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Deep obsidian gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0D1326');
  bg.addColorStop(0.5, '#191D3A');
  bg.addColorStop(1, '#090C14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Glowing radial orbs
  const g1 = ctx.createRadialGradient(220, 320, 40, 220, 320, 480);
  g1.addColorStop(0, 'rgba(91,103,241,0.42)');
  g1.addColorStop(1, 'rgba(91,103,241,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  const g2 = ctx.createRadialGradient(860, 1480, 40, 860, 1480, 460);
  g2.addColorStop(0, 'rgba(52,211,153,0.32)');
  g2.addColorStop(1, 'rgba(52,211,153,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#98A0FB';
  ctx.font = 'bold 34px Inter, system-ui, sans-serif';
  ctx.fillText(`LIFEOS WRAPPED · ${scopeLabel.toUpperCase()}`, W / 2, 160);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 82px Inter, system-ui, sans-serif';
  ctx.fillText(userName, W / 2, 290);

  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '600 34px Inter, system-ui, sans-serif';
  ctx.fillText(`Level ${level} · ${archetype.badge}`, W / 2, 355);

  // Archetype Hero Box
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(100, 440, W - 200, 260, 44);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = archetype.accent;
  ctx.font = 'bold 64px Inter, system-ui, sans-serif';
  ctx.fillText(archetype.title, W / 2, 555);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '500 32px Inter, system-ui, sans-serif';
  ctx.fillText(archetype.desc.slice(0, 48), W / 2, 625);

  // 2x3 Metric Grid
  const mask = (v) => (hideAmounts ? '•••••' : v);
  const tiles = [
    { label: 'SAVINGS RATE', val: `${stats.savingsRate}%`, color: '#34D399' },
    { label: 'INVESTED', val: mask(formatCurrency(stats.invested)), color: '#38BDF8' },
    { label: 'BEST STREAK', val: `${stats.bestStreak} days`, color: '#A78BFA' },
    { label: 'HABIT CHECK-INS', val: `${stats.habitLogs}`, color: '#FBBF24' },
    { label: 'TASKS DONE', val: `${stats.completedTasks}`, color: '#60A5FA' },
    { label: 'WATER LOGGED', val: `${stats.totalWaterL} L`, color: '#22D3EE' },
  ];

  tiles.forEach((t, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 100 + col * 460;
    const y = 780 + row * 290;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(x, y, 420, 240, 36);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = 'bold 26px Inter, system-ui, sans-serif';
    ctx.fillText(t.label, x + 210, y + 85);

    ctx.fillStyle = t.color;
    ctx.font = 'bold 58px Inter, system-ui, sans-serif';
    ctx.fillText(t.val, x + 210, y + 165);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '600 28px Inter, system-ui, sans-serif';
  ctx.fillText('lifeos-by-manthan.vercel.app', W / 2, H - 110);

  const link = document.createElement('a');
  link.download = `LifeOS_Wrapped_${scopeLabel.replace(/\s+/g, '_')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
};

const LifeOsWrappedModal = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const toast = useToast();
  const { hideAmounts, toggleHideAmounts } = usePrivacyBlur();

  const [scope, setScope] = useState('all'); // 'month' | 'all'
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [rawData, setRawData] = useState(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    let alive = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    Promise.resolve().then(() => {
      if (!alive) return;
      setLoading(true);
      setSlideIdx(0);
    });

    Promise.all([
      API.get('/transactions').catch(() => ({ data: [] })),
      API.get('/habits').catch(() => ({ data: [] })),
      API.get('/tasks').catch(() => ({ data: [] })),
      API.get('/goals').catch(() => ({ data: [] })),
      API.get('/health/history?days=180').catch(() => ({ data: [] })),
      API.get('/khata').catch(() => ({ data: [] })),
      API.get('/ipos').catch(() => ({ data: [] })),
      API.get('/projects').catch(() => ({ data: [] })),
    ])
      .then(([tx, hb, tk, gl, hl, kh, ip, pj]) => {
        if (!alive) return;
        setRawData({
          txns: Array.isArray(tx.data) ? tx.data : [],
          habits: Array.isArray(hb.data) ? hb.data : [],
          tasks: Array.isArray(tk.data) ? tk.data : [],
          goals: Array.isArray(gl.data) ? gl.data : [],
          health: Array.isArray(hl.data) ? hl.data : [],
          khata: Array.isArray(kh.data) ? kh.data : [],
          ipos: Array.isArray(ip.data) ? ip.data : [],
          projects: Array.isArray(pj.data) ? pj.data : [],
        });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const monthKey = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const stats = useMemo(() => {
    if (!rawData) return null;
    const inScope = (dateVal) => scope === 'all' || String(dateVal || '').slice(0, 7) === monthKey;

    const scopedTx = rawData.txns.filter((t) => inScope(t.date));
    let income = 0;
    let expense = 0;
    let invested = 0;
    let flatPaid = 0;
    const catTotals = {};

    for (const t of scopedTx) {
      const amt = Number(t.amount) || 0;
      if (t.projectId && t.type === 'expense') flatPaid += amt;
      if (t.type === 'income') income += amt;
      else if (t.type === 'expense' && !t.excludeFromBalance && !t.isCapex && !t.projectId && !INV_SET.has(t.category)) {
        expense += amt;
        const c = t.category || 'Other';
        catTotals[c] = (catTotals[c] || 0) + amt;
      }
      if (INV_SET.has(t.category) || t.investmentType) {
        if (t.type === 'expense' || (t.type === 'transfer' && t.paymentMode !== 'Investment')) invested += amt;
      }
    }

    const netSaved = Math.round(income - expense);
    const savingsRate = income > 0 ? Math.max(0, Math.round((netSaved / income) * 100)) : 0;
    const topCats = Object.entries(catTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, amount]) => ({ name, amount: Math.round(amount) }));

    // Habits
    let habitLogs = 0;
    let bestStreak = 0;
    const habitRanks = rawData.habits.map((h) => {
      const dates = (h.completedDates || []).filter((d) => inScope(d));
      habitLogs += dates.length;
      bestStreak = Math.max(bestStreak, Number(h.streak) || 0);
      return { title: h.title, count: dates.length };
    }).sort((a, b) => b.count - a.count);

    // Tasks
    const completedTasks = rawData.tasks.filter((t) => t.isCompleted && inScope(t.updatedAt || t.dueDate)).length;
    const activeGoals = rawData.goals.filter((g) => !g.isCompleted).length;

    // Health
    const scopedHealth = rawData.health.filter((h) => inScope(h.date));
    const totalWaterMl = scopedHealth.reduce((s, h) => s + (Number(h.waterMl) || 0), 0);
    const totalSteps = scopedHealth.reduce((s, h) => s + (Number(h.totalSteps) || 0), 0);
    const totalWorkoutMin = scopedHealth.reduce((s, h) => s + (Number(h.workoutDuration) || 0), 0);
    const sleepRows = scopedHealth.map((h) => Number(h.sleepHours) || 0).filter((v) => v > 0);
    const avgSleep = sleepRows.length ? Math.round((sleepRows.reduce((a, b) => a + b, 0) / sleepRows.length) * 10) / 10 : 0;

    // Khata & IPO
    const khataToGet = Math.round(rawData.khata.reduce((s, p) => s + Math.max(0, Number(p.balance) || 0), 0));
    const ipoGains = Math.round(rawData.ipos.reduce((s, i) => s + (Number(i.realizedGainLoss) || 0), 0));

    return {
      income: Math.round(income),
      expense: Math.round(expense),
      netSaved,
      savingsRate,
      invested: Math.round(invested),
      flatPaid: Math.round(flatPaid),
      topCats,
      habitLogs,
      bestStreak,
      topHabits: habitRanks.slice(0, 3),
      completedTasks,
      activeGoals,
      totalWaterL: Math.round((totalWaterMl / 1000) * 10) / 10,
      totalSteps,
      totalWorkoutMin,
      avgSleep,
      khataToGet,
      ipoGains,
    };
  }, [rawData, scope, monthKey]);

  const archetype = useMemo(() => (stats ? pickArchetype(stats) : null), [stats]);
  const scopeLabel = scope === 'all' ? 'All-Time' : new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  const firstName = user?.name && user.name !== 'User' ? user.name.trim().split(' ')[0] : 'Champion';
  const blurCls = hideAmounts ? 'blur-[8px] select-none' : '';

  const slides = useMemo(() => {
    if (!stats || !archetype) return [];
    return [
      {
        id: 'intro',
        bg: 'from-[#1E1B4B] via-[#312E81] to-[#0F172A]',
        eyebrow: `LIFEOS WRAPPED · ${scopeLabel.toUpperCase()}`,
        icon: Sparkles,
        content: (
          <div className="space-y-4 text-center">
            <h2 className="text-[40px] sm:text-[52px] font-black tracking-[-0.04em] leading-none">
              Hey, {firstName}.
            </h2>
            <p className="text-[16px] sm:text-[18px] text-white/75 max-w-sm mx-auto leading-relaxed">
              Here&apos;s your real story across money, habits, health, and focus.
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/12 border border-white/20 text-[13px] font-bold">
              <Trophy className="w-4 h-4 text-amber-300" />
              Level {user?.level || 1} · {user?.currentXP || 0} XP
            </div>
          </div>
        ),
      },
      {
        id: 'money',
        bg: 'from-[#064E3B] via-[#047857] to-[#0F172A]',
        eyebrow: 'MONEY FLOW',
        icon: Wallet,
        content: (
          <div className="space-y-5 text-center w-full max-w-sm mx-auto">
            <div>
              <div className="text-[13px] uppercase tracking-widest text-emerald-200/80 font-bold">Savings Rate</div>
              <div className="num text-[68px] sm:text-[82px] font-black leading-none tracking-[-0.04em] mt-1">
                {stats.savingsRate}%
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15">
                <div className="text-[11px] uppercase text-white/65 font-semibold">Income</div>
                <div className={`num text-[22px] font-bold mt-1 ${blurCls}`}>{formatCurrency(stats.income)}</div>
              </div>
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15">
                <div className="text-[11px] uppercase text-white/65 font-semibold">Spent</div>
                <div className={`num text-[22px] font-bold mt-1 ${blurCls}`}>{formatCurrency(stats.expense)}</div>
              </div>
            </div>
            <p className={`text-[14px] text-white/80 font-medium ${blurCls}`}>
              Net Cashflow: <strong>{stats.netSaved >= 0 ? '+' : '−'}{formatCurrency(Math.abs(stats.netSaved))}</strong>
            </p>
          </div>
        ),
      },
      {
        id: 'spend',
        bg: 'from-[#1E3A8A] via-[#2563EB] to-[#0F172A]',
        eyebrow: 'TOP SPENDING & INVESTING',
        icon: TrendingUp,
        content: (
          <div className="space-y-5 w-full max-w-sm mx-auto text-center">
            <div>
              <div className="text-[12px] uppercase tracking-widest text-sky-200/80 font-bold">Total Invested</div>
              <div className={`num text-[44px] sm:text-[52px] font-black tracking-[-0.03em] mt-1 ${blurCls}`}>
                {formatCurrency(stats.invested)}
              </div>
            </div>
            {stats.topCats.length > 0 && (
              <div className="space-y-2 text-left">
                {stats.topCats.map((c, idx) => (
                  <div key={c.name} className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white/12 border border-white/15">
                    <span className="font-bold text-[15px]">#{idx + 1} {c.name}</span>
                    <span className={`num font-bold text-[15px] ${blurCls}`}>{formatCurrency(c.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ),
      },
      {
        id: 'flat_ipo',
        bg: 'from-[#7C2D12] via-[#C2410C] to-[#0F172A]',
        eyebrow: 'IPOS, KHATA & MY FLAT',
        icon: Home,
        content: (
          <div className="space-y-3.5 w-full max-w-sm mx-auto">
            <div className="p-5 rounded-3xl bg-white/12 border border-white/20 text-center">
              <div className="text-[11.5px] uppercase tracking-widest text-amber-200 font-bold">IPO Realized Gains</div>
              <div className={`num text-[42px] font-black mt-1 ${blurCls}`}>{formatCurrency(stats.ipoGains)}</div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 text-center">
                <div className="text-[11px] uppercase text-white/70 font-semibold">Khata To Get</div>
                <div className={`num text-[20px] font-bold mt-1 ${blurCls}`}>{formatCurrency(stats.khataToGet)}</div>
              </div>
              <div className="p-4 rounded-2xl bg-white/10 border border-white/15 text-center">
                <div className="text-[11px] uppercase text-white/70 font-semibold">Flat Paid</div>
                <div className={`num text-[20px] font-bold mt-1 ${blurCls}`}>{formatCurrency(stats.flatPaid)}</div>
              </div>
            </div>
          </div>
        ),
      },
      {
        id: 'habits',
        bg: 'from-[#4C1D95] via-[#7C3AED] to-[#0F172A]',
        eyebrow: 'DISCIPLINE & STREAKS',
        icon: Flame,
        content: (
          <div className="space-y-5 w-full max-w-sm mx-auto text-center">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-white/12 border border-white/20">
                <div className="text-[11px] uppercase text-violet-200 font-bold">Check-Ins</div>
                <div className="num text-[42px] font-black leading-none mt-1">{stats.habitLogs}</div>
              </div>
              <div className="p-4 rounded-2xl bg-white/12 border border-white/20">
                <div className="text-[11px] uppercase text-violet-200 font-bold">Best Streak</div>
                <div className="num text-[42px] font-black leading-none mt-1">{stats.bestStreak}d</div>
              </div>
            </div>
            {stats.topHabits.length > 0 && (
              <div className="space-y-2 text-left">
                {stats.topHabits.map((h, i) => (
                  <div key={h.title} className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15">
                    <span className="font-semibold text-[14px] truncate pr-2">#{i + 1} {h.title}</span>
                    <span className="num text-[13px] font-bold text-violet-200 shrink-0">{h.count}×</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ),
      },
      {
        id: 'focus',
        bg: 'from-[#0F172A] via-[#1E3A8A] to-[#0284C7]',
        eyebrow: 'FOCUS & EXECUTION',
        icon: CheckCircle2,
        content: (
          <div className="space-y-4 text-center">
            <div className="num text-[80px] sm:text-[96px] font-black leading-none tracking-[-0.04em]">
              {stats.completedTasks}
            </div>
            <div className="text-[20px] font-bold">Tasks crushed</div>
            <p className="text-[14px] text-white/75">
              Plus <strong>{stats.activeGoals}</strong> active goals pushing you forward.
            </p>
          </div>
        ),
      },
      {
        id: 'health',
        bg: 'from-[#0C4A6E] via-[#0284C7] to-[#0F172A]',
        eyebrow: 'HEALTH & VITALITY',
        icon: Droplets,
        content: (
          <div className="grid grid-cols-2 gap-3 w-full max-w-sm mx-auto text-center">
            <div className="p-4 rounded-2xl bg-white/12 border border-white/15">
              <div className="text-[11px] uppercase text-sky-200 font-bold">Water</div>
              <div className="num text-[32px] font-black mt-1">{stats.totalWaterL}L</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/12 border border-white/15">
              <div className="text-[11px] uppercase text-emerald-200 font-bold">Steps</div>
              <div className="num text-[28px] font-black mt-1">{stats.totalSteps.toLocaleString('en-IN')}</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/12 border border-white/15">
              <div className="text-[11px] uppercase text-amber-200 font-bold">Workout</div>
              <div className="num text-[30px] font-black mt-1">{stats.totalWorkoutMin}m</div>
            </div>
            <div className="p-4 rounded-2xl bg-white/12 border border-white/15">
              <div className="text-[11px] uppercase text-violet-200 font-bold">Avg Sleep</div>
              <div className="num text-[30px] font-black mt-1">{stats.avgSleep}h</div>
            </div>
          </div>
        ),
      },
      {
        id: 'archetype',
        bg: 'from-[#0F172A] via-[#312E81] to-[#064E3B]',
        eyebrow: 'YOUR LIFEOS ARCHETYPE',
        icon: Trophy,
        content: (
          <div className="space-y-4 text-center w-full max-w-sm mx-auto">
            <span className="inline-block px-3.5 py-1 rounded-full bg-white/15 text-[11.5px] font-bold uppercase tracking-wider text-amber-300">
              {archetype.badge}
            </span>
            <h3 className="text-[38px] sm:text-[46px] font-black tracking-[-0.04em] leading-tight" style={{ color: archetype.accent }}>
              {archetype.title}
            </h3>
            <p className="text-[15px] text-white/80 leading-relaxed">{archetype.desc}</p>
            <button
              type="button"
              onClick={() => {
                Haptics.success();
                downloadSummaryPng({
                  userName: user?.name || firstName,
                  level: user?.level || 1,
                  scopeLabel,
                  stats,
                  archetype,
                  hideAmounts,
                });
                toast.success('Downloaded shareable Wrapped card (PNG)!');
              }}
              className="mt-2 h-12 px-6 rounded-full bg-white text-[#0B0F19] text-[14px] font-bold inline-flex items-center justify-center gap-2 shadow-xl tap-scale"
            >
              <Download className="w-4 h-4" />
              <span>Download Story Card (PNG)</span>
            </button>
          </div>
        ),
      },
    ];
  }, [stats, archetype, scopeLabel, firstName, user, blurCls, hideAmounts, toast]);

  const goNext = useCallback(() => {
    setSlideIdx((prev) => (prev < slides.length - 1 ? prev + 1 : prev));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setSlideIdx((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  // Auto-advance timer
  useEffect(() => {
    if (!isOpen || loading || paused || slides.length === 0) return undefined;
    if (slideIdx >= slides.length - 1) return undefined;
    const t = setTimeout(goNext, SLIDE_MS);
    return () => clearTimeout(t);
  }, [isOpen, loading, paused, slideIdx, slides.length, goNext]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, goNext, goPrev]);

  if (!isOpen || typeof document === 'undefined') return null;

  const currentSlide = slides[slideIdx] || slides[0];
  const SlideIcon = currentSlide?.icon || Sparkles;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="LifeOS Wrapped Story"
      className={`fixed inset-0 z-[10000] flex flex-col bg-gradient-to-br ${currentSlide?.bg || 'from-[#0F172A] to-[#1E1B4B]'} text-white transition-all duration-500 overflow-hidden select-none`}
      style={{
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 18px)',
      }}
    >
      {/* Top Story Progress Bars */}
      <div className="px-4 flex items-center gap-1.5 z-20">
        {slides.map((s, idx) => (
          <div key={s.id} className="flex-1 h-[3px] rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-white transition-all duration-300"
              style={{ width: idx < slideIdx ? '100%' : idx === slideIdx ? '100%' : '0%' }}
            />
          </div>
        ))}
      </div>

      {/* Header Controls */}
      <div className="px-4 pt-3 flex items-center justify-between gap-2 z-20">
        <div className="inline-flex items-center p-0.5 rounded-full bg-white/15 border border-white/20">
          {[
            { id: 'all', label: 'All-Time' },
            { id: 'month', label: 'This Month' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                Haptics.selection();
                setScope(opt.id);
                setSlideIdx(0);
              }}
              className={`h-7 px-3 rounded-full text-[11px] font-bold transition-colors ${
                scope === opt.id ? 'bg-white text-[#0B0F19]' : 'text-white/80'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => { Haptics.selection(); toggleHideAmounts(); }}
            aria-label={hideAmounts ? 'Show amounts' : 'Hide amounts'}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center"
          >
            {hideAmounts ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play story' : 'Pause story'}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wrapped"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center Story Card Area */}
      <div className="relative flex-1 flex flex-col items-center justify-center px-6 z-10">
        {loading || !currentSlide ? (
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-white/80" />
            <p className="text-[14px] font-semibold text-white/75">Building your LifeOS Wrapped...</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <MotionDiv
              key={`${scope}-${currentSlide.id}`}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.03, y: -10 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="flex flex-col items-center gap-5 w-full max-w-md"
            >
              <span className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 inline-flex items-center justify-center">
                <SlideIcon className="w-6 h-6" />
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/70">
                {currentSlide.eyebrow}
              </span>
              {currentSlide.content}
            </MotionDiv>
          </AnimatePresence>
        )}
      </div>

      {/* Bottom Prev / Next Navigation */}
      <div className="px-6 flex items-center justify-between gap-3 z-20">
        <button
          type="button"
          onClick={() => { Haptics.light(); goPrev(); }}
          disabled={slideIdx === 0}
          className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30 text-[13px] font-semibold inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>

        <span className="num text-[12px] font-bold text-white/70">
          {slides.length > 0 ? `${slideIdx + 1} / ${slides.length}` : ''}
        </span>

        <button
          type="button"
          onClick={() => {
            Haptics.light();
            if (slideIdx >= slides.length - 1) onClose?.();
            else goNext();
          }}
          className="h-10 px-4 rounded-full bg-white text-[#0B0F19] text-[13px] font-bold inline-flex items-center gap-1"
        >
          {slideIdx >= slides.length - 1 ? 'Done' : 'Next'} <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>,
    document.body
  );
};

export default LifeOsWrappedModal;
