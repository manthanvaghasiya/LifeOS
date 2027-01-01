import React, { useMemo } from 'react';
import {
  Wallet, TrendingUp, TrendingDown, Repeat, Lock, Trophy, Coins, CheckCircle2, PieChart,
} from 'lucide-react';
import { KpiCard } from '../ui/ds';
import { formatCurrency } from '../../utils/helpers';
import usePrivacyBlur from '../../hooks/usePrivacyBlur';
import { getHoldingMetrics, isMetalAsset } from './assetConstants';

const isMutualFundAsset = (asset) => {
  const cls = asset?.assetClass || asset?.category || 'Other';
  if (cls === 'Mutual Fund' || cls === 'Liquid Fund') return true;
  if (cls === 'Index Fund') {
    const looksLikeEtf =
      asset?.unitType === 'shares' ||
      /\b(etf|bees|ietf|silvercase|goldcase|growwrail)\b/i.test(asset?.assetName || '');
    return !looksLikeEtf;
  }
  return false;
};

const getIpoMonthKey = (ipo) => {
  const ref = ipo?.listingDate || ipo?.allotmentDate || ipo?.openDate || ipo?.createdAt;
  if (!ref) return '';
  const d = new Date(ref);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 7);
};

const InvestorKpiStrip = ({
  activeTab = 'holdings',
  assets = [],
  sips = [],
  ipos = [],
  selectedMonth = '',
  monthLabel = '',
  snapshot = null,
}) => {
  const stats = useMemo(() => {
    let eqValue = 0; let eqInvested = 0; let eqCount = 0;
    let mfValue = 0; let mfInvested = 0; let mfCount = 0;
    let metalValue = 0; let metalInvested = 0; let metalCount = 0;

    assets.forEach((asset) => {
      const m = getHoldingMetrics(asset);
      if (isMutualFundAsset(asset)) {
        mfValue += m.currentValue;
        mfInvested += m.invested;
        mfCount += 1;
      } else {
        eqValue += m.currentValue;
        eqInvested += m.invested;
        eqCount += 1;
        if (isMetalAsset(asset)) {
          metalValue += m.currentValue;
          metalInvested += m.invested;
          metalCount += 1;
        }
      }
    });

    const eqPnl = eqInvested > 0 ? eqValue - eqInvested : 0;
    const eqPnlPct = eqInvested > 0 ? (eqPnl / eqInvested) * 100 : 0;
    const mfPnl = mfInvested > 0 ? mfValue - mfInvested : 0;
    const mfPnlPct = mfInvested > 0 ? (mfPnl / mfInvested) * 100 : 0;
    const metalPnl = metalInvested > 0 ? metalValue - metalInvested : 0;
    const metalPnlPct = metalInvested > 0 ? (metalPnl / metalInvested) * 100 : 0;
    const metalSharePct = eqValue > 0 ? (metalValue / eqValue) * 100 : 0;

    const activeSips = sips.filter((s) => s.isActive !== false);
    const monthlySip = activeSips.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const paidSips = selectedMonth
      ? activeSips.filter((s) => s.lastLoggedMonth === selectedMonth)
      : [];
    const paidSipAmount = paidSips.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const pendingSipAmount = Math.max(0, monthlySip - paidSipAmount);

    const monthIpos = selectedMonth
      ? ipos.filter((i) => getIpoMonthKey(i) === selectedMonth)
      : ipos;
    const monthIpoProfit = monthIpos.reduce((sum, i) => sum + (Number(i.realizedGainLoss) || 0), 0);
    const totalIpoProfit = ipos.reduce((sum, i) => sum + (Number(i.realizedGainLoss) || 0), 0);
    const monthAllotted = monthIpos.filter((i) => i.status === 'Allotted' || i.status === 'Listed').length;

    const lockedIpos = ipos.filter(
      (i) => i.status === 'Applied' && i.mandateStatus === 'Approved / Locked'
    );
    const upiLockedAmount = lockedIpos.reduce(
      (sum, i) => sum + (Number(i.amountBlocked) || 0),
      0
    );

    return {
      eqValue, eqInvested, eqCount, eqPnl, eqPnlPct,
      mfValue, mfInvested, mfCount, mfPnl, mfPnlPct,
      metalValue, metalInvested, metalCount, metalPnl, metalPnlPct, metalSharePct,
      monthlySip, activeSipCount: activeSips.length, paidSipCount: paidSips.length, paidSipAmount, pendingSipAmount,
      monthIpoProfit, totalIpoProfit, monthIpoCount: monthIpos.length, monthAllotted,
      upiLockedAmount, lockedCount: lockedIpos.length,
      momPct: snapshot?.momValuePct ?? null,
    };
  }, [assets, sips, ipos, selectedMonth, snapshot]);

  // Configure tab-adaptive hero card (mobile) + 4 KPI cards (desktop)
  const config = useMemo(() => {
    const fmtSign = (n) => (n > 0 ? '+' : n < 0 ? '−' : '');

    if (activeTab === 'sips') {
      const pos = stats.mfPnl >= 0;
      return {
        mobileTitle: `Mutual Fund Value · ${stats.mfCount} ${stats.mfCount === 1 ? 'fund' : 'funds'}`,
        mobileValue: stats.mfValue,
        mobileInvested: stats.mfInvested,
        mobilePnl: stats.mfPnl,
        mobilePnlPct: stats.mfPnlPct,
        mobileHasCost: stats.mfInvested > 0,
        mobileIcon: Repeat,
        pill1: { icon: Repeat, label: 'Monthly SIP', val: formatCurrency(stats.monthlySip) },
        pill2: { icon: CheckCircle2, label: `Paid (${monthLabel || 'Mo'})`, val: `${stats.paidSipCount}/${stats.activeSipCount}` },
        cards: [
          {
            label: 'Mutual Fund Value',
            value: formatCurrency(stats.mfValue),
            icon: Repeat,
            iconTone: 'accent',
            sublabel: `${stats.mfCount} active SIP ${stats.mfCount === 1 ? 'fund' : 'funds'}`,
          },
          {
            label: 'MF Invested & P&L',
            value: stats.mfInvested > 0 ? `${fmtSign(stats.mfPnl)}${formatCurrency(Math.abs(stats.mfPnl))}` : '—',
            icon: pos ? TrendingUp : TrendingDown,
            iconTone: stats.mfInvested <= 0 ? 'neutral' : pos ? 'positive' : 'negative',
            delta: stats.mfInvested > 0 ? { value: `${pos ? '+' : ''}${stats.mfPnlPct.toFixed(2)}%`, tone: pos ? 'positive' : 'negative' } : undefined,
            sublabel: stats.mfInvested > 0 ? `Invested ${formatCurrency(stats.mfInvested)}` : 'Add avg NAV',
          },
          {
            label: 'Monthly SIP Plan',
            value: formatCurrency(stats.monthlySip),
            icon: Wallet,
            iconTone: 'accent',
            sublabel: `${stats.activeSipCount} active ${stats.activeSipCount === 1 ? 'schedule' : 'schedules'}`,
          },
          {
            label: `SIP Status · ${monthLabel || 'Month'}`,
            value: `${stats.paidSipCount}/${stats.activeSipCount} Paid`,
            icon: CheckCircle2,
            iconTone: stats.activeSipCount > 0 && stats.paidSipCount === stats.activeSipCount ? 'positive' : 'warning',
            sublabel: stats.pendingSipAmount > 0 ? `${formatCurrency(stats.pendingSipAmount)} pending` : 'All done this month!',
          },
        ],
      };
    }

    if (activeTab === 'metals') {
      const pos = stats.metalPnl >= 0;
      return {
        mobileTitle: `Gold & Silver Value · ${stats.metalCount} ${stats.metalCount === 1 ? 'asset' : 'assets'}`,
        mobileValue: stats.metalValue,
        mobileInvested: stats.metalInvested,
        mobilePnl: stats.metalPnl,
        mobilePnlPct: stats.metalPnlPct,
        mobileHasCost: stats.metalInvested > 0,
        mobileIcon: Coins,
        pill1: { icon: PieChart, label: 'Portfolio Share', val: `${stats.metalSharePct.toFixed(1)}%` },
        pill2: { icon: Coins, label: 'Metals Held', val: String(stats.metalCount) },
        cards: [
          {
            label: 'Gold & Silver Value',
            value: formatCurrency(stats.metalValue),
            icon: Coins,
            iconTone: 'warning',
            sublabel: `${stats.metalCount} metal ${stats.metalCount === 1 ? 'holding' : 'holdings'}`,
          },
          {
            label: 'Metals Invested & P&L',
            value: stats.metalInvested > 0 ? `${fmtSign(stats.metalPnl)}${formatCurrency(Math.abs(stats.metalPnl))}` : '—',
            icon: pos ? TrendingUp : TrendingDown,
            iconTone: stats.metalInvested <= 0 ? 'neutral' : pos ? 'positive' : 'negative',
            delta: stats.metalInvested > 0 ? { value: `${pos ? '+' : ''}${stats.metalPnlPct.toFixed(2)}%`, tone: pos ? 'positive' : 'negative' } : undefined,
            sublabel: stats.metalInvested > 0 ? `Invested ${formatCurrency(stats.metalInvested)}` : 'Add avg buy price',
          },
          {
            label: 'Hedge Weight',
            value: `${stats.metalSharePct.toFixed(1)}%`,
            icon: PieChart,
            iconTone: 'accent',
            sublabel: 'of Stocks & ETFs portfolio',
          },
          {
            label: 'Portfolio Value',
            value: formatCurrency(stats.eqValue),
            icon: Wallet,
            iconTone: 'neutral',
            sublabel: `${stats.eqCount} stocks & ETFs (excl. MF/SIP)`,
          },
        ],
      };
    }

    if (activeTab === 'ipos') {
      const mPos = stats.monthIpoProfit >= 0;
      return {
        mobileTitle: `IPO Profit · ${monthLabel || 'Month'}`,
        mobileValue: stats.monthIpoProfit,
        mobileInvested: 0,
        mobilePnl: stats.monthIpoProfit,
        mobilePnlPct: 0,
        mobileHasCost: false,
        mobileSubtitle: `All-time booked ${fmtSign(stats.totalIpoProfit)}${formatCurrency(Math.abs(stats.totalIpoProfit))}`,
        mobileIcon: Trophy,
        pill1: { icon: Trophy, label: 'All-time Gain', val: `${fmtSign(stats.totalIpoProfit)}${formatCurrency(Math.abs(stats.totalIpoProfit))}` },
        pill2: { icon: Lock, label: `UPI Locked (${stats.lockedCount})`, val: formatCurrency(stats.upiLockedAmount) },
        cards: [
          {
            label: `IPO Profit · ${monthLabel || 'Month'}`,
            value: `${fmtSign(stats.monthIpoProfit)}${formatCurrency(Math.abs(stats.monthIpoProfit))}`,
            icon: Trophy,
            iconTone: stats.monthIpoProfit > 0 ? 'positive' : stats.monthIpoProfit < 0 ? 'negative' : 'neutral',
            sublabel: `${stats.monthIpoCount} ${stats.monthIpoCount === 1 ? 'IPO' : 'IPOs'} in ${monthLabel || 'month'}`,
          },
          {
            label: 'Cumulative IPO Profit',
            value: `${fmtSign(stats.totalIpoProfit)}${formatCurrency(Math.abs(stats.totalIpoProfit))}`,
            icon: TrendingUp,
            iconTone: stats.totalIpoProfit > 0 ? 'positive' : 'neutral',
            sublabel: `${ipos.length} total tracked IPOs`,
          },
          {
            label: 'Allotted / Listed',
            value: `${stats.monthAllotted}`,
            icon: CheckCircle2,
            iconTone: mPos ? 'accent' : 'neutral',
            sublabel: `in ${monthLabel || 'selected month'}`,
          },
          {
            label: 'UPI Mandate Locked',
            value: formatCurrency(stats.upiLockedAmount),
            icon: Lock,
            iconTone: stats.lockedCount > 0 ? 'warning' : 'neutral',
            sublabel: stats.lockedCount > 0 ? `${stats.lockedCount} pending mandates` : 'No blocked capital',
          },
        ],
      };
    }

    // Default: Holdings tab (Stocks & ETFs + Metals ONLY — excl. MF/SIP)
    const pos = stats.eqPnl >= 0;
    return {
      mobileTitle: `Portfolio Value · ${stats.eqCount} ${stats.eqCount === 1 ? 'stock/ETF' : 'stocks & ETFs'}`,
      mobileValue: stats.eqValue,
      mobileInvested: stats.eqInvested,
      mobilePnl: stats.eqPnl,
      mobilePnlPct: stats.eqPnlPct,
      mobileHasCost: stats.eqInvested > 0,
      mobileIcon: Wallet,
      pill1: { icon: Repeat, label: `SIP · ${stats.paidSipCount}/${stats.activeSipCount}`, val: formatCurrency(stats.monthlySip) },
      pill2: stats.lockedCount > 0
        ? { icon: Lock, label: `UPI Locked (${stats.lockedCount})`, val: formatCurrency(stats.upiLockedAmount) }
        : { icon: Trophy, label: `IPO · ${monthLabel || 'Mo'}`, val: `${fmtSign(stats.monthIpoProfit)}${formatCurrency(Math.abs(stats.monthIpoProfit))}` },
      cards: [
        {
          label: 'Portfolio Value',
          value: formatCurrency(stats.eqValue),
          icon: Wallet,
          iconTone: 'accent',
          delta: stats.momPct !== null ? { value: `${stats.momPct >= 0 ? '+' : ''}${stats.momPct.toFixed(1)}% MoM`, tone: stats.momPct >= 0 ? 'positive' : 'negative' } : undefined,
          sublabel: `${stats.eqCount} stocks & ETFs (excl. MF/SIP)`,
        },
        {
          label: 'Invested & Overall P&L',
          value: stats.eqInvested > 0 ? `${fmtSign(stats.eqPnl)}${formatCurrency(Math.abs(stats.eqPnl))}` : '—',
          icon: pos ? TrendingUp : TrendingDown,
          iconTone: stats.eqInvested <= 0 ? 'neutral' : pos ? 'positive' : 'negative',
          delta: stats.eqInvested > 0 ? { value: `${pos ? '+' : ''}${stats.eqPnlPct.toFixed(2)}%`, tone: pos ? 'positive' : 'negative' } : undefined,
          sublabel: stats.eqInvested > 0 ? `Invested ${formatCurrency(stats.eqInvested)}` : 'Add avg buy price',
        },
        {
          label: 'Monthly SIP Commitment',
          value: formatCurrency(stats.monthlySip),
          icon: Repeat,
          iconTone: 'accent',
          sublabel: `${stats.paidSipCount}/${stats.activeSipCount} paid${stats.mfValue > 0 ? ` · MF ${formatCurrency(stats.mfValue)}` : ''}`,
        },
        {
          label: stats.lockedCount > 0 ? 'UPI Mandate Locked' : 'IPO Profit This Month',
          value: stats.lockedCount > 0
            ? formatCurrency(stats.upiLockedAmount)
            : `${fmtSign(stats.monthIpoProfit)}${formatCurrency(Math.abs(stats.monthIpoProfit))}`,
          icon: stats.lockedCount > 0 ? Lock : Trophy,
          iconTone: stats.lockedCount > 0 ? 'warning' : (stats.monthIpoProfit > 0 ? 'positive' : stats.monthIpoProfit < 0 ? 'negative' : 'neutral'),
          sublabel: stats.lockedCount > 0
            ? `${stats.lockedCount} pending mandates`
            : `${stats.monthIpoCount} ${stats.monthIpoCount === 1 ? 'IPO' : 'IPOs'} in ${monthLabel || 'month'}`,
        },
      ],
    };
  }, [activeTab, stats, ipos.length, monthLabel]);

  const { blurCls } = usePrivacyBlur();
  const MobileIcon = config.mobileIcon;
  const Pill1Icon = config.pill1.icon;
  const Pill2Icon = config.pill2.icon;
  const isMobilePos = config.mobilePnl >= 0;
  const hasRupee = (v) => typeof v === 'string' && v.includes('₹');

  return (
    <>
      {/* Mobile Tab-Adaptive Hero Card (< lg) */}
      <div className="lg:hidden rounded-[26px] bg-gradient-to-br from-[#1A2138] via-[#212A48] to-[#263154] md:bg-[#2563EB] md:from-[#2563EB] md:to-[#2563EB] text-white p-5 shadow-[0_14px_34px_-10px_rgba(26,33,56,0.45)] md:shadow-[0_14px_32px_rgba(37,99,235,0.28)] relative overflow-hidden space-y-4">
        <div className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-[#5B67F1]/25 blur-xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-8 w-28 h-28 rounded-full bg-sky-300/15" />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-white/75">
              {config.mobileTitle}
            </div>
            <div className={`num text-[32px] font-bold tracking-[-0.03em] leading-tight mt-1 truncate ${blurCls}`}>
              {activeTab === 'ipos' && config.mobileValue > 0 ? '+' : ''}
              {formatCurrency(config.mobileValue)}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {config.mobileHasCost ? (
                <>
                  <span className={`num text-[12px] text-white/80 ${blurCls}`}>
                    Invested {formatCurrency(config.mobileInvested)}
                  </span>
                  <span
                    className={`num inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${blurCls} ${
                      isMobilePos
                        ? 'bg-[#2DD4BF]/25 text-[#99F6E4]'
                        : 'bg-[#FB7185]/25 text-[#FECDD3]'
                    }`}
                  >
                    {isMobilePos ? '+' : '−'}{formatCurrency(Math.abs(config.mobilePnl))} ({isMobilePos ? '+' : ''}{config.mobilePnlPct.toFixed(1)}%)
                  </span>
                </>
              ) : config.mobileSubtitle ? (
                <span className={`num text-[12px] text-white/80 ${hasRupee(config.mobileSubtitle) ? blurCls : ''}`}>{config.mobileSubtitle}</span>
              ) : (
                <span className="text-[12px] text-white/75">Add avg buy price to track P&amp;L</span>
              )}
            </div>
          </div>
          <span className="w-10 h-10 rounded-2xl bg-white/15 inline-flex items-center justify-center shrink-0">
            <MobileIcon className="w-[18px] h-[18px]" />
          </span>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
          <div className="rounded-2xl bg-white/14 border border-white/15 px-3 py-2 flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
              <Pill1Icon className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-white/75 truncate">{config.pill1.label}</div>
              <div className={`num text-[13.5px] font-bold truncate ${hasRupee(config.pill1.val) ? blurCls : ''}`}>{config.pill1.val}</div>
            </div>
          </div>

          <div className="rounded-2xl bg-white/14 border border-white/15 px-3 py-2 flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
              <Pill2Icon className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[10px] text-white/75 truncate">{config.pill2.label}</div>
              <div className={`num text-[13.5px] font-bold truncate ${hasRupee(config.pill2.val) ? blurCls : ''}`}>{config.pill2.val}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Tab-Adaptive 4-Column KPI Strip (lg+) */}
      <div className="hidden lg:grid lg:grid-cols-4 gap-4">
        {config.cards.map((card) => (
          <KpiCard
            key={card.label}
            label={card.label}
            value={card.value}
            icon={card.icon}
            iconTone={card.iconTone}
            delta={card.delta}
            sublabel={card.sublabel}
          />
        ))}
      </div>
    </>
  );
};

export default InvestorKpiStrip;
