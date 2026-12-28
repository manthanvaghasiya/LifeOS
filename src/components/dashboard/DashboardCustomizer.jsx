import React from 'react';
import { X, Eye, EyeOff, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';

const SECTION_LABELS = {
  stats: 'Financial Overview',
  insights: 'Smart Insights & 7-Day Review',
  commandCenter: 'Daily Command Center',
  summaries: 'Khata, Investments & Goals',
  productivity: 'Habits & Tasks',
  spending: 'Recent Spending',
};

const DashboardCustomizer = ({ isOpen, onClose, layout, onChangeLayout, onReset }) => {
  if (!isOpen) return null;

  const toggle = (id) => {
    onChangeLayout(
      layout.map((item) => (item.id === id ? { ...item, visible: !item.visible } : item))
    );
  };

  const move = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= layout.length) return;
    const copy = [...layout];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    onChangeLayout(copy);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md ds-card p-5 shadow-popover space-y-4 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-ink">Customize Overview</h2>
            <p className="text-[12px] text-muted mt-0.5">Show, hide, or reorder dashboard sections.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-subtle"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-line border border-line rounded-[10px] overflow-hidden">
          {layout.map((item, idx) => (
            <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2.5 bg-surface">
              <button
                type="button"
                onClick={() => toggle(item.id)}
                className="flex items-center gap-2.5 min-w-0 text-left flex-1"
              >
                {item.visible
                  ? <Eye className="w-4 h-4 text-accent shrink-0" />
                  : <EyeOff className="w-4 h-4 text-muted shrink-0" />}
                <span className={`text-[13px] font-medium truncate ${item.visible ? 'text-ink' : 'text-muted line-through'}`}>
                  {SECTION_LABELS[item.id] || item.id}
                </span>
              </button>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  className="p-1 rounded text-muted hover:text-ink hover:bg-subtle disabled:opacity-30"
                  aria-label="Move up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === layout.length - 1}
                  className="p-1 rounded text-muted hover:text-ink hover:bg-subtle disabled:opacity-30"
                  aria-label="Move down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset default
          </button>
          <button type="button" onClick={onClose} className="ds-btn-primary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardCustomizer;
