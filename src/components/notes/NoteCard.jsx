import React from 'react';
import { Pin, Trash2, Calendar, Hash } from 'lucide-react';
import { Badge } from '../ui/ds';

const NoteCard = ({ note, onEdit, onTogglePin, onDelete }) => (
  <div
    onClick={onEdit}
    className="group relative p-5 rounded-2xl bg-surface border border-line shadow-card hover:border-accent/35 hover:shadow-elevated transition-all duration-150 cursor-pointer flex flex-col h-60 overflow-hidden"
  >
    <div className="flex justify-between items-start mb-3 shrink-0">
      <span className="num text-[11px] font-medium text-ink-muted flex items-center gap-1.5">
        <Calendar className="w-3 h-3" />
        {new Date(note.createdAt).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}
      </span>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onTogglePin(e, note);
        }}
        aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
        className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all ${
          note.isPinned
            ? 'bg-warning-soft text-warning'
            : 'text-ink-muted hover:text-ink hover:bg-subtle lg:opacity-0 lg:group-hover:opacity-100'
        }`}
      >
        <Pin className={`w-3.5 h-3.5 ${note.isPinned ? 'fill-current' : ''}`} />
      </button>
    </div>

    <div className="flex-1 overflow-hidden mb-2">
      {note.title && (
        <h3 className="font-semibold text-ink text-[15px] mb-1.5 leading-snug line-clamp-2">
          {note.title}
        </h3>
      )}
      <p className="text-[13px] text-ink-secondary leading-relaxed line-clamp-4 whitespace-pre-wrap">
        {note.content}
      </p>
    </div>

    <div className="mt-auto shrink-0 pt-3 border-t border-line/70 flex items-center justify-between gap-2">
      <div className="flex flex-wrap gap-1 min-w-0 truncate">
        {(note.tags || []).slice(0, 2).map((tag, i) => (
          <Badge key={i} tone="neutral" className="text-[10px]">
            <Hash className="w-2.5 h-2.5 opacity-60" /> {tag}
          </Badge>
        ))}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(e, note._id);
        }}
        aria-label="Delete note"
        className="w-7 h-7 rounded-lg text-ink-muted hover:text-negative hover:bg-negative-soft inline-flex items-center justify-center lg:opacity-0 lg:group-hover:opacity-100 transition-all shrink-0"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
);

export default NoteCard;
