import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Pin, Trash2, StickyNote, Hash, X, Check, Loader2, Save, ArrowLeft, Search,
  Bold, Italic, List, ListChecks, Sparkles
} from 'lucide-react';
import API from '../services/api';
import { queryClient } from '../lib/queryClient';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';
import { useKeyboardViewport } from '../hooks/useKeyboardViewport';
import InkWell from '../components/ui/InkWell';
import QuickCaptureBar from '../components/ui/QuickCaptureBar';
import {
  PageContainer, PageHeader, Card, SearchInput, Button, Badge, EmptyState, ResponsiveModal
} from '../components/ui/ds';

const NOTE_PASTEL_TILES = [
  'bg-[#FFFBEB] text-amber-600 dark:bg-amber-500/18 dark:text-amber-300',
  'bg-[#EEF2FF] text-[#5B67F1] dark:bg-[#5B67F1]/20 dark:text-[#98A0FB]',
  'bg-[#ECFDF5] text-emerald-600 dark:bg-emerald-500/18 dark:text-emerald-300',
  'bg-[#FFF1F2] text-rose-500 dark:bg-rose-500/18 dark:text-rose-300',
  'bg-[#EFF6FF] text-sky-600 dark:bg-sky-500/18 dark:text-sky-300',
  'bg-[#F5F3FF] text-violet-600 dark:bg-violet-500/18 dark:text-violet-300',
];

const NOTE_COLOR_DOTS = [
  { id: 'indigo', swatch: 'bg-[#5B67F1]', tag: 'indigo' },
  { id: 'emerald', swatch: 'bg-emerald-500', tag: 'green' },
  { id: 'amber', swatch: 'bg-amber-400', tag: 'yellow' },
  { id: 'sky', swatch: 'bg-sky-400', tag: 'blue' },
  { id: 'rose', swatch: 'bg-rose-400', tag: 'pink' },
  { id: 'navy', swatch: 'bg-[#1A2138] dark:bg-slate-400', tag: 'focus' },
];

const EMPTY_DRAFT = { title: '', content: '', isPinned: false, tags: [] };

