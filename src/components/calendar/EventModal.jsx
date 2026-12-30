import React, { useState, useEffect } from 'react';
import {
  Video, MapPin, Users, Trash2, ExternalLink, Check, Calendar, AlignLeft, Palette
} from 'lucide-react';
import { ResponsiveModal, Button, Input, Select } from '../ui/ds';
import MaterialSwitch from '../ui/MaterialSwitch';

const EVENT_COLORS = [
  { id: '9', name: 'Blue', hex: '#3F51B5' },
  { id: '7', name: 'Teal', hex: '#039BE5' },
  { id: '10', name: 'Green', hex: '#0B8043' },
  { id: '5', name: 'Amber', hex: '#F6BF26' },
  { id: '6', name: 'Orange', hex: '#F4511E' },
  { id: '11', name: 'Red', hex: '#D50000' },
  { id: '3', name: 'Violet', hex: '#8E24AA' },
];

const pad = (n) => String(n).padStart(2, '0');

const toDateInput = (dateObj) => {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const toTimeInput = (dateObj) => {
  const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(d.getTime())) return '10:00';
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const EventModal = ({
  isOpen,
  onClose,
  event = null,
  defaultDate = null,
  calendars = [],
  defaultCalendarId = 'primary',
  onSave,
  onDelete,
  saving = false,
}) => {
  const isEditing = Boolean(event?.id);
  const writableCalendars = calendars.filter((c) => c.accessRole !== 'reader' && c.id !== 'ics');

  const [title, setTitle] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('11:00');
  const [calendarId, setCalendarId] = useState(defaultCalendarId || 'primary');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [attendeesRaw, setAttendeesRaw] = useState('');
  const [addMeet, setAddMeet] = useState(false);
  const [colorId, setColorId] = useState('');
  const [sendUpdates, setSendUpdates] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (event) {
      setTitle(event.title || '');
      setAllDay(Boolean(event.allDay));
      if (event.allDay) {
        const s = String(event.start || '').slice(0, 10);
        setStartDate(s);
        setEndDate(s);
        setStartTime('10:00');
        setEndTime('11:00');
      } else {
        const s = new Date(event.start);
        const e = event.end ? new Date(event.end) : new Date(s.getTime() + 3600_000);
        setStartDate(toDateInput(s));
        setStartTime(toTimeInput(s));
        setEndDate(toDateInput(e));
        setEndTime(toTimeInput(e));
      }
      setCalendarId(event.calendarId || defaultCalendarId || 'primary');
      setLocation(event.location || '');
      setDescription(event.description || '');
      setAttendeesRaw(
        Array.isArray(event.attendees) ? event.attendees.map((a) => a.email).join(', ') : ''
      );
      setAddMeet(false);
      setColorId(event.colorId || '');
      setSendUpdates(false);
    } else {
      const base = defaultDate ? new Date(`${defaultDate}T10:00:00`) : new Date();
      if (!defaultDate) {
        base.setMinutes(0, 0, 0);
        base.setHours(base.getHours() + 1);
      }
      const endBase = new Date(base.getTime() + 3600_000);
      setTitle('');
      setAllDay(false);
      setStartDate(toDateInput(base));
      setStartTime(toTimeInput(base));
      setEndDate(toDateInput(endBase));
      setEndTime(toTimeInput(endBase));
      setCalendarId(writableCalendars[0]?.id || defaultCalendarId || 'primary');
      setLocation('');
      setDescription('');
      setAttendeesRaw('');
      setAddMeet(false);
      setColorId('');
      setSendUpdates(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, event, defaultDate]);

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!title.trim() || !startDate || saving) return;

    const attendees = attendeesRaw
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));

    let start;
    let end;
    if (allDay) {
      start = startDate;
      const eDate = endDate && endDate >= startDate ? endDate : startDate;
      const next = new Date(`${eDate}T00:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      end = next.toISOString().slice(0, 10);
    } else {
      start = new Date(`${startDate}T${startTime || '10:00'}:00`).toISOString();
      const rawEnd = new Date(`${endDate || startDate}T${endTime || '11:00'}:00`);
      const sMs = new Date(start).getTime();
      end = (rawEnd.getTime() > sMs ? rawEnd : new Date(sMs + 3600_000)).toISOString();
    }

    await onSave?.({
      calendarId,
      title: title.trim(),
      allDay,
      start,
      end,
      location: location.trim(),
      description: description.trim(),
      attendees,
      addMeet,
      colorId: colorId || undefined,
      sendUpdates: sendUpdates && attendees.length > 0 ? 'all' : 'none',
    });
  };

  const footer = (
    <div className="w-full flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {isEditing && onDelete && (
          <Button
            variant="danger"
            size="sm"
            leftIcon={Trash2}
            onClick={() => onDelete(event)}
            disabled={saving}
          >
            Delete
          </Button>
        )}
        {event?.htmlLink && (
          <a
            href={event.htmlLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 h-9 rounded-[10px] text-[12px] font-semibold text-accent hover:bg-accent-soft transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open in Google</span>
          </a>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button
          type="submit"
          form="lifeos-gcal-event-form"
          loading={saving}
          leftIcon={Check}
          disabled={!title.trim() || !startDate}
        >
          {isEditing ? 'Save Changes' : 'Create Event'}
        </Button>
      </div>
    </div>
  );

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Google Event' : 'New Google Calendar Event'}
      subtitle={isEditing ? event?.calendarName || 'Synced with Google Calendar' : 'Creates directly inside your Google Calendar'}
      size="lg"
      footer={footer}
    >
      <form id="lifeos-gcal-event-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Event Title"
          required
          autoFocus
          placeholder="e.g. Client Proposal Call, Deep Work Block"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {/* All-Day Switch + Calendar Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <div className="h-11 md:h-10 px-3.5 rounded-xl glass-well flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-ink">
              <Calendar className="w-4 h-4 text-accent" />
              All-day event
            </span>
            <MaterialSwitch checked={allDay} onChange={setAllDay} ariaLabel="Toggle all-day event" />
          </div>

          {writableCalendars.length > 0 && (
            <Select
              aria-label="Target calendar"
              value={calendarId}
              onChange={(e) => setCalendarId(e.target.value)}
              options={writableCalendars.map((c) => ({
                value: c.id,
                label: c.primary ? `${c.summary} (Primary)` : c.summary,
              }))}
            />
          )}
        </div>

        {/* Date / Time Row */}
        <div className={`grid gap-3 ${allDay ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
          <Input
            label="Start Date"
            type="date"
            required
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
            }}
            inputClassName="num"
          />
          {!allDay && (
            <Input
              label="Start Time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              inputClassName="num"
            />
          )}
          <Input
            label="End Date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            inputClassName="num"
          />
          {!allDay && (
            <Input
              label="End Time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              inputClassName="num"
            />
          )}
        </div>

        {/* Google Meet Toggle + Location */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-ink-secondary inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> Location
            </label>
            <input
              type="text"
              placeholder="Office, Zoom, or address"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="ds-input"
            />
          </div>

          <div className="flex flex-col justify-end">
            <div className="h-11 md:h-10 px-3.5 rounded-xl glass-well flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-ink">
                <Video className="w-4 h-4 text-positive" />
                {event?.meetLink ? 'Meet link attached' : 'Add Google Meet'}
              </span>
              {event?.meetLink ? (
                <a
                  href={event.meetLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[12px] font-semibold text-positive hover:underline"
                >
                  Join
                </a>
              ) : (
                <MaterialSwitch checked={addMeet} onChange={setAddMeet} ariaLabel="Add Google Meet" />
              )}
            </div>
          </div>
        </div>

        {/* Attendees + Send Invite Notice */}
        <div className="space-y-2">
          <label className="text-[12px] font-medium text-ink-secondary inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Guests (comma-separated emails)
          </label>
          <input
            type="text"
            placeholder="client@company.com, partner@example.com"
            value={attendeesRaw}
            onChange={(e) => setAttendeesRaw(e.target.value)}
            className="ds-input"
          />
          {attendeesRaw.trim().length > 0 && (
            <label className="inline-flex items-center gap-2 text-[12px] text-ink-secondary cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={sendUpdates}
                onChange={(e) => setSendUpdates(e.target.checked)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span>Send Google Calendar email invites to guests</span>
            </label>
          )}
        </div>

        {/* Color Picker */}
        <div className="space-y-1.5">
          <span className="text-[12px] font-medium text-ink-secondary inline-flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" /> Event Color
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setColorId('')}
              className={`h-7 px-2.5 rounded-full text-[11px] font-semibold border transition-all ${
                !colorId ? 'bg-accent-soft border-accent text-accent' : 'bg-subtle border-line text-ink-muted'
              }`}
            >
              Default
            </button>
            {EVENT_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                title={c.name}
                aria-label={c.name}
                onClick={() => setColorId(c.id)}
                className={`w-7 h-7 rounded-full transition-transform ${
                  colorId === c.id ? 'ring-2 ring-offset-2 ring-accent scale-110' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label className="text-[12px] font-medium text-ink-secondary inline-flex items-center gap-1.5">
            <AlignLeft className="w-3.5 h-3.5" /> Description / Notes
          </label>
          <textarea
            rows={3}
            placeholder="Agenda, links, or notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl glass-well text-[13.5px] text-ink placeholder:text-ink-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 resize-none"
          />
        </div>
      </form>
    </ResponsiveModal>
  );
};

export default EventModal;
