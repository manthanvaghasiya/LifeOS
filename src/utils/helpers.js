// Currency Formatter (Indian Rupee)
export const formatCurrency = (amount) => {
  if (amount === undefined || amount === null) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
};

// Date Formatter (e.g., "24 Dec, 2025")
export const formatDate = (dateString) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
};

// Format 24-hour "HH:MM" (or range like "11–5") into clean 12-hour AM/PM ("1:00 PM", "9:15 AM")
export const formatTime12h = (raw) => {
  if (!raw) return '';
  const str = String(raw).trim();
  if (!str) return '';
  if (/\b(am|pm)\b/i.test(str)) return str;
  const match = str.match(/^(\d{1,2}):(\d{2})$/);
  if (match) {
    let h = Number(match[1]);
    const m = match[2];
    if (h >= 0 && h <= 23) {
      const period = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${h}:${m} ${period}`;
    }
  }
  return str;
};

// Color Generator for Avatar placeholders
export const stringToColor = (string) => {
  let hash = 0;
  for (let i = 0; i < string.length; i++) {
    hash = string.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00ffffff).toString(16).toUpperCase();
  return '#' + '00000'.substring(0, 6 - c.length) + c;
};