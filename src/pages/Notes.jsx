import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus, Pin, Trash2, StickyNote, Hash, X, Check, Loader2, Save
} from 'lucide-react';
import API from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  PageContainer, PageHeader, Card, SearchInput, Button, Badge, ResponsiveModal, EmptyState
} from '../components/ui/ds';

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
  const saveLock = useRef(false);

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

  const handleSave = async (e) => {
    e?.preventDefault?.();
    if ((!draft.title.trim() && !draft.content.trim()) || saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    try {
      const payload = {
        title: draft.title.trim() || 'Untitled',
        content: draft.content,
        isPinned: draft.isPinned,
        tags: draft.tags,
      };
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
      setIsDirty(false);
      setMobileEditorOpen(false);
    } catch {
      toast.error('Error saving note.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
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
      {/* DESKTOP: True Full-Height 2-Pane Apple Notes / Notion Workspace */}
      <div className="hidden lg:flex h-[calc(100vh-108px)] min-h-[580px] rounded-2xl border border-line bg-surface shadow-card overflow-hidden">
        {/* Left Pane (340px fixed) */}
        <aside className="w-[340px] shrink-0 border-r border-line bg-subtle/20 flex flex-col">
          <div className="p-4 border-b border-line space-y-3 bg-surface/80">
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

      {/* MOBILE & TABLET VIEW (PRESERVED) */}
      <div className="lg:hidden space-y-4">
        <PageHeader
          eyebrow="Personal · Knowledge"
          title="Notes"
          subtitle="Ideas, meeting notes, and client chat snippets."
          primaryAction={
            <Button leftIcon={Plus} onClick={() => startNewNote(true)}>
              New Note
            </Button>
          }
        />

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <SearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search notes or tags..."
            className="sm:max-w-xs"
          />
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setActiveTag(tag)}
                className={`h-8 px-3 rounded-full text-[12px] font-medium border whitespace-nowrap transition-colors ${
                  activeTag === tag
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-surface text-ink-secondary border-line'
                }`}
              >
                {tag === 'All' || tag === 'Pinned' ? tag : `#${tag}`}
              </button>
            ))}
          </div>
        </div>

        <Card className="overflow-hidden">
          {filteredNotes.length > 0 ? (
            <div className="divide-y divide-line">
              {filteredNotes.map((note) => (
                <div
                  key={note._id}
                  onClick={() => selectNote(note, true)}
                  className="p-4 cursor-pointer active:bg-subtle/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-ink truncate">
                      {note.title || 'Untitled'}
                    </h3>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleTogglePin(note); }}
                      aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
                      className={`p-1 rounded shrink-0 ${note.isPinned ? 'text-warning' : 'text-ink-muted'}`}
                    >
                      <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                  {note.content && (
                    <p className="text-[12.5px] text-ink-secondary mt-1 line-clamp-2 leading-snug">
                      {note.content}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <div className="flex flex-wrap gap-1">
                      {(note.tags || []).slice(0, 3).map((t) => (
                        <span key={t} className="text-[10.5px] text-ink-muted">#{t}</span>
                      ))}
                    </div>
                    <span className="num text-[10.5px] text-ink-muted">
                      {formatRelativeDate(note.updatedAt || note.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={StickyNote}
              title="No notes yet"
              description="Start capturing ideas or lead chat summaries."
              action={<Button size="sm" leftIcon={Plus} onClick={() => startNewNote(true)}>New Note</Button>}
            />
          )}
        </Card>
      </div>

      {/* Mobile Bottom Sheet Editor */}
      <ResponsiveModal
        isOpen={mobileEditorOpen}
        onClose={() => setMobileEditorOpen(false)}
        title={selectedId === 'new' ? 'New Note' : 'Edit Note'}
        size="lg"
      >
        {renderEditorBody(true)}
      </ResponsiveModal>
    </PageContainer>
  );
};

export default Notes;
