import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Sun, Moon, RefreshCw, ChevronDown, ChevronUp,
  ArrowUpRight, Loader2, MessageSquareText,
} from 'lucide-react';
import API from '../../services/api';
import { Haptics } from '../../utils/haptics';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';

const MotionDiv = motion.div;
const COLLAPSE_KEY = 'lifeos_ai_brief_collapsed';

const TAG_TONE = {
  Money: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-300',
  Khata: 'bg-amber-50 text-amber-700 dark:bg-amber-500/18 dark:text-amber-300',
  Tasks: 'bg-indigo-50 text-[#4B56EC] dark:bg-[#5B67F1]/22 dark:text-[#A5B4FC]',
  Habits: 'bg-violet-50 text-violet-700 dark:bg-violet-500/18 dark:text-violet-300',
  Health: 'bg-rose-50 text-rose-600 dark:bg-rose-500/18 dark:text-rose-300',
  SIP: 'bg-sky-50 text-sky-700 dark:bg-sky-500/18 dark:text-sky-300',
  IPO: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/18 dark:text-cyan-300',
  Flat: 'bg-orange-50 text-orange-700 dark:bg-orange-500/18 dark:text-orange-300',
};

const AiDailyBriefCard = ({ mobile = false }) => {
  const { blurCls } = usePrivacyBlur();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [brief, setBrief] = useState(null);
  const [period, setPeriod] = useState(() => (new Date().getHours() >= 18 ? 'evening' : 'morning'));
  const [error, setError] = useState('');
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const loadBrief = useCallback(async (force = false) => {
    const todayKey = new Date().toLocaleDateString('en-CA');
    const currentPeriod = new Date().getHours() >= 18 ? 'evening' : 'morning';
    setPeriod(currentPeriod);
    setError('');
    if (force) setRefreshing(true);
    else setLoading(true);

    try {
      const res = force
        ? await API.post('/ai/daily-brief/refresh', { date: todayKey, period: currentPeriod })
        : await API.get(`/ai/daily-brief?date=${encodeURIComponent(todayKey)}&period=${currentPeriod}`);

      setConfigured(res.data?.configured !== false);
      setBrief(res.data?.brief || null);
    } catch (err) {
      if (err?.response?.status === 503) setConfigured(false);
      else setError(err?.response?.data?.message || 'Brief unavailable right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBrief(false);
  }, [loadBrief]);

  const toggleCollapse = () => {
    Haptics.selection();
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const openAskAi = () => {
    Haptics.light();
    window.dispatchEvent(new CustomEvent('lifeos-open-ask-ai'));
  };

  const isMorning = period === 'morning';
  const PeriodIcon = isMorning ? Sun : Moon;
  const label = isMorning ? 'Morning AI Brief' : 'Evening AI Wrap';

  const cardShell = mobile
    ? 'mx-5 rounded-[24px] bg-white dark:bg-[#141926] border border-[#0B0F19]/[0.05] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(11,15,25,0.03),0_12px_28px_-12px_rgba(11,15,25,0.08)] overflow-hidden'
    : 'bento-card p-5 overflow-hidden';

  if (!configured && !loading) {
    return (
      <section className={`${cardShell} ${mobile ? 'px-4 py-3.5' : ''}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#EEF2FF] dark:bg-[#5B67F1]/20 text-[#5B67F1] inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-ink truncate">Daily AI Brief &amp; Ask LifeOS</div>
              <div className="text-[11.5px] text-ink-muted truncate">Add a Gemini key to enable smart coaching &amp; Q&amp;A.</div>
            </div>
          </div>
          <Link
            to="/settings?tab=ai"
            className="h-8 px-3 rounded-full bg-[#5B67F1] text-white text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 tap-scale"
          >
            Setup
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={cardShell}>
      {/* Header Row */}
      <div className={`flex items-center justify-between gap-2 ${mobile ? 'px-4 pt-3.5 pb-2.5' : 'mb-3'}`}>
        <button
          type="button"
          onClick={toggleCollapse}
          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
        >
          <span
            className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
              isMorning
                ? 'bg-amber-50 text-amber-600 dark:bg-amber-500/18 dark:text-amber-300'
                : 'bg-[#EEF2FF] text-[#5B67F1] dark:bg-[#5B67F1]/22 dark:text-[#A5B4FC]'
            }`}
          >
            <PeriodIcon className="w-4 h-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.07em] text-[#5B67F1] dark:text-[#98A0FB]">
                {label}
              </span>
              {brief?.tone === 'alert' && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
              )}
              {brief?.tone === 'positive' && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              )}
            </div>
            <div className="text-[13.5px] font-semibold text-ink truncate">
              {loading ? 'Preparing your brief...' : (brief?.headline || error || 'Ready to check in')}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={openAskAi}
            aria-label="Ask LifeOS AI"
            className="h-8 px-2.5 rounded-full bg-[#EEF2FF] hover:bg-[#E0E7FF] dark:bg-[#5B67F1]/20 dark:hover:bg-[#5B67F1]/30 text-[#4B56EC] dark:text-[#A5B4FC] text-[11.5px] font-bold inline-flex items-center gap-1 tap-scale transition-colors"
          >
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>

          <button
            type="button"
            onClick={() => {
              Haptics.light();
              loadBrief(true);
            }}
            disabled={refreshing || loading}
            aria-label="Refresh daily AI brief"
            className="w-8 h-8 rounded-full bg-subtle hover:bg-line/70 text-ink-secondary inline-flex items-center justify-center tap-scale disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={collapsed ? 'Expand brief' : 'Collapse brief'}
            className="w-8 h-8 rounded-full hover:bg-subtle text-ink-muted inline-flex items-center justify-center tap-scale"
          >
            {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Body */}
      <AnimatePresence initial={false}>
        {!collapsed && (
          <MotionDiv
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className={mobile ? 'px-4 pb-3.5 pt-1 space-y-2.5' : 'space-y-3'}>
              {loading ? (
                <div className="flex items-center gap-2 text-[12.5px] text-ink-muted py-2">
                  <Loader2 className="w-4 h-4 text-[#5B67F1] animate-spin" />
                  <span>Summarizing tasks, cashflow, Khata &amp; habits...</span>
                </div>
              ) : error && !brief ? (
                <p className="text-[12.5px] text-ink-muted py-1">{error}</p>
              ) : brief ? (
                <>
                  <div className={mobile ? 'space-y-2' : 'grid grid-cols-1 md:grid-cols-2 gap-2'}>
                    {(brief.bullets || []).map((b, idx) => (
                      <Link
                        key={`${b.tag}-${idx}`}
                        to={b.route || '/'}
                        onClick={() => Haptics.light()}
                        className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-canvas hover:bg-subtle border border-line/70 transition-colors group"
                      >
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 mt-0.5 ${
                            TAG_TONE[b.tag] || 'bg-subtle text-ink-secondary'
                          }`}
                        >
                          {b.tag}
                        </span>
                        <span className={`flex-1 min-w-0 text-[12.5px] text-ink leading-snug ${blurCls}`}>
                          {b.text}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-ink-muted opacity-50 group-hover:opacity-100 shrink-0 mt-0.5" />
                      </Link>
                    ))}
                  </div>

                  {brief.focusTip && (
                    <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[#EEF2FF]/65 dark:bg-[#5B67F1]/12 border border-[#5B67F1]/15">
                      <Sparkles className="w-3.5 h-3.5 text-[#5B67F1] shrink-0 mt-0.5" />
                      <p className={`text-[12px] font-medium text-ink-secondary leading-snug ${blurCls}`}>
                        {brief.focusTip}
                      </p>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </MotionDiv>
        )}
      </AnimatePresence>
    </section>
  );
};

export default AiDailyBriefCard;
