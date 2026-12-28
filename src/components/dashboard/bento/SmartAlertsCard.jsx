import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ArrowUpRight, Check, RotateCcw } from 'lucide-react';

const SmartAlertsCard = ({ alerts = [] }) => {
  const [dismissedIds, setDismissedIds] = useState([]);
  const visible = alerts.filter((a) => !dismissedIds.includes(a.id));
  const top = visible[0] || null;
  const rest = visible.slice(1, 4);

  const clearAll = () => setDismissedIds(alerts.map((a) => a.id));
  const dismissOne = (id) => setDismissedIds((prev) => [...prev, id]);

  return (
    <div className="col-span-12 md:col-span-6 lg:col-span-4 bento-card p-5 sm:p-6 flex flex-col gap-4 min-w-0">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-[16px] font-bold text-[#141522] dark:text-white">Smart Alerts</h2>
          {visible.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#FB7185]/15 text-[#E11D48] dark:text-[#FB7185] text-[10px] font-bold tabular">
              {visible.length}
            </span>
          )}
        </div>
        {visible.length > 0 ? (
          <button
            type="button"
            onClick={clearAll}
            className="text-[12px] font-semibold text-slate-400 hover:text-[#2563EB] transition-colors"
          >
            Clear
          </button>
        ) : alerts.length > 0 ? (
          <button
            type="button"
            onClick={() => setDismissedIds([])}
            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2563EB]"
          >
            <RotateCcw size={12} /> Restore
          </button>
        ) : null}
      </div>

      {top ? (
        <>
          {/* Elevated floating white sub-card for top urgent alert */}
          <div className="rounded-2xl bg-white dark:bg-[#1D2638] p-4 shadow-[0_10px_28px_rgba(20,21,34,0.08)] border border-slate-200/70 dark:border-slate-700/70 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase ${
                  top.urgent
                    ? 'bg-[#FB7185]/15 text-[#E11D48] dark:text-[#FB7185]'
                    : 'bg-[#EEF3FB] dark:bg-[#161C29] text-[#2563EB]'
                }`}>
                  {top.tag}
                </span>
              </div>
              <div className="text-[13.5px] font-bold text-[#141522] dark:text-white truncate">{top.title}</div>
              <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{top.subtitle}</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Link
                to={top.linkTo}
                className="w-8 h-8 rounded-xl bg-[#EEF3FB] dark:bg-[#161C29] text-[#2563EB] flex items-center justify-center hover:bg-[#2563EB] hover:text-white transition-colors"
                title="Open"
              >
                <ArrowUpRight size={14} />
              </Link>
              <button
                type="button"
                onClick={() => dismissOne(top.id)}
                className="w-8 h-8 rounded-xl bg-[#2DD4BF]/15 text-[#0D9488] dark:text-[#2DD4BF] flex items-center justify-center hover:opacity-80 transition-opacity"
                title="Mark done"
              >
                <Check size={14} />
              </button>
            </div>
          </div>

          {/* Stacked remaining alerts */}
          <div className="space-y-2">
            {rest.map((item) => (
              <Link
                key={item.id}
                to={item.linkTo}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl hover:bg-[#EEF3FB]/70 dark:hover:bg-[#1D2638]/70 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[#141522] dark:text-slate-100 truncate">{item.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</div>
                </div>
                <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-[#EEF3FB] dark:bg-[#1D2638] text-slate-500 shrink-0">
                  {item.tag}
                </span>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
          <div className="w-10 h-10 rounded-2xl bg-[#EEF3FB] dark:bg-[#1D2638] text-[#2563EB] flex items-center justify-center mb-2">
            <Bell size={18} />
          </div>
          <div className="text-[13px] font-semibold text-[#141522] dark:text-white">All clear!</div>
          <div className="text-[11.5px] text-slate-400 mt-0.5">No pending SIPs, IPO locks, or alerts.</div>
        </div>
      )}
    </div>
  );
};

export default SmartAlertsCard;
