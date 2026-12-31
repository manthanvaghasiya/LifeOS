import React, { useState, useEffect, useRef } from 'react';
import { Phone, MessageCircle, Trash2, AlertCircle, BookText, Check } from 'lucide-react';
import { Card, Badge, SectionHeader, EmptyState } from '../ui/ds';
import { formatDate } from '../../utils/helpers';
import { Haptics } from '../../utils/haptics';
import { LEAD_STAGES, toLocalKey } from './reviewUtils';

const STORAGE_KEY = 'lifeos_weekly_reflections_v1';

const loadReflection = (weekKey) => {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return all[weekKey] || { wins: '', improve: '', focus: '' };
  } catch {
    return { wins: '', improve: '', focus: '' };
  }
};

const saveReflection = (weekKey, entry) => {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    all[weekKey] = entry;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota issues
  }
};

/**
 * ReflectionNotesCard — Calm editorial writing surface + Leads & Follow-Ups pipeline.
 */
const ReflectionNotesCard = ({
  weekStartKey,
  leads = [],
  todayKey,
  onStageChange,
  onDeleteLead,
}) => {
  const [notes, setNotes] = useState(() => loadReflection(weekStartKey));
  const [activePrompt, setActivePrompt] = useState('wins');
  const [savedFlag, setSavedFlag] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    setNotes(loadReflection(weekStartKey));
  }, [weekStartKey]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const updateField = (field, value) => {
    const next = { ...notes, [field]: value };
    setNotes(next);
    saveReflection(weekStartKey, next);
    setSavedFlag(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setSavedFlag(false), 1600);
  };

  return (
    <div className="space-y-5">
      {/* Distraction-free Editorial Reflection Surface */}
      <Card className="p-5 sm:p-7 space-y-5 rounded-[22px] md:rounded-2xl lg:rounded-[24px] border-[#EEF0F6] dark:border-[#28324E] md:border-line/80 bg-white dark:bg-[#1A2138] m-card-shadow md:shadow-bento">
        <SectionHeader
          title="Weekly Reflection"
          subtitle="Private executive journal saved locally for this week."
          action={
            <span
              className={`inline-flex items-center gap-1 text-[11.5px] font-medium transition-colors ${
                savedFlag ? 'text-positive' : 'text-ink-muted'
              }`}
            >
              {savedFlag && <Check className="w-3.5 h-3.5" />}
              {savedFlag ? 'Saved just now' : 'Auto-saved locally'}
            </span>
          }
        />

        {/* MOBILE SERENE PROMPT-SWITCHED JOURNAL (< lg) */}
        <div className="lg:hidden space-y-3">
          <div className="flex items-center gap-1.5">
            {[
              { key: 'wins', label: 'Wins' },
              { key: 'improve', label: 'Friction' },
              { key: 'focus', label: 'Next Focus' },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => { Haptics.selection(); setActivePrompt(p.key); }}
                className={`min-h-[38px] px-3.5 rounded-full text-[12.5px] font-semibold border transition-all active:scale-95 ${
                  activePrompt === p.key
                    ? 'bg-accent text-white border-accent shadow-xs'
                    : 'bg-subtle text-ink-secondary border-line'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <textarea
            rows={6}
            placeholder={
              activePrompt === 'wins'
                ? 'What compounded or shipped really well this week?'
                : activePrompt === 'improve'
                ? 'Where did focus slip or energy leak?'
                : 'The 1–2 priorities that make next week a win...'
            }
            value={notes[activePrompt] || ''}
            onChange={(e) => updateField(activePrompt, e.target.value)}
            className="w-full px-4 py-3.5 rounded-2xl bg-subtle/45 border border-line focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15 text-[15px] leading-relaxed text-ink placeholder:text-ink-muted outline-none resize-none transition-all"
          />
        </div>

        {/* DESKTOP 3-COLUMN EDITORIAL WRITING SURFACE (lg+) — UNTOUCHED */}
        <div className="hidden lg:grid grid-cols-3 gap-5 divide-x divide-line">
          {[
            { key: 'wins', label: 'Wins', placeholder: 'What compounded or shipped really well this week?' },
            { key: 'improve', label: 'Friction', placeholder: 'Where did focus slip or energy leak?' },
            { key: 'focus', label: 'Next Week Focus', placeholder: 'The 1–2 priorities that make next week a win...' },
          ].map((f, idx) => (
            <div key={f.key} className={`space-y-2 ${idx > 0 ? 'lg:pl-5' : ''}`}>
              <label
                htmlFor={`reflection-${f.key}`}
                className="block text-[11px] font-semibold uppercase tracking-widest text-ink-muted"
              >
                {f.label}
              </label>
              <textarea
                id={`reflection-${f.key}`}
                rows={5}
                placeholder={f.placeholder}
                value={notes[f.key] || ''}
                onChange={(e) => updateField(f.key, e.target.value)}
                className="w-full px-3.5 py-3 rounded-xl glass-well focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15 text-[14px] leading-relaxed text-ink placeholder:text-ink-muted outline-none resize-none transition-all"
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Leads & Follow-Ups Pipeline */}
      <Card className="overflow-hidden print:hidden rounded-[22px] md:rounded-2xl lg:rounded-[24px] border-[#EEF0F6] dark:border-[#28324E] md:border-line/80 bg-white dark:bg-[#1A2138] m-card-shadow md:shadow-bento">
        <div className="px-5 sm:px-6 py-4 border-b border-line flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[15px] font-semibold text-ink">Leads &amp; Follow-Ups</h3>
            <p className="text-[12px] text-ink-muted">Update client stages and follow-up dates.</p>
          </div>
          <Badge tone="neutral" className="num">{leads.length} Total</Badge>
        </div>

        <div className="divide-y divide-line max-h-[400px] overflow-y-auto">
          {leads.length > 0 ? (
            leads.map((lead) => {
              const dueKey = lead.nextFollowUpDate ? toLocalKey(lead.nextFollowUpDate) : '';
              const isOverdue =
                dueKey && dueKey < todayKey && lead.stage !== 'Won' && lead.stage !== 'Lost';
              const waPhone = (lead.phone || '').replace(/[^\d]/g, '');

              return (
                <div
                  key={lead._id}
                  className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-subtle/40 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-ink">{lead.name}</span>
                      <Badge tone="accent">{lead.source}</Badge>
                      {isOverdue && (
                        <Badge tone="danger">
                          <AlertCircle className="w-3 h-3" /> Overdue ({formatDate(lead.nextFollowUpDate)})
                        </Badge>
                      )}
                      {!isOverdue && lead.nextFollowUpDate && (
                        <span className="num text-[11px] text-ink-muted">
                          Next: {formatDate(lead.nextFollowUpDate)}
                        </span>
                      )}
                    </div>
                    {lead.notes && (
                      <p className="text-[12px] text-ink-secondary truncate max-w-xl">{lead.notes}</p>
                    )}
                    {lead.phone && (
                      <div className="flex items-center gap-3 pt-0.5 text-[11.5px] font-medium">
                        <a href={`tel:${lead.phone}`} className="inline-flex items-center gap-1 text-accent hover:underline">
                          <Phone className="w-3 h-3" /> {lead.phone}
                        </a>
                        <a
                          href={`https://wa.me/${waPhone}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-positive hover:underline"
                        >
                          <MessageCircle className="w-3 h-3" /> WhatsApp
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={lead.stage}
                      onChange={(e) => onStageChange(lead, e.target.value)}
                      className="h-8 px-2.5 rounded-[9px] bg-surface border border-line text-[12px] font-medium text-ink outline-none"
                    >
                      {LEAD_STAGES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteLead(lead._id)}
                      className="w-8 h-8 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center transition-colors"
                      aria-label="Delete lead"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <EmptyState
              compact
              icon={BookText}
              title="No leads captured yet"
              description="Add leads anytime using AI Quick-Capture or Notes."
            />
          )}
        </div>
      </Card>
    </div>
  );
};

export default ReflectionNotesCard;
