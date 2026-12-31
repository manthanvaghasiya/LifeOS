import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight, Target, Bell, Moon, Sun, CalendarDays, Database,
  Tags, Sparkles, Shield, LogOut, Pencil, Camera, User, Mail,
  Lock, Trash2, AlertTriangle, Trophy,
} from 'lucide-react';
import API from '../../services/api';
import calendarApi from '../../services/calendarApi';
import { loadReminderSettings } from '../../utils/reminders';
import { getQueueSummary } from '../../utils/offlineQueue';
import { Haptics } from '../../utils/haptics';
import MaterialSwitch from '../ui/MaterialSwitch';
import ModalBottomSheet from '../ui/ModalBottomSheet';
import { Button, Input, ProgressBar } from '../ui/ds';
import CalendarSettingsTab from './CalendarSettingsTab';
import DataBackupTab from './DataBackupTab';
import RemindersSettings from './RemindersSettings';
import AiKeysSettings from './AiKeysSettings';
import SecuritySettingsTab from './SecuritySettingsTab';

const SHEET_TITLES = {
  reminders: 'Notifications & Reminders',
  calendar: 'Google Calendar Sync',
  backup: 'Data & Backup',
  categories: 'Categories & Wallets',
  ai: 'AI Keys & Failover',
  security: 'App Lock PIN & Security',
  profile: 'Security & Profile',
};

const SettingsRow = ({ icon, iconTone, label, right, onClick, to }) => {
  const IconEl = icon;
  const inner = (
    <div className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 w-full text-left transition-colors active:bg-[#F5F6FA] dark:active:bg-white/[0.04]">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className={`w-9 h-9 rounded-[12px] inline-flex items-center justify-center shrink-0 ${iconTone}`}>
          <IconEl className="w-[18px] h-[18px]" strokeWidth={2.05} />
        </div>
        <span className="text-[15px] font-medium text-[#1A2138] dark:text-white truncate">
          {label}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {right}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} onClick={() => Haptics.selection()} className="block w-full">
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className="block w-full">
      {inner}
    </button>
  );
};

