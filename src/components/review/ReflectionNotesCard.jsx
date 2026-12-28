import React, { useState, useEffect } from 'react';
import { Phone, MessageCircle, Trash2, AlertCircle, BookText } from 'lucide-react';
import { Card, Badge, SectionHeader, EmptyState } from '../ui/ds';
import { formatDate } from '../../utils/helpers';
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
 * ReflectionNotesCard — Editorial weekly reflection journal + Leads & Follow-Ups pipeline.
 */
const ReflectionNotesCard = ({
  weekStartKey,
  leads = [],
  todayKey,
  onStageChange,
  onDeleteLead,
}) => {
  const [notes, setNotes] = useState(() => loadReflection(weekStartKey));
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setNotes(loadReflection(weekStartKey));
  }, [weekStartKey]);

  const updateField = (field, value) => {
    const next = { ...notes, [field]: value };
    setNotes(next);
    saveReflection(weekStartKey, next);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1200);
  };

  return (
    <div className="space-y-4">
      {/* Reflection Notes */}
      <Card className="p-5 sm:p-6 space-y-4">
        <SectionHeader
          title="Weekly Reflection"
          subtitle="Saved locally on this device for this week."
          action={
            <span className="text-[11px] font-medium text-ink-muted">
              {savedFlag ? 'Saved' : 'Auto-saved'}
            </span>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            { key: 'wins', label: 'Key Wins', placeholder: 'What went really well this week?' },
            { key: 'improve', label: 'Friction & Lessons', placeholder: 'What slowed you down?' },
            { key: 'focus', label: 'Next Week Focus', placeholder: 'Top 1–2 priorities ahead...' },
          ].map((f) => (
            <div key={f.key} className="space-y-1.5">
              <label
                htmlFor={`reflection-${f.key}`}
                className="block text-[11.5px] font-semibold text-ink-secondary"
              >
                {f.label}
              </label>
              <textarea
                id={`reflection-${f.key}`}
                rows={4}
                placeholder={f.placeholder}
                value={notes[f.key] || ''}
                onChange={(e) => updateField(f.key, e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-subtle/60 border border-line text-[13px] text-ink placeholder:text-ink-muted outline-none resize-none focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15 transition-all"
              />
            </div>
          ))}
        </div>
      </Card>

      {/* Leads & Follow-Ups Pipeline */}
      <Card className="overflow-hidden print:hidden">
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-2">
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
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-subtle/40 transition-colors"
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