const formatRelativeDate = (dateInput) => {
  if (!dateInput) return '';
  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return '';
  const diffMs = Date.now() - dt.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const Notes = () => {
  const toast = useToast();
  const { keyboardHeight, isKeyboardOpen } = useKeyboardViewport();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTag, setActiveTag] = useState('All');

  // Desktop 2-pane selection + Mobile modal state
  const [selectedId, setSelectedId] = useState(null);
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [isDirty, setIsDirty] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [extractOpen, setExtractOpen] = useState(false);
  const saveLock = useRef(false);
  const mobileContentRef = useRef(null);

  const noteExtractText = `${draft.title ? `${draft.title}: ` : ''}${draft.content || ''}`.trim().slice(0, 3800);

  const insertFormat = (prefix, suffix = '') => {
    Haptics.selection();
    updateDraft((prev) => {
      const el = mobileContentRef.current;
      if (!el) return { ...prev, content: `${prev.content}${prev.content ? '\n' : ''}${prefix}${suffix}` };
      const start = el.selectionStart ?? prev.content.length;
      const end = el.selectionEnd ?? prev.content.length;
      const selected = prev.content.slice(start, end);
      const next = `${prev.content.slice(0, start)}${prefix}${selected}${suffix}${prev.content.slice(end)}`;
      return { ...prev, content: next };
    });
  };

  const fetchNotes = async () => {
    try {
      const res = await API.get('/notes');
      const list = Array.isArray(res.data) ? res.data : [];
      setNotes(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]._id);
        setDraft({
          title: list[0].title || '',
          content: list[0].content || '',
          isPinned: Boolean(list[0].isPinned),
          tags: Array.isArray(list[0].tags) ? list[0].tags : [],
        });
        setIsDirty(false);
      }
    } catch {
      toast.error('Failed to load notes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const refresh = () => fetchNotes();
    window.addEventListener('lifeos-data-updated', refresh);
    return () => window.removeEventListener('lifeos-data-updated', refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!mobileEditorOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileEditorOpen]);

  const allTags = useMemo(() => {
    const set = new Set(['All', 'Pinned']);
    notes.forEach((n) => (n.tags || []).forEach((t) => t && set.add(t)));
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (activeTag === 'Pinned' && !n.isPinned) return false;
        if (activeTag !== 'All' && activeTag !== 'Pinned' && !(n.tags || []).includes(activeTag)) return false;
        if (!q) return true;
        return `${n.title || ''} ${n.content || ''} ${(n.tags || []).join(' ')}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
        if (pinDiff !== 0) return pinDiff;
        return new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0);
      });
  }, [notes, searchTerm, activeTag]);

  const updateDraft = (updater) => {
    setDraft((prev) => (typeof updater === 'function' ? updater(prev) : updater));
    setIsDirty(true);
  };

  const selectNote = (note, openMobile = false) => {
    setSelectedId(note._id);
    setDraft({
      title: note.title || '',
      content: note.content || '',
      isPinned: Boolean(note.isPinned),
      tags: Array.isArray(note.tags) ? note.tags : [],
    });
    setTagInput('');
    setIsDirty(false);
    setLastSavedAt(note.updatedAt || note.createdAt || null);
    if (openMobile) setMobileEditorOpen(true);
  };

  const startNewNote = (openMobile = false) => {
    setSelectedId('new');
    setDraft(EMPTY_DRAFT);
    setTagInput('');
    setIsDirty(false);
    setLastSavedAt(null);
    if (openMobile) setMobileEditorOpen(true);
  };

  const handleSave = async (e, { closeAfter = true } = {}) => {
    e?.preventDefault?.();
    const pendingTag = tagInput.trim().replace(/^#/, '');
    const mergedTags = pendingTag && !draft.tags.includes(pendingTag)
      ? [...draft.tags, pendingTag]
      : draft.tags;

    if (!draft.title.trim() && !draft.content.trim()) {
      toast.info('Write a title or note before saving.');
      return false;
    }
    if (saveLock.current) return false;
    saveLock.current = true;
    setSaving(true);
    try {
      const payload = {
        title: draft.title.trim() || 'Untitled',
        content: draft.content,
        isPinned: draft.isPinned,
        tags: mergedTags,
      };
      if (pendingTag) {
        setDraft((prev) => ({ ...prev, tags: mergedTags }));
        setTagInput('');
      }
      if (selectedId && selectedId !== 'new') {
        const res = await API.put(`/notes/${selectedId}`, payload);
        setNotes((prev) => prev.map((n) => (n._id === selectedId ? res.data : n)));
        setLastSavedAt(res.data.updatedAt || new Date().toISOString());
        toast.success('Note saved.');
      } else {
        const res = await API.post('/notes', payload);
        setNotes((prev) => [res.data, ...prev]);
        setSelectedId(res.data._id);
        setLastSavedAt(res.data.createdAt || new Date().toISOString());
        toast.success('Note created.');
      }
      Haptics.success();
      setIsDirty(false);
      if (closeAfter) setMobileEditorOpen(false);
      return true;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error saving note.');
      return false;
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const handleMobileBack = async () => {
    Haptics.light();
    if (isDirty && (draft.title.trim() || draft.content.trim())) {
      await handleSave(null, { closeAfter: true });
      return;
    }
    setMobileEditorOpen(false);
  };

  const handleTogglePin = async (note) => {
    try {
      const res = await API.put(`/notes/${note._id}`, { ...note, isPinned: !note.isPinned });
      setNotes((prev) => prev.map((n) => (n._id === note._id ? res.data : n)));
      if (selectedId === note._id) setDraft((prev) => ({ ...prev, isPinned: res.data.isPinned }));
      toast.success(res.data.isPinned ? 'Pinned.' : 'Unpinned.');
    } catch {
      toast.error('Update failed.');
    }
  };

  const handleDelete = async (id) => {
    if (!id || id === 'new' || !window.confirm('Delete this note?')) return;
    try {
      await API.delete(`/notes/${id}`);
      setNotes((prev) => {
        const next = prev.filter((n) => n._id !== id);
        if (selectedId === id) {
          if (next[0]) selectNote(next[0]);
          else setSelectedId(null);
        }
        return next;
      });
      setMobileEditorOpen(false);
      toast.success('Note deleted.');
    } catch {
      toast.error('Delete failed.');
    }
  };

  const addTag = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      const t = tagInput.trim();
      if (!draft.tags.includes(t)) updateDraft((prev) => ({ ...prev, tags: [...prev.tags, t] }));
      setTagInput('');
    }
  };

  const handleEditorKeyDown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      handleSave();
    }
  };

  const renderSaveState = () => {
    if (saving) {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-accent">
          <Loader2 className="w-3 h-3 animate-spin" /> Saving...
        </span>
      );
    }
    if (isDirty) {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-warning">
          <span className="w-1.5 h-1.5 rounded-full bg-warning" /> Unsaved changes
        </span>
      );
    }
    if (selectedId === 'new') {
      return <span className="text-[11.5px] font-medium text-ink-muted">New draft</span>;
    }
    return (
      <span className="num inline-flex items-center gap-1.5 text-[11.5px] font-medium text-ink-muted">
        <span className="w-1.5 h-1.5 rounded-full bg-positive" />
        {lastSavedAt ? `Saved ${formatRelativeDate(lastSavedAt)}` : 'Saved'}
      </span>
    );
  };

  const renderEditorBody = (compact = false) => (
    <form onSubmit={handleSave} onKeyDown={handleEditorKeyDown} className="flex flex-col h-full">
      {/* Top Editor Toolbar */}
      <div className={`flex items-center justify-between gap-2 border-b border-line ${compact ? 'pb-3 mb-4' : 'px-6 py-3'}`}>
        {renderSaveState()}

        <div className="flex items-center gap-1.5">
          {noteExtractText.length >= 6 && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Sparkles}
              onClick={() => {
                Haptics.light();
                setExtractOpen(true);
              }}
              className="text-[#5B67F1] hover:bg-[#EEF2FF] dark:hover:bg-[#5B67F1]/18"
            >
              Extract
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateDraft((prev) => ({ ...prev, isPinned: !prev.isPinned }))}
            leftIcon={Pin}
            className={draft.isPinned ? 'text-warning bg-warning-soft' : ''}
          >
            {draft.isPinned ? 'Pinned' : 'Pin'}
          </Button>
          {selectedId && selectedId !== 'new' && (
            <Button
              variant="ghost"
              size="sm"
              leftIcon={Trash2}
              onClick={() => handleDelete(selectedId)}
              className="text-negative hover:bg-negative-soft"
            >
              Delete
            </Button>
          )}
          <Button type="submit" size="sm" loading={saving} leftIcon={compact ? Check : Save}>
            Save
          </Button>
        </div>
      </div>

      {/* Distraction-Free Writing Measure */}
      <div className={`flex-1 overflow-y-auto flex flex-col gap-4 ${compact ? '' : 'px-8 py-6 max-w-3xl w-full mx-auto'}`}>
        <input
          type="text"
          placeholder="Untitled note"
          value={draft.title}
          onChange={(e) => updateDraft((prev) => ({ ...prev, title: e.target.value }))}
          className={`w-full font-bold tracking-[-0.025em] bg-transparent text-ink placeholder:text-ink-muted outline-none ${
            compact ? 'text-[22px]' : 'text-[30px]'
          }`}
        />

        {/* Inline Tag Manager */}
        <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-line/70">
          {draft.tags.map((tag) => (
            <Badge key={tag} tone="accent" className="gap-1">
              #{tag}
              <button
                type="button"
                onClick={() => updateDraft((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }))}
                aria-label={`Remove ${tag}`}
                className="hover:text-negative transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
          <div className="inline-flex items-center gap-1 text-ink-muted min-w-[140px] flex-1">
            <Hash className="w-3.5 h-3.5 shrink-0" />
            <input
              type="text"
              placeholder="Add tag & press Enter..."
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={addTag}
              className="w-full bg-transparent text-[12.5px] text-ink placeholder:text-ink-muted outline-none"
            />
          </div>
        </div>

        <textarea
          placeholder="Write freely — ideas, client chat notes, meeting recaps, or checklists..."
          value={draft.content}
          onChange={(e) => updateDraft((prev) => ({ ...prev, content: e.target.value }))}
          className={`flex-1 w-full bg-transparent text-ink-secondary placeholder:text-ink-muted outline-none resize-none ${
            compact ? 'min-h-[240px] text-[14.5px] leading-relaxed' : 'min-h-[340px] text-[15px] leading-[1.8]'
          }`}
        />
      </div>

      {!compact && (
        <div className="px-6 py-2.5 border-t border-line bg-subtle/25 flex items-center justify-between text-[11px] text-ink-muted">
          <span className="num">
            {draft.content.trim() ? `${draft.content.trim().split(/\s+/).length} words` : '0 words'}
          </span>
          <span>
            Press <kbd className="px-1.5 py-0.5 rounded bg-surface border border-line text-[10px] font-semibold">⌘S</kbd> to save
          </span>
        </div>
      )}
    </form>
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <PageContainer className="animate-fade-in">
      {/* DESKTOP: True Full-Height 2-Pane Frosted Glass Apple Notes / Notion Workspace */}
      <div className="hidden lg:flex h-[calc(100vh-112px)] min-h-[580px] bento-card overflow-hidden">
        {/* Left Pane (340px fixed) */}
        <aside className="w-[340px] shrink-0 border-r border-line/70 bg-white/35 dark:bg-white/[0.02] flex flex-col">
          <div className="p-4 border-b border-line/70 space-y-3 bg-white/45 dark:bg-white/[0.025] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h1 className="text-[17px] font-bold text-ink tracking-tight">Notes</h1>
                <span className="num text-[11.5px] font-medium text-ink-muted px-2 py-0.5 rounded-full bg-subtle">
                  {filteredNotes.length}
                </span>
              </div>
              <Button size="sm" leftIcon={Plus} onClick={() => startNewNote(false)}>
                New
              </Button>
            </div>

            <SearchInput
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search notes or tags..."
              className="!h-9"
            />

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(tag)}
                  className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium border whitespace-nowrap transition-colors ${
                    activeTag === tag
                      ? 'bg-ink text-surface border-ink'
                      : 'bg-surface text-ink-secondary border-line hover:text-ink'
                  }`}
                >
                  {tag === 'All' || tag === 'Pinned' ? tag : `#${tag}`}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-line/80">
            {filteredNotes.length > 0 ? (
              filteredNotes.map((note) => {
                const isActive = note._id === selectedId;
                return (
                  <div
                    key={note._id}
                    onClick={() => selectNote(note, false)}
                    className={`relative px-4 py-3.5 cursor-pointer transition-colors ${
                      isActive ? 'bg-accent-soft/55' : 'hover:bg-subtle/60'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-accent"
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <h3 className={`text-[13.5px] font-semibold truncate ${isActive ? 'text-accent' : 'text-ink'}`}>
                        {note.title || 'Untitled'}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleTogglePin(note); }}
                        aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
                        className={`p-0.5 rounded shrink-0 ${note.isPinned ? 'text-warning' : 'text-ink-muted hover:text-ink'}`}
                      >
                        <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    {note.content && (
                      <p className="text-[12px] text-ink-secondary mt-1 line-clamp-2 leading-snug">
                        {note.content}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <div className="flex items-center gap-1 min-w-0 truncate">
                        {(note.tags || []).slice(0, 2).map((t) => (
                          <Badge key={t} tone="neutral" className="text-[10px] py-0 px-1.5">
                            #{t}
                          </Badge>
                        ))}
                      </div>
                      <span className="num text-[10.5px] text-ink-muted shrink-0">
                        {formatRelativeDate(note.updatedAt || note.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-6 text-center text-[12.5px] text-ink-muted">
                No matching notes found.
              </div>
            )}
          </div>
        </aside>

        {/* Right Pane (flex-1 full-height editor) */}
        <section className="flex-1 min-w-0 bg-surface flex flex-col">
          {selectedId ? (
            renderEditorBody(false)
          ) : (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={StickyNote}
                title="Select a note to read or edit"
                description="Choose a note from the sidebar or start a fresh draft."
                action={
                  <Button leftIcon={Plus} onClick={() => startNewNote(false)}>
                    New Note
                  </Button>
                }
              />
            </div>
          )}
        </section>
      </div>

      {/* MOBILE FLUTTER NOTES LIST (< 768px) & TABLET (< lg) */}
      <div className="lg:hidden space-y-4 pb-[104px] md:pb-24">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5B67F1] md:text-accent">Personal · Notes</p>
            <h1 className="text-[24px] font-extrabold md:font-bold tracking-[-0.025em] text-[#1A2138] dark:text-white md:text-ink leading-tight">Notes</h1>
          </div>
          <button
            type="button"
            onClick={() => { Haptics.light(); startNewNote(true); }}
            className="inline-flex min-h-[40px] px-4 rounded-full bg-[#5B67F1] md:bg-accent text-white text-[13px] font-semibold items-center gap-1.5 shadow-[0_8px_20px_-6px_rgba(91,103,241,0.48)] active:scale-95 transition-transform shrink-0"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>New Note</span>
          </button>
        </div>

        {/* Sticky Compact Search Pill + Snap-Scroll Tag Chips */}
        <div className="sticky top-[calc(56px+env(safe-area-inset-top,0px))] md:top-[56px] z-20 -mx-4 px-4 py-2 bg-[#F5F6FA]/95 dark:bg-[#0F1423]/95 md:bg-canvas/90 backdrop-blur-md space-y-2.5">
          <div className="h-[46px] md:h-11 px-4 rounded-[16px] md:rounded-full bg-white dark:bg-[#1A2138] md:bg-surface border border-[#EEF0F6] dark:border-[#28324E] md:border-line focus-within:border-[#5B67F1] flex items-center gap-2 shadow-[0_6px_18px_-8px_rgba(26,33,56,0.08)] md:shadow-xs transition-all">
            <Search className="w-4 h-4 text-[#8E95A9] shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search notes or tags..."
              className="flex-1 min-w-0 bg-transparent text-[14.5px] text-ink placeholder:text-[#8E95A9] outline-none"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="w-6 h-6 rounded-full bg-subtle inline-flex items-center justify-center text-ink-muted"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-1 px-1">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => { Haptics.selection(); setActiveTag(tag); }}
                className={`snap-start min-h-[36px] md:min-h-[38px] px-3.5 rounded-full text-[12.5px] font-semibold border whitespace-nowrap transition-colors tap-scale ${
                  activeTag === tag
                    ? 'bg-[#5B67F1] md:bg-ink text-white md:text-surface border-[#5B67F1] md:border-ink shadow-[0_6px_16px_-4px_rgba(91,103,241,0.4)] md:shadow-none'
                    : 'bg-white dark:bg-[#1A2138] md:bg-surface text-[#6B7280] dark:text-[#9CA3B8] md:text-ink-secondary border-[#EEF0F6] dark:border-[#28324E] md:border-line'
                }`}
              >
                {tag === 'All' || tag === 'Pinned' ? tag : `#${tag}`}
              </button>
            ))}
          </div>
        </div>

        {/* Crisp Elevated Recent Notes Cards */}
        <div className="md:hidden text-[15px] font-bold text-[#1A2138] dark:text-white px-0.5 pt-1">
          Recent Notes
        </div>
        {filteredNotes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredNotes.map((note, idx) => (
              <InkWell
                key={note._id}
                haptic="light"
                onClick={() => selectNote(note, true)}
                className="w-full rounded-[20px] md:rounded-2xl bg-white dark:bg-[#1A2138] md:bg-surface border border-[#EEF0F6] dark:border-[#28324E] md:border-line shadow-[0_10px_28px_-8px_rgba(26,33,56,0.07)] md:shadow-xs p-4 text-left flex items-center md:flex-col md:items-stretch gap-3.5 md:gap-2"
              >
                <span className={`md:hidden w-[42px] h-[42px] rounded-2xl inline-flex items-center justify-center shrink-0 ${NOTE_PASTEL_TILES[idx % NOTE_PASTEL_TILES.length]}`}>
                  <StickyNote className="w-[19px] h-[19px]" strokeWidth={2.1} />
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14.5px] md:text-[15px] font-bold text-[#1A2138] dark:text-white md:text-ink truncate leading-snug">
                      {note.title || 'Untitled'}
                    </h3>
                    {note.isPinned && (
                      <Pin className="w-3.5 h-3.5 text-warning fill-current shrink-0 mt-0.5" />
                    )}
                  </div>
                  {note.content && (
                    <p className="text-[12.5px] md:text-[13px] text-[#6B7280] dark:text-[#9CA3B8] md:text-ink-secondary line-clamp-1 md:line-clamp-2 leading-relaxed">
                      {note.content}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap gap-1 min-w-0 truncate">
                      {(note.tags || []).slice(0, 2).map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-full bg-[#EEF0F6] dark:bg-[#28324E] md:bg-subtle text-[10px] font-semibold text-[#5B6278] dark:text-[#A3ACC4] md:text-ink-secondary">
                          #{t}
                        </span>
                      ))}
                    </div>
                    <span className="num text-[11px] font-medium text-[#8E95A9] shrink-0">
                      {formatRelativeDate(note.updatedAt || note.createdAt)}
                    </span>
                  </div>
                </div>
              </InkWell>
            ))}
          </div>
        ) : (
          <Card>
            <EmptyState
              icon={StickyNote}
              title="No notes yet"
              description="Start capturing ideas or lead chat summaries."
              action={<Button size="sm" leftIcon={Plus} onClick={() => startNewNote(true)}>New Note</Button>}
            />
          </Card>
        )}

      </div>

      {/* FULL-SCREEN DISTRACTION-FREE MOBILE EDITOR (< lg) — Portaled to body so parent transforms never trap fixed/keyboard layout! */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {mobileEditorOpen && (
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-label={selectedId === 'new' ? 'New Note' : 'Edit Note'}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.85 }}
              style={{
                height: '100dvh',
                paddingBottom: isKeyboardOpen ? `${keyboardHeight}px` : undefined,
              }}
              className="lg:hidden fixed inset-x-0 top-0 z-[9990] bg-surface flex flex-col will-change-transform"
            >
              {/* Native Top Bar */}
              <header
                className="shrink-0 px-3 pb-2.5 border-b border-line flex items-center justify-between gap-2 bg-surface/95 backdrop-blur-md"
                style={{ paddingTop: 'max(env(safe-area-inset-top, 0px), 0.75rem)' }}
              >
                <button
                  type="button"
                  onClick={handleMobileBack}
                  className="min-h-[42px] pl-1 pr-3 rounded-full inline-flex items-center gap-1 text-[14.5px] font-semibold text-ink active:bg-subtle"
                >
                  <ArrowLeft className="w-5 h-5" />
                  <span>{isDirty ? 'Done' : 'Notes'}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => { Haptics.selection(); updateDraft((prev) => ({ ...prev, isPinned: !prev.isPinned })); }}
                    aria-label="Pin note"
                    className={`w-10 h-10 rounded-full inline-flex items-center justify-center active:scale-90 ${
                      draft.isPinned ? 'bg-warning-soft text-warning' : 'text-ink-muted'
                    }`}
                  >
                    <Pin className={`w-[18px] h-[18px] ${draft.isPinned ? 'fill-current' : ''}`} />
                  </button>
                  {selectedId && selectedId !== 'new' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedId)}
                      aria-label="Delete note"
                      className="w-10 h-10 rounded-full text-negative inline-flex items-center justify-center active:scale-90"
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={(e) => handleSave(e, { closeAfter: true })}
                    className="min-h-[40px] px-4 rounded-full bg-[#5B67F1] text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 active:scale-95 shadow-sm"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" strokeWidth={2.5} />}
                    <span>Save</span>
                  </button>
                </div>
              </header>

              {/* Borderless Distraction-Free Canvas */}
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-3 [-webkit-overflow-scrolling:touch]">
                <input
                  type="text"
                  placeholder="Title"
                  value={draft.title}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full text-[24px] font-bold tracking-[-0.025em] bg-transparent text-ink placeholder:text-ink-muted outline-none"
                />

                <div className="flex flex-wrap items-center gap-1.5 pb-2.5 border-b border-line/70">
                  {draft.tags.map((tag) => (
                    <Badge key={tag} tone="accent" className="gap-1 min-h-[28px]">
                      #{tag}
                      <button
                        type="button"
                        onClick={() => updateDraft((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }))}
                        aria-label={`Remove ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </Badge>
                  ))}
                  <div className="inline-flex items-center gap-1 text-ink-muted min-w-[130px] flex-1">
                    <Hash className="w-3.5 h-3.5 shrink-0" />
                    <input
                      type="text"
                      placeholder="Add tag..."
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={addTag}
                      className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted outline-none"
                    />
                  </div>
                </div>

                <textarea
                  ref={mobileContentRef}
                  placeholder="Start typing..."
                  value={draft.content}
                  onChange={(e) => updateDraft((prev) => ({ ...prev, content: e.target.value }))}
                  className="flex-1 w-full min-h-[180px] bg-transparent text-[15.5px] leading-[1.7] text-ink placeholder:text-ink-muted outline-none resize-none"
                />
              </div>

              {/* Floating Formatting + Pastel Color-Dot Toolbar (Keyboard-Safe) */}
              <div className="shrink-0 px-4 py-2 bg-[#F5F6FA] dark:bg-[#0F1423] border-t border-line flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                <div className="inline-flex items-center gap-1 bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] rounded-full p-1 shrink-0">
                  <button type="button" onClick={() => insertFormat('**', '**')} aria-label="Bold" className="w-8 h-8 rounded-full hover:bg-subtle inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale">
                    <Bold className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => insertFormat('_', '_')} aria-label="Italic" className="w-8 h-8 rounded-full hover:bg-subtle inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale">
                    <Italic className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => insertFormat('- ')} aria-label="Bullet list" className="w-8 h-8 rounded-full hover:bg-subtle inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale">
                    <List className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => insertFormat('[ ] ')} aria-label="Checklist" className="w-8 h-8 rounded-full hover:bg-subtle inline-flex items-center justify-center text-[#1A2138] dark:text-white tap-scale">
                    <ListChecks className="w-4 h-4" />
                  </button>
                </div>

                <div className="inline-flex items-center gap-1.5 shrink-0">
                  {NOTE_COLOR_DOTS.map((c) => {
                    const active = draft.tags.includes(c.tag);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={`Tag ${c.tag}`}
                        onClick={() => {
                          Haptics.selection();
                          updateDraft((prev) => ({
                            ...prev,
                            tags: prev.tags.includes(c.tag)
                              ? prev.tags.filter((t) => t !== c.tag)
                              : [...prev.tags, c.tag],
                          }));
                        }}
                        className={`w-6 h-6 rounded-full ${c.swatch} tap-scale ${active ? 'ring-2 ring-offset-2 ring-[#5B67F1]' : 'opacity-80'}`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Keyboard-Safe Bottom Status + Thumb Save Footer */}
              <footer
                className="shrink-0 px-5 py-2.5 border-t border-line bg-surface flex items-center justify-between gap-3 text-[12px] text-ink-muted"
                style={{
                  paddingBottom: isKeyboardOpen
                    ? '0.6rem'
                    : 'max(env(safe-area-inset-bottom, 0px), 0.75rem)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="num shrink-0">
                    {draft.content.trim() ? `${draft.content.trim().split(/\s+/).length} words` : '0 words'}
                  </span>
                  {renderSaveState()}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {noteExtractText.length >= 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        Haptics.light();
                        setExtractOpen(true);
                      }}
                      className="h-8 px-3 rounded-full bg-[#EEF2FF] dark:bg-[#5B67F1]/22 text-[#4B56EC] dark:text-[#A5B4FC] text-[12px] font-semibold inline-flex items-center gap-1 shrink-0 active:scale-95"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Extract</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={(e) => handleSave(e, { closeAfter: false })}
                    className="h-8 px-3.5 rounded-full bg-[#1A2138] dark:bg-[#5B67F1] text-white text-[12px] font-semibold shrink-0 disabled:opacity-50 active:scale-95"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </footer>
            </Motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* 1-Tap AI Note → Actions Extractor */}
      <ResponsiveModal
        isOpen={extractOpen}
        onClose={() => setExtractOpen(false)}
        title="Extract Actions from Note"
        subtitle="AI detects Tasks, Expenses, Khata, Health & Goals"
        size="md"
      >
        <QuickCaptureBar
          key={extractOpen ? noteExtractText.slice(0, 60) : 'closed'}
          compact
          initialQuery={noteExtractText}
          onSaved={() => {
            queryClient.invalidateQueries();
            setExtractOpen(false);
          }}
        />
      </ResponsiveModal>
    </PageContainer>
  );
};

export default Notes;