const MobileProfileHub = ({
  user,
  theme,
  toggleTheme,
  logout,
  initialSheet = null,
  formData,
  setFormData,
  imagePreview,
  handleImageChange,
  handleUpdate,
  handleDeleteAccount,
  saving,
  xpProgress,
  currentXP,
  requiredXP,
  bankAccounts,
  expenseCategories,
  incomeCategories,
  investmentTypes,
  removeCategory,
}) => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const [activeSheet, setActiveSheet] = useState(
    initialSheet && SHEET_TITLES[initialSheet] ? initialSheet : null
  );
  const [prevInitialSheet, setPrevInitialSheet] = useState(initialSheet);
  const [logoutSheetOpen, setLogoutSheetOpen] = useState(false);
  const [stats, setStats] = useState({ tasks: 0, goals: 0, streak: 0 });
  const [calConnected, setCalConnected] = useState(false);
  const [reminderCount, setReminderCount] = useState(0);
  const [unsyncedCount, setUnsyncedCount] = useState(0);

  // Sync deep-link ?tab=... cleanly during render (no cascading effect)
  if (initialSheet !== prevInitialSheet) {
    setPrevInitialSheet(initialSheet);
    if (initialSheet && SHEET_TITLES[initialSheet]) {
      setActiveSheet(initialSheet);
    }
  }

  useEffect(() => {
    let alive = true;

    const loadSummary = async () => {
      try {
        const list = loadReminderSettings();
        if (alive) setReminderCount(list.filter((r) => r.enabled).length);
      } catch {
        // Ignore storage error
      }

      try {
        const q = await getQueueSummary();
        if (alive) setUnsyncedCount((q?.pending || 0) + (q?.failed || 0));
      } catch {
        // Ignore queue error
      }

      const [tasksRes, goalsRes, habitsRes, calRes] = await Promise.all([
        API.get('/tasks').catch(() => ({ data: [] })),
        API.get('/goals').catch(() => ({ data: [] })),
        API.get('/habits').catch(() => ({ data: [] })),
        calendarApi.getStatus().catch(() => null),
      ]);

      if (!alive) return;

      const tasks = Array.isArray(tasksRes.data) ? tasksRes.data : [];
      const goals = Array.isArray(goalsRes.data) ? goalsRes.data : [];
      const habits = Array.isArray(habitsRes.data) ? habitsRes.data : [];

      setStats({
        tasks: tasks.filter((t) => !t.isCompleted).length,
        goals: goals.filter((g) => g.status !== 'completed' && g.progress !== 100).length || goals.length,
        streak: habits.reduce((max, h) => Math.max(max, Number(h.streak) || 0), 0),
      });
      setCalConnected(Boolean(calRes?.connected));
    };

    loadSummary();
    return () => { alive = false; };
  }, [activeSheet]);

  const openSheet = (key) => {
    Haptics.selection();
    setActiveSheet(key);
  };

  const handleConfirmLogout = () => {
    Haptics.medium();
    setLogoutSheetOpen(false);
    logout();
    navigate('/', { replace: true });
  };

  const avatarSrc = imagePreview || user?.avatar || null;
  const userInitial = (user?.name || 'M').trim().charAt(0).toUpperCase();

  return (
    <div className="md:hidden min-h-[100dvh] bg-[#F5F6FA] dark:bg-[#0F1423] pb-[104px] animate-fade-in">
      {/* 1. Signature Deep Midnight Navy Profile Header */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#1A2138] to-[#232D4B] rounded-b-[32px] pt-[calc(env(safe-area-inset-top,0px)+20px)] pb-6 px-5 text-white shadow-lg">
        {/* Subtle indigo radial glow accent */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-14 w-52 h-52 rounded-full bg-[#5B67F1]/25 blur-3xl"
        />

        <div className="relative z-10">
          {/* Top Row: 64px Avatar + 40px Edit Button */}
          <div className="flex items-start justify-between gap-4">
            <button
              type="button"
              onClick={() => openSheet('profile')}
              aria-label="Edit profile"
              className="w-16 h-16 rounded-full border-2 border-white/80 bg-gradient-to-br from-[#5B67F1] to-[#7B83F8] flex items-center justify-center overflow-hidden shadow-md tap-scale shrink-0"
            >
              {avatarSrc ? (
                <img src={avatarSrc} alt={user?.name || 'User'} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[24px] font-bold text-white">{userInitial}</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => openSheet('profile')}
              aria-label="Edit profile & security"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 inline-flex items-center justify-center text-white/90 tap-scale"
            >
              <Pencil className="w-[17px] h-[17px]" strokeWidth={2.1} />
            </button>
          </div>

          {/* User Identity */}
          <div className="mt-4">
            <h1 className="text-[22px] font-bold tracking-[-0.02em] leading-tight truncate">
              {user?.name || 'LifeOS User'}
            </h1>
            <p className="text-[13px] text-slate-300 mt-0.5 truncate">
              {user?.email || ''}
            </p>
          </div>

          {/* Embedded 3-Column Frosted Stats Card */}
          <div className="mt-5 grid grid-cols-3 divide-x divide-white/10 bg-white/[0.08] border border-white/10 rounded-[18px] py-3.5 text-center backdrop-blur-sm">
            <Link to="/routine?tab=tasks" onClick={() => Haptics.light()} className="px-2 tap-scale">
              <div className="num text-[19px] font-bold text-white leading-none">{stats.tasks}</div>
              <div className="text-[11px] font-medium text-slate-300 mt-1">Tasks</div>
            </Link>
            <Link to="/routine?tab=goals" onClick={() => Haptics.light()} className="px-2 tap-scale">
              <div className="num text-[19px] font-bold text-white leading-none">{stats.goals}</div>
              <div className="text-[11px] font-medium text-slate-300 mt-1">Goals</div>
            </Link>
            <Link to="/habits" onClick={() => Haptics.light()} className="px-2 tap-scale">
              <div className="num text-[19px] font-bold text-white leading-none">{stats.streak}</div>
              <div className="text-[11px] font-medium text-slate-300 mt-1">Days Streak</div>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Grouped Settings List */}
      <div className="px-4 mt-5 space-y-4">
        <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] divide-y divide-[#F1F3F9] dark:divide-[#28324E] m-card-shadow overflow-hidden">
          <SettingsRow
            icon={Target}
            iconTone="bg-[#EEF2FF] text-[#5B67F1] dark:bg-[#5B67F1]/20 dark:text-[#98A0FB]"
            label="My Goals"
            to="/routine?tab=goals"
            right={<ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />}
          />

          <SettingsRow
            icon={Bell}
            iconTone="bg-[#FFF7ED] text-[#F59E0B] dark:bg-amber-500/20 dark:text-amber-300"
            label="Notifications & Reminders"
            onClick={() => openSheet('reminders')}
            right={
              <>
                {reminderCount > 0 && (
                  <span className="num min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#F59E0B] text-white text-[11px] font-bold inline-flex items-center justify-center">
                    {reminderCount}
                  </span>
                )}
                <ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />
              </>
            }
          />

          <div className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-[12px] bg-[#F5F3FF] text-[#7C3AED] dark:bg-violet-500/20 dark:text-violet-300 inline-flex items-center justify-center shrink-0">
                {theme === 'dark' ? (
                  <Moon className="w-[18px] h-[18px]" strokeWidth={2.05} />
                ) : (
                  <Sun className="w-[18px] h-[18px]" strokeWidth={2.05} />
                )}
              </div>
              <span className="text-[15px] font-medium text-[#1A2138] dark:text-white truncate">
                Appearance
              </span>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-[13px] font-medium text-[#8E95A9]">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
              <MaterialSwitch
                checked={theme === 'dark'}
                onChange={() => { Haptics.selection(); toggleTheme(); }}
                activeColor="bg-[#5B67F1]"
                ariaLabel="Toggle dark mode"
              />
            </div>
          </div>

          <SettingsRow
            icon={CalendarDays}
            iconTone="bg-[#EFF6FF] text-[#2563EB] dark:bg-blue-500/20 dark:text-blue-300"
            label="Google Calendar Sync"
            onClick={() => openSheet('calendar')}
            right={
              <>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    calConnected
                      ? 'bg-[#ECFDF5] text-[#10B981] dark:bg-emerald-500/20 dark:text-emerald-300'
                      : 'bg-[#F5F6FA] text-[#8E95A9] dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {calConnected ? 'Synced' : 'Off'}
                </span>
                <ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />
              </>
            }
          />
        </div>

        <div className="rounded-[22px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] divide-y divide-[#F1F3F9] dark:divide-[#28324E] m-card-shadow overflow-hidden">
          <SettingsRow
            icon={Database}
            iconTone="bg-[#ECFDF5] text-[#10B981] dark:bg-emerald-500/20 dark:text-emerald-300"
            label="Data & Backup"
            onClick={() => openSheet('backup')}
            right={<ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />}
          />

          <SettingsRow
            icon={Tags}
            iconTone="bg-[#F1F5F9] text-[#475569] dark:bg-slate-500/20 dark:text-slate-300"
            label="Categories & Wallets"
            onClick={() => openSheet('categories')}
            right={<ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />}
          />

          <SettingsRow
            icon={Sparkles}
            iconTone="bg-[#EEF2FF] text-[#5B67F1] dark:bg-[#5B67F1]/20 dark:text-[#98A0FB]"
            label="AI Keys & Failover"
            onClick={() => openSheet('ai')}
            right={<ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />}
          />

          <SettingsRow
            icon={Shield}
            iconTone="bg-[#FEF2F2] text-[#EF4444] dark:bg-rose-500/20 dark:text-rose-300"
            label="App Lock PIN & Security"
            onClick={() => openSheet('security')}
            right={<ChevronRight className="w-[18px] h-[18px] text-[#9CA3AF]" />}
          />
        </div>

        {/* 3. Polished Sign-Out Button */}
        <button
          type="button"
          onClick={() => { Haptics.light(); setLogoutSheetOpen(true); }}
          className="w-full h-[52px] rounded-[18px] bg-white dark:bg-[#1A2138] border border-[#EEF0F6] dark:border-[#28324E] text-[#EF4444] text-[15px] font-semibold flex items-center justify-center gap-2 m-card-shadow tap-scale"
        >
          <LogOut className="w-[18px] h-[18px]" strokeWidth={2.2} />
          <span>Log Out</span>
        </button>

        <p className="text-center text-[11px] font-medium text-[#8E95A9] pt-1">
          LifeOS · Level {user?.level || 1} ({currentXP}/{requiredXP} XP)
        </p>
      </div>

      {/* Settings Sub-View Bottom Sheet */}
      <ModalBottomSheet
        isOpen={Boolean(activeSheet)}
        onClose={() => setActiveSheet(null)}
        title={SHEET_TITLES[activeSheet] || 'Settings'}
      >
        <div className="p-4 pb-8 space-y-4">
          {activeSheet === 'reminders' && <RemindersSettings />}
          {activeSheet === 'calendar' && <CalendarSettingsTab />}
          {activeSheet === 'ai' && <AiKeysSettings />}
          {activeSheet === 'security' && <SecuritySettingsTab />}
          {activeSheet === 'backup' && (
            <DataBackupTab
              section="backup"
              bankAccounts={bankAccounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              investmentTypes={investmentTypes}
              removeCategory={removeCategory}
            />
          )}
          {activeSheet === 'categories' && (
            <DataBackupTab
              section="categories"
              bankAccounts={bankAccounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              investmentTypes={investmentTypes}
              removeCategory={removeCategory}
            />
          )}
          {activeSheet === 'profile' && (
            <form onSubmit={handleUpdate} className="space-y-4">
              <div className="flex items-center gap-3.5 p-3.5 rounded-[18px] bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#EEF0F6] dark:border-[#28324E]">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-14 h-14 rounded-full shrink-0"
                  aria-label="Change avatar"
                >
                  <span className="w-full h-full rounded-full bg-[#EEF2FF] text-[#5B67F1] font-bold text-lg flex items-center justify-center overflow-hidden border-2 border-white shadow-xs">
                    {avatarSrc ? (
                      <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <span>{userInitial}</span>
                    )}
                  </span>
                  <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white border border-[#E2E6F0] shadow-xs flex items-center justify-center">
                    <Camera className="w-3 h-3 text-[#1A2138]" />
                  </span>
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1 font-bold text-[#1A2138] dark:text-white">
                      <Trophy className="w-3.5 h-3.5 text-amber-500" /> Level {user?.level || 1}
                    </span>
                    <span className="num text-[#8E95A9]">{currentXP}/{requiredXP} XP</span>
                  </div>
                  <ProgressBar value={xpProgress} tone="accent" label="XP progress" />
                </div>
              </div>

              <div className="space-y-3">
                <Input
                  label="Full Name"
                  leftIcon={User}
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                />
                <Input
                  label="Email Address"
                  type="email"
                  leftIcon={Mail}
                  value={formData.email}
                  onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                />
                <Input
                  label="New Password"
                  type="password"
                  leftIcon={Lock}
                  placeholder="Leave blank to keep current"
                  value={formData.password}
                  onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                />
              </div>

              <Button type="submit" loading={saving} className="w-full min-h-[48px] rounded-full">
                Save Changes
              </Button>

              <div className="pt-3 border-t border-[#EEF0F6] dark:border-[#28324E]">
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="w-full h-[46px] rounded-[16px] bg-[#FEF2F2] dark:bg-rose-500/15 text-[#EF4444] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 tap-scale"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Account</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </ModalBottomSheet>

      {/* Polished Sign-Out Confirmation Sheet */}
      <ModalBottomSheet
        isOpen={logoutSheetOpen}
        onClose={() => setLogoutSheetOpen(false)}
        title="Sign out of LifeOS?"
      >
        <div className="p-5 pb-7 space-y-5">
          <div className="flex items-start gap-3 p-4 rounded-[18px] bg-[#F5F6FA] dark:bg-[#0F1423] border border-[#EEF0F6] dark:border-[#28324E]">
            <div className="w-10 h-10 rounded-2xl bg-[#FEF2F2] dark:bg-rose-500/15 text-[#EF4444] inline-flex items-center justify-center shrink-0">
              <LogOut className="w-[18px] h-[18px]" strokeWidth={2.2} />
            </div>
            <div className="space-y-1 text-[13px] leading-snug text-[#4B5563] dark:text-slate-300">
              <p className="font-semibold text-[#1A2138] dark:text-white">
                You&apos;ll need to log back in to view your workspace.
              </p>
              <p>
                {unsyncedCount > 0
                  ? `${unsyncedCount} unsynced offline item${unsyncedCount === 1 ? '' : 's'} remain safely stored on this device until you reconnect.`
                  : 'Any offline unsynced items stay safe on this device.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => { Haptics.light(); setLogoutSheetOpen(false); }}
              className="h-[50px] rounded-full bg-[#F1F3F9] dark:bg-white/10 text-[#1A2138] dark:text-white text-[14.5px] font-semibold tap-scale"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmLogout}
              className="h-[50px] rounded-full bg-[#EF4444] text-white text-[14.5px] font-semibold shadow-[0_8px_20px_-6px_rgba(239,68,68,0.55)] tap-scale"
            >
              Log Out
            </button>
          </div>
        </div>
      </ModalBottomSheet>
    </div>
  );
};

export default MobileProfileHub;
