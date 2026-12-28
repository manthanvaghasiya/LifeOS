export const ROUTINE_CATEGORIES = [
  'Operations',
  'Finance',
  'Sales & Leads',
  'Freelance',
  'Marketing',
  'Comms',
  'General',
];

export const SHORTCUT_OPTIONS = [
  { value: '', label: 'No shortcut' },
  { value: '/', label: 'Dashboard (/)' },
  { value: '/transactions', label: 'Finance (/transactions)' },
  { value: '/transactions?tab=khata', label: 'Business Khata (/transactions?tab=khata)' },
  { value: '/assets?tab=ipos', label: 'Investor Cockpit / IPOs (/assets?tab=ipos)' },
  { value: '/notes', label: 'Notes / Leads (/notes)' },
  { value: '/goals', label: 'Goals (/goals)' },
  { value: '/habits', label: 'Habits (/habits)' },
];

export const SHORTCUT_LABELS = {
  '/': 'Dashboard',
  '/transactions': 'Open Finance',
  '/transactions?tab=khata': 'Open Khata',
  '/assets?tab=ipos': 'Open IPOs',
  '/transactions?tab=ipo': 'Open IPOs',
  '/notes': 'Open Notes',
  '/goals': 'Open Goals',
  '/habits': 'Open Habits',
};

export const CATEGORY_STYLES = {
  Operations: 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60',
  Finance: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-800/60',
  'Sales & Leads': 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-800/60',
  Freelance: 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/60',
  Marketing: 'bg-fuchsia-50 dark:bg-fuchsia-900/30 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-200/70 dark:border-fuchsia-800/60',
  Comms: 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 border-teal-200/70 dark:border-teal-800/60',
  General: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export const PRIORITY_STYLES = {
  High: 'bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
  Medium: 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  Low: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
};

export const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

export const getLocalDateStr = (dateObj = new Date()) => {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const shiftDateStr = (dateStr, deltaDays) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateStr(dt);
};

export const formatDisplayDate = (dateStr, todayStr) => {
  if (dateStr === todayStr) return 'Today';
  if (dateStr === shiftDateStr(todayStr, -1)) return 'Yesterday';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
};
