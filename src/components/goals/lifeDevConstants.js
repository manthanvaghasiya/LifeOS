import {
  Briefcase, HeartPulse, Wallet, BookOpen, MessageSquare, Brain, Users, Sparkles,
} from 'lucide-react';

export const LIFE_AREAS = [
  {
    id: 'Communication',
    label: 'Communication',
    icon: MessageSquare,
    well: 'bg-sky-50 text-sky-600 dark:bg-sky-500/18 dark:text-sky-300',
    badge: 'bg-sky-100/80 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
    bar: 'bg-sky-500',
  },
  {
    id: 'Health & Fitness',
    label: 'Health & Fitness',
    icon: HeartPulse,
    well: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/18 dark:text-emerald-300',
    badge: 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  {
    id: 'Career & Business',
    label: 'Career & Business',
    icon: Briefcase,
    well: 'bg-indigo-50 text-[#5B67F1] dark:bg-[#5B67F1]/20 dark:text-[#98A0FB]',
    badge: 'bg-indigo-100/80 text-[#4F46E5] dark:bg-[#5B67F1]/25 dark:text-[#A5B4FC]',
    bar: 'bg-[#5B67F1]',
  },
  {
    id: 'Wealth & Finance',
    label: 'Wealth & Finance',
    icon: Wallet,
    well: 'bg-amber-50 text-amber-600 dark:bg-amber-500/18 dark:text-amber-300',
    badge: 'bg-amber-100/80 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  {
    id: 'Skills & Learning',
    label: 'Skills & Learning',
    icon: BookOpen,
    well: 'bg-violet-50 text-violet-600 dark:bg-violet-500/18 dark:text-violet-300',
    badge: 'bg-violet-100/80 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
    bar: 'bg-violet-500',
  },
  {
    id: 'Mindset & Habits',
    label: 'Mindset & Habits',
    icon: Brain,
    well: 'bg-rose-50 text-rose-500 dark:bg-rose-500/18 dark:text-rose-300',
    badge: 'bg-rose-100/80 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
  {
    id: 'Relationships',
    label: 'Relationships',
    icon: Users,
    well: 'bg-pink-50 text-pink-600 dark:bg-pink-500/18 dark:text-pink-300',
    badge: 'bg-pink-100/80 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300',
    bar: 'bg-pink-500',
  },
  {
    id: 'General',
    label: 'General',
    icon: Sparkles,
    well: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
    badge: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
    bar: 'bg-slate-500',
  },
];

export const getLifeAreaMeta = (areaId) =>
  LIFE_AREAS.find((a) => a.id === areaId) || LIFE_AREAS[LIFE_AREAS.length - 1];

export const LIFE_DEV_STARTERS = [
  {
    title: 'Speak clearly & confidently in meetings',
    lifeArea: 'Communication',
    notes: '10 min daily articulation + clear voice & pauses',
  },
  {
    title: 'Stay fit, strong & energetic daily',
    lifeArea: 'Health & Fitness',
    notes: 'Daily exercise, 8k–10k steps, 3L water & 7.5h sleep',
  },
  {
    title: 'Grow business & close bigger deals',
    lifeArea: 'Career & Business',
    notes: 'Consistent LinkedIn outreach, Upwork chats & cold calls',
  },
  {
    title: 'Build disciplined wealth & SIP habit',
    lifeArea: 'Wealth & Finance',
    notes: 'Track every rupee, monthly SIPs, smart IPO discipline',
  },
  {
    title: 'Read & learn one useful skill daily',
    lifeArea: 'Skills & Learning',
    notes: '20 min reading or learning before scrolling',
  },
  {
    title: 'Stay calm, grateful & mentally sharp',
    lifeArea: 'Mindset & Habits',
    notes: 'Morning prayer, gratitude & avoid daytime sleep',
  },
  {
    title: 'Nurture strong family & friend bonds',
    lifeArea: 'Relationships',
    notes: 'Give real presence & time to the people who matter',
  },
];
