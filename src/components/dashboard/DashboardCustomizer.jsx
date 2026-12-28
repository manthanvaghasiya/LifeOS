import React from 'react';
import { Eye, EyeOff, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { ResponsiveModal, Button } from '../ui/ds';

const SECTION_LABELS = {
  kpis: 'KPI Strip',
  workspace: 'Agenda & Alerts',
  pulse: 'Financial Pulse',
};

const DashboardCustomizer = ({ isOpen, onClose, layout = [], onChangeLayout, onReset }) => {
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
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Customize Dashboard"
      subtitle="Show, hide, or reorder sections."
      size="sm"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary hover:text-ink transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset default
          </button>
          <Button size="sm" onClick={onClose}>Done</Button>
        </div>
      }
    >
      <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
        {layout.map((item, idx) => (
          <div key={item.id} className="flex items-center justify-between gap-2 px-3 py-2.5 bg-surface">
            <button
              type="button"
              onClick={() => toggle(item.id)}
              className="flex items-center gap-2.5 min-w-0 text-left flex-1"
            >
              {item.visible ? (
                <Eye className="w-4 h-4 text-accent shrink-0" />
              ) : (
                <EyeOff className="w-4 h-4 text-ink-muted shrink-0" />
              )}
              <span className={`text-[13px] font-medium truncate ${item.visible ? 'text-ink' : 'text-ink-muted line-through'}`}>
                {item.label || SECTION_LABELS[item.id] || item.id}
              </span>
            </button>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                className="w-7 h-7 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle disabled:opacity-30 inline-flex items-center justify-center"
                aria-label="Move up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => move(idx, 1)}
                disabled={idx === layout.length - 1}
                className="w-7 h-7 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle disabled:opacity-30 inline-flex items-center justify-center"
                aria-label="Move down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ResponsiveModal>
  );
};

export default DashboardCustomizer;
