import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plus, Pin, Trash2, StickyNote, Hash, X, Check, Loader2 } from 'lucide-react';
import API from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageContainer, PageHeader, Card, SearchInput, Button, Badge, ResponsiveModal, EmptyState } from '../components/ui/ds';

const EMPTY_DRAFT = { title: '', content: '', isPinned: false, tags: [] };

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
    const set = new Set(['All']);
    notes.forEach((n) => (n.tags || []).forEach((t) => t && set.add(t)));
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (activeTag !== 'All' && !(n.tags || []).includes(activeTag)) return false;
        if (!q) return true;
        return `${n.title || ''} ${n.content || ''} ${(n.tags || []).join(' ')}`.toLowerCase().includes(q);
      })
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
  }, [notes, searchTerm, activeTag]);

  const selectNote = (note, openMobile = false) => {
    setSelectedId(note._id);
    setDraft({
      title: note.title || '',
      content: note.content || '',
      isPinned: Boolean(note.isPinned),
      tags: Array.isArray(note.tags) ? note.tags : [],
    });
    setTagInput('');
    if (openMobile) setMobileEditorOpen(true);
  };

  const startNewNote = (openMobile = false) => {
    setSelectedId('new');
    setDraft(EMPTY_DRAFT);
    setTagInput('');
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
        toast.success('Note saved.');
      } else {
        const res = await API.post('/notes', payload);
        setNotes((prev) => [res.data, ...prev]);
        setSelectedId(res.data._id);
        toast.success('Note created.');
      }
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
          else startNewNote(false);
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
      if (!draft.tags.includes(t)) setDraft((prev) => ({ ...prev, tags: [...prev.tags, t] }));
      setTagInput('');
    }
  };

  const EditorFields = () => (
    <form onSubmit={handleSave} className="flex flex-col h-full gap-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
        <span className="text-[11.5px] font-medium text-ink-muted">
          {selectedId === 'new' ? 'New draft' : 'Editing note'}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDraft((prev) => ({ ...prev, isPinned: !prev.isPinned }))}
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
          <Button type="submit" size="sm" loading={saving} leftIcon={Check}>
            Save
          </Button>
        </div>
      </div>

      <input
        type="text"
        placeholder="Untitled note"
        value={draft.title}
        onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
        className="w-full text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] bg-transparent text-ink placeholder:text-ink-muted outline-none"
      />

      <textarea
        placeholder="Write freely — ideas, client chat notes, or checklists..."
        value={draft.content}
        onChange={(e) => setDraft((prev) => ({ ...prev, content: e.target.value }))}
        className="flex-1 min-h-[240px] w-full text-[14.5px] leading-relaxed bg-transparent text-ink-secondary placeholder:text-ink-muted outline-none resize-none"
      />

      <div className="pt-3 border-t border-line flex flex-wrap items-center gap-2">
        {draft.tags.map((tag) => (
          <Badge key={tag} tone="accent" className="gap-1">
            #{tag}
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, tags: prev.tags.filter((t) => t !== tag) }))}
              aria-label={`Remove ${tag}`}
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
        <div className="inline-flex items-center gap-1.5 text-ink-muted flex-1 min-w-[120px]">
          <Hash className="w-3.5 h-3.5 shrink-0" />
          <input
            type="text"
            placeholder="Add tag & press Enter"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={addTag}
            className="w-full bg-transparent text-[12.5px] text-ink placeholder:text-ink-muted outline-none"
          />
        </div>
      </div>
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
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Personal · Knowledge"
        title="Notes"
        subtitle="Ideas, meeting notes, and client chat snippets."
        primaryAction={
          <Button
            leftIcon={Plus}
            onClick={() => startNewNote(window.innerWidth < 1024)}
          >
            New Note
          </Button>
        }
      />

      {/* Search + Tag Filter Pills */}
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
                  : 'bg-surface text-ink-secondary border-line hover:text-ink'
              }`}
            >
              {tag === 'All' ? 'All' : `#${tag}`}
            </button>
          ))}
        </div>
      </div>

      {/* Modern 2-Pane Desktop Layout (List Sidebar + Distraction-Free Editor) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[540px]">
        {/* Left List */}
        <Card className="lg:col-span-4 overflow-hidden flex flex-col max-h-[68vh]">
          {filteredNotes.length > 0 ? (
            <div className="divide-y divide-line overflow-y-auto flex-1">
              {filteredNotes.map((note) => {
                const isActive = note._id === selectedId;
                return (
                  <div
                    key={note._id}
                    onClick={() => selectNote(note, window.innerWidth < 1024)}
                    className={`p-4 cursor-pointer transition-colors ${
                      isActive ? 'bg-accent-soft/60' : 'hover:bg-subtle/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className={`text-[13.5px] font-semibold truncate ${isActive ? 'text-accent' : 'text-ink'}`}>
                        {note.title || 'Untitled'}
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleTogglePin(note); }}
                        aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
                        className={`p-1 rounded shrink-0 ${note.isPinned ? 'text-warning' : 'text-ink-muted hover:text-ink'}`}
                      >
                        <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    {note.content && (
                      <p className="text-[12px] text-ink-secondary mt-1 line-clamp-2 leading-snug">
                        {note.content}
                      </p>
                    )}
                    {note.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {note.tags.slice(0, 3).map((t) => (
                          <span key={t} className="text-[10.5px] text-ink-muted">#{t}</span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={StickyNote}
              title="No notes yet"
              description="Start capturing ideas or lead chat summaries."
              action={<Button size="sm" leftIcon={Plus} onClick={() => startNewNote(window.innerWidth < 1024)}>New Note</Button>}
            />
          )}
        </Card>

        {/* Right Distraction-Free Editor (Desktop) */}
        <Card className="hidden lg:flex lg:col-span-8 p-6 flex-col">
          {EditorFields()}
        </Card>
      </div>

      {/* Mobile Bottom Sheet Editor */}
      <ResponsiveModal
        isOpen={mobileEditorOpen}
        onClose={() => setMobileEditorOpen(false)}
        title={selectedId === 'new' ? 'New Note' : 'Edit Note'}
        size="lg"
      >
        {EditorFields()}
      </ResponsiveModal>
    </PageContainer>
  );
};

export default Notes;
