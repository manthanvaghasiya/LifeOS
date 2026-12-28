export const INVESTMENT_TYPES = [
  'SIP',
  'IPO',
  'Stocks',
  'Mutual Fund',
  'Gold',
  'FD',
  'Liquid Fund',
  'Crypto',
];

export const PAYMENT_MODES = ['Bank', 'Cash', 'Investment'];
export const TRANSACTION_SCOPES = ['personal', 'business'];
export const TRANSACTION_TYPES = ['expense', 'income', 'transfer'];

export const toLocalDateKey = (input = new Date()) => {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
