import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { ResponsiveModal, Button } from '../ui/ds';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import MaterialSwitch from '../ui/MaterialSwitch';
import { Haptics } from '../../utils/haptics';

const SECTION_LABELS = {
  hero: 'Balance Card',
  actions: 'Quick Actions',
  kpis: 'Swipeable KPIs',
  alert: 'Smart Alert',
  today: "Today's Checklist",
  pulse: 'Financial Pulse',
  workspace: 'Agenda & Alerts',
};

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return isDesktop;
};

const DashboardCustomizer = ({ isOpen, onClose, layout = [], onChangeLayout, onReset }) => {
  const isDesktop = useIsDesktop();

  const toggle = (id) => {
    Haptics.selection();
    onChangeLayout(
      layout.map((item) => (item.id === id ? { ...item, visible: !item.visible } : item))
    );
  };

  const move = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= layout.length) return;
    Haptics.light();
    const copy = [...layout];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    onChangeLayout(copy);
  };

  if (!isDesktop) {
    return (
      <ModalBottomSheet
        isOpen={isOpen}
        onClose={onClose}
        title="Customize Home"
        subtitle="Toggle or reorder your mobile cards."
        maxHeight="max-h-[85dvh]"
        footer={
          <div className="w-full flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                Haptics.light();
                onReset?.();
              }}
              className="h-12 px-4 rounded-2xl bg-subtle border border-line text-[13.5px] font-semibold text-ink-secondary inline-flex items-center justify-center gap-1.5 shrink-0 active:scale-95 transition-transform"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() => {
                Haptics.light();
                onClose?.();
              }}
              className="flex-1 h-12 rounded-2xl bg-accent text-white text-[15px] font-semibold active:scale-[0.985] transition-transform"
            >
              Done
            </button>
          </div>
        }
      >
        <div className="space-y-2">
          {layout.map((item, idx) => (
            <div
              key={item.id}
              className="min-h-[56px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl bg-subtle/70 border border-line/80"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${item.label || item.id} up`}
                    className="w-7 h-5 rounded-md text-ink-muted hover:text-ink disabled:opacity-25 inline-flex items-center justify-center active:scale-90"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(idx, 1)}
                    disabled={idx === layout.length - 1}
                    aria-label={`Move ${item.label || item.id} down`}
                    className="w-7 h-5 rounded-md text-ink-muted hover:text-ink disabled:opacity-25 inline-flex items-center justify-center active:scale-90"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                <span
                  className={`text-[14.5px] font-semibold truncate transition-colors ${
                    item.visible ? 'text-ink' : 'text-ink-muted line-through'
                  }`}
                >
                  {item.label || SECTION_LABELS[item.id] || item.id}
                </span>
              </div>

              <MaterialSwitch
                checked={Boolean(item.visible)}
                onChange={() => toggle(item.id)}
                size="sm"
              />
            </div>
          ))}
        </div>
      </ModalBottomSheet>
    );
  }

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
