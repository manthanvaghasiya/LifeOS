import React, { useState, useEffect, useMemo } from 'react';
import {
  User, Mail, Lock, Trash2, LogOut, Shield,
  Moon, Sun, Monitor, AlertTriangle, Camera,
  Trophy, Database, Bell, Tags, CalendarDays, Sparkles,
  Search, Eye, EyeOff, LockKeyhole, ChevronRight,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../services/api';
import calendarApi from '../services/calendarApi';
import RemindersSettings from '../components/settings/RemindersSettings';
import CalendarSettingsTab from '../components/settings/CalendarSettingsTab';
import DataBackupTab from '../components/settings/DataBackupTab';
import AiKeysSettings from '../components/settings/AiKeysSettings';
import SecuritySettingsTab from '../components/settings/SecuritySettingsTab';
import MobileProfileHub from '../components/settings/MobileProfileHub';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import useCategories from '../hooks/useCategories';
import { useMediaQuery } from '../hooks/useMediaQuery';
import usePrivacyBlur from '../hooks/usePrivacyBlur';
import { loadNotifConfig } from '../utils/notificationEngine';
import { isBiometricEnabled } from '../utils/biometricLock';
import { LOCK_NOW_EVENT } from '../utils/pinLock';
import MaterialSwitch from '../components/ui/MaterialSwitch';
import { Haptics } from '../utils/haptics';
import { PageContainer, PageHeader, Card, Button, Input, ProgressBar, Badge } from '../components/ui/ds';

const MOBILE_LABELS = {
  profile: 'Profile',
  appearance: 'Appearance',
  calendar: 'Calendar',
  ai: 'AI Keys',
  categories: 'Categories',
  reminders: 'Reminders',
  data: 'Backup',
  security: 'Security',
  danger: 'Danger',
};

const SETTINGS_GROUPS = [
  {
    label: 'Account',
    items: [
      { id: 'profile', label: 'Profile & Account', desc: 'Your name, email, avatar, and LifeOS level progress.', icon: User, keywords: 'name email avatar level xp photo' },
      { id: 'appearance', label: 'Appearance & Privacy', desc: 'Theme mode, visual previews, and global amount blur.', icon: Monitor, keywords: 'theme dark light privacy blur eye hide amounts' },
      { id: 'calendar', label: 'Google Calendar', desc: 'Two-way sync for events, meetings, and tasks.', icon: CalendarDays, keywords: 'google calendar sync events tasks' },
      { id: 'categories', label: 'Categories & Wallets', desc: 'Custom bank accounts, expense & income categories.', icon: Tags, keywords: 'bank icici jio kotak home cash wallet category' },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'ai', label: 'AI Keys & Failover', desc: 'Encrypted Gemini API key pool with automatic rotation.', icon: Sparkles, keywords: 'gemini api key ai failover pool quota' },
      { id: 'reminders', label: 'Reminders', desc: 'Daily alarms, water reminders, and notification schedules.', icon: Bell, keywords: 'alarm notification water sleep reminder' },
      { id: 'data', label: 'Data & Backup', desc: 'Export full JSON backups and inspect workspace storage.', icon: Database, keywords: 'export backup json restore data' },
      { id: 'security', label: 'Security & App Lock', desc: 'PIN lock, Fingerprint / Face Unlock, password & approvals.', icon: Shield, keywords: 'pin password lock fingerprint face biometric approval' },
      { id: 'danger', label: 'Danger Zone', desc: 'Permanent account deletion — export a backup first.', icon: AlertTriangle, danger: true, keywords: 'delete account remove permanent' },
    ],
  },
];

const ALL_TABS = SETTINGS_GROUPS.flatMap((g) => g.items);

const PrefRow = ({ title, description, children }) => (
  <div className="py-5 px-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="sm:max-w-[46%] min-w-0">
      <div className="text-[13.5px] font-semibold text-ink">{title}</div>
      {description && (
        <p className="text-[12px] text-ink-muted mt-0.5 leading-snug">{description}</p>
      )}
    </div>
    <div className="flex-1 sm:max-w-[50%] sm:flex sm:justify-end min-w-0">
      {children}
    </div>
  </div>
);

const Settings = () => {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const { user, login, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { hideAmounts, toggleHideAmounts } = usePrivacyBlur();
  const { expenseCategories, incomeCategories, investmentTypes, bankAccounts, removeCategory } = useCategories();

  const fileInputRef = React.useRef(null);
  const [imagePreview, setImagePreview] = useState(user?.avatar || null);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = ALL_TABS.some((t) => t.id === rawTab) ? rawTab : 'profile';
  const setActiveTab = (tabId) =>
    setSearchParams(tabId === 'profile' ? {} : { tab: tabId }, { replace: true });

  const [navSearch, setNavSearch] = useState('');
  const [statusMeta, setStatusMeta] = useState({
    aiHealthy: 0,
    calConnected: false,
    remindersOn: 0,
  });

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
  });
  const [saving, setSaving] = useState(false);

  const userId = user?._id || user?.id || null;
  const lockEnabled = Boolean(user?.hasPin || isBiometricEnabled(userId) || isBiometricEnabled());

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({ ...prev, name: user.name || '', email: user.email || '' }));
      setImagePreview((prev) => (prev && prev.startsWith('data:image/') ? prev : user.avatar || null));
    }
  }, [user]);

  // Lightweight status badges for desktop sidebar
  useEffect(() => {
    if (isMobile) return undefined;
    let alive = true;
    try {
      const cfg = loadNotifConfig();
      const count = cfg.masterEnabled ? cfg.rules.filter((r) => r.enabled).length : 0;
      setStatusMeta((prev) => ({ ...prev, remindersOn: count }));
    } catch {
      // ignore
    }

    Promise.all([
      API.get('/ai/status').catch(() => null),
      calendarApi.getStatus().catch(() => null),
    ]).then(([aiRes, calRes]) => {
      if (!alive) return;
      setStatusMeta((prev) => ({
        ...prev,
        aiHealthy: Number(aiRes?.data?.healthyCount) || 0,
        calConnected: Boolean(calRes?.connected),
      }));
    });
    return () => { alive = false; };
  }, [isMobile, activeTab]);

  const filteredGroups = useMemo(() => {
    const q = navSearch.trim().toLowerCase();
    if (!q) return SETTINGS_GROUPS;
    return SETTINGS_GROUPS
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => `${it.label} ${it.desc} ${it.keywords}`.toLowerCase().includes(q)),
      }))
      .filter((g) => g.items.length > 0);
  }, [navSearch]);

  const activeMeta = ALL_TABS.find((t) => t.id === activeTab) || ALL_TABS[0];
  const ActiveIcon = activeMeta.icon;

  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpProgress = Math.min(100, Math.round((currentXP / requiredXP) * 100));

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please pick an image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        setImagePreview(dataUrl);
      };
      img.onerror = () => toast.error('Could not read that image.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      toast.error('Name and Email are required.');
      return;
    }
    if (formData.password && formData.password.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        ...(imagePreview !== null ? { avatar: imagePreview } : {}),
      };
      const res = await API.put('/users/profile', payload);
      if (res.data) {
        login(res.data.token, res.data);
        toast.success('Profile updated.');
        setFormData((prev) => ({ ...prev, password: '' }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirm = window.prompt("Type 'DELETE' to confirm. This is permanent.");
    if (confirm === 'DELETE') {
      try {
        await API.delete('/users/profile');
        logout();
      } catch {
        toast.error('Error deleting account.');
      }
    }
  };

  const handleLockNow = () => {
    Haptics.light();
    window.dispatchEvent(new Event(LOCK_NOW_EVENT));
  };

  // CRITICAL: Only mount MobileProfileHub on real mobile viewports (< 768px)
  // so hidden ModalBottomSheet NEVER sets document.body.style.overflow = 'hidden' on laptop!
  if (isMobile) {
    return (
      <MobileProfileHub
        user={user}
        theme={theme}
        toggleTheme={toggleTheme}
        logout={logout}
        initialSheet={rawTab}
        formData={formData}
        setFormData={setFormData}
        imagePreview={imagePreview}
        handleImageChange={handleImageChange}
        handleUpdate={handleUpdate}
        handleDeleteAccount={handleDeleteAccount}
        saving={saving}
        xpProgress={xpProgress}
        currentXP={currentXP}
        requiredXP={requiredXP}
        bankAccounts={bankAccounts}
        expenseCategories={expenseCategories}
        incomeCategories={incomeCategories}
        investmentTypes={investmentTypes}
        removeCategory={removeCategory}
      />
    );
  }

  const renderSidebarBadge = (id) => {
    if (id === 'ai' && statusMeta.aiHealthy > 0) {
      return <span className="num ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">{statusMeta.aiHealthy}</span>;
    }
    if (id === 'calendar' && statusMeta.calConnected) {
      return <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-500" title="Synced" />;
    }
    if (id === 'reminders' && statusMeta.remindersOn > 0) {
      return <span className="num ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">{statusMeta.remindersOn}</span>;
    }
    if (id === 'security' && lockEnabled) {
      return <span className="ml-auto w-1.5 h-1.5 rounded-full bg-accent" title="App Lock enabled" />;
    }
    return null;
  };

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="System · Preferences"
        title="Settings"
        subtitle="Manage your profile, appearance, privacy, AI key pool, security lock, and backups."
        secondaryActions={
          <div className="flex items-center gap-2">
            {lockEnabled && (
              <Button variant="secondary" leftIcon={LockKeyhole} onClick={handleLockNow}>
                Lock Now
              </Button>
            )}
            <Button variant="secondary" leftIcon={LogOut} onClick={logout}>
              Log Out
            </Button>
          </div>
        }
      />

      {/* Sticky Glass Console (252px Sticky Sidebar + max-w-4xl Right Pane) */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-[252px] shrink-0 lg:sticky lg:top-[84px] lg:p-3 lg:rounded-[24px] lg:bg-white/85 lg:dark:bg-[#141B29]/85 lg:backdrop-blur-xl lg:border lg:border-slate-200/75 lg:dark:border-white/10 lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_18px_38px_-22px_rgba(30,58,138,0.16)] lg:dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_22px_46px_-22px_rgba(0,0,0,0.65)] space-y-3">
          {/* Desktop Quick Search */}
          <div className="hidden lg:flex items-center gap-2 h-9 px-3 rounded-xl bg-subtle/80 border border-line focus-within:border-accent transition-colors">
            <Search className="w-3.5 h-3.5 text-ink-muted shrink-0" />
            <input
              type="text"
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              placeholder="Filter settings..."
              className="w-full bg-transparent text-[12.5px] text-ink placeholder:text-ink-muted outline-none"
            />
          </div>

          <nav
            aria-label="Settings sections"
            className="flex lg:flex-col gap-1 lg:gap-4 overflow-x-auto no-scrollbar pb-1 lg:pb-0"
          >
            {filteredGroups.map((group) => (
              <div key={group.label} className="flex lg:flex-col gap-1 shrink-0">
                <span className="hidden lg:block px-3 pb-0.5 text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
                  {group.label}
                </span>
                {group.items.map((t) => {
                  const Icon = t.icon;
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => { Haptics.selection(); setActiveTab(t.id); }}
                      className={`flex items-center gap-2 lg:gap-2.5 min-h-[40px] lg:min-h-0 lg:h-9 px-3.5 lg:px-3 rounded-full lg:rounded-[10px] text-[13px] font-semibold lg:font-medium whitespace-nowrap transition-colors shrink-0 lg:w-full text-left border lg:border-0 active:scale-95 ${
                        active
                          ? t.danger
                            ? 'bg-negative-soft text-negative border-negative/30'
                            : 'bg-accent text-white border-accent lg:bg-accent-soft lg:text-accent'
                          : t.danger
                          ? 'bg-surface lg:bg-transparent border-line text-negative/80 hover:bg-negative-soft/60'
                          : 'bg-surface lg:bg-transparent border-line text-ink-secondary hover:text-ink hover:bg-subtle'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="lg:hidden">{MOBILE_LABELS[t.id] || t.label}</span>
                      <span className="hidden lg:inline truncate">{t.label}</span>
                      <span className="hidden lg:inline-flex ml-auto">{renderSidebarBadge(t.id)}</span>
                    </button>
                  );
                })}
              </div>
            ))}
            {filteredGroups.length === 0 && (
              <div className="hidden lg:block px-3 py-4 text-[12px] text-ink-muted text-center">
                No matching setting.
              </div>
            )}
          </nav>
        </aside>

        <div className="flex-1 min-w-0 w-full max-w-4xl space-y-5">
          {/* Active Section Context Header */}
          <div className="flex items-center gap-3 pb-1 border-b border-line/70">
            <span
              className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center shrink-0 ${
                activeMeta.danger
                  ? 'bg-negative-soft text-negative'
                  : 'bg-accent-soft text-accent'
              }`}
            >
              <ActiveIcon className="w-[18px] h-[18px]" />
            </span>
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-ink tracking-[-0.015em] leading-tight">
                {activeMeta.label}
              </h2>
              <p className="text-[12.5px] text-ink-muted mt-0.5 truncate">{activeMeta.desc}</p>
            </div>
          </div>

          {/* PROFILE & ACCOUNT */}
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {/* Executive Identity Hero Banner */}
              <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0F172A] via-[#15203A] to-[#1D2D52] text-white p-6 border border-white/10 shadow-[0_18px_40px_-20px_rgba(15,23,42,0.5)]">
                <span aria-hidden="true" className="pointer-events-none absolute -top-20 -right-12 w-56 h-56 rounded-full bg-blue-500/20 blur-3xl" />
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="relative w-16 h-16 rounded-full shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      aria-label="Change avatar"
                    >
                      <span className="w-full h-full rounded-full bg-blue-500/30 border-2 border-white/75 text-white font-bold text-xl flex items-center justify-center overflow-hidden">
                        {imagePreview ? (
                          <img src={imagePreview} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span>{(user?.name || 'U').charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                      <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white text-[#0F172A] shadow-sm flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Camera className="w-3 h-3" />
                      </span>
                    </button>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                    <div className="min-w-0">
                      <div className="text-[19px] font-bold tracking-[-0.02em] truncate">{user?.name || 'LifeOS User'}</div>
                      <div className="text-[13px] text-white/65 truncate">{user?.email || ''}</div>
                      <div className="mt-2.5 flex items-center gap-3 max-w-[260px]">
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-amber-300 shrink-0">
                          <Trophy className="w-3.5 h-3.5" /> Lv {user?.level || 1}
                        </span>
                        <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-blue-400 to-cyan-300 transition-all duration-300" style={{ width: `${Math.max(xpProgress, 4)}%` }} />
                        </div>
                        <span className="num text-[11px] text-white/70 shrink-0">{currentXP}/{requiredXP} XP</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 shrink-0">
                    {[
                      { id: 'security', label: 'Security', icon: Shield },
                      { id: 'ai', label: 'AI Keys', icon: Sparkles },
                      { id: 'data', label: 'Backup', icon: Database },
                    ].map((q) => {
                      const QIcon = q.icon;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setActiveTab(q.id)}
                          className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/16 border border-white/10 flex flex-col items-center gap-1 text-[11.5px] font-semibold transition-colors"
                        >
                          <QIcon className="w-4 h-4 text-blue-200" />
                          <span>{q.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <form onSubmit={handleUpdate}>
                <Card className="divide-y divide-line overflow-hidden">
                  <PrefRow title="Full Name" description="Used in dashboard greetings and PDF reports.">
                    <Input
                      leftIcon={User}
                      value={formData.name}
                      onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                      className="w-full sm:max-w-xs"
                    />
                  </PrefRow>

                  <PrefRow title="Email Address" description="Primary login identity for LifeOS.">
                    <Input
                      type="email"
                      leftIcon={Mail}
                      value={formData.email}
                      onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                      className="w-full sm:max-w-xs"
                    />
                  </PrefRow>

                  <PrefRow title="Profile Photo" description="Square 256×256 optimized JPG stored securely.">
                    <Button variant="secondary" size="sm" leftIcon={Camera} onClick={() => fileInputRef.current?.click()}>
                      Upload New Photo
                    </Button>
                  </PrefRow>

                  <div className="px-5 sm:px-6 py-3.5 bg-subtle/40 flex items-center justify-between gap-3">
                    <span className="text-[12px] text-ink-muted">Changes sync immediately across laptop &amp; Android.</span>
                    <Button type="submit" size="sm" loading={saving}>Save Changes</Button>
                  </div>
                </Card>
              </form>
            </div>
          )}

          {/* APPEARANCE & PRIVACY */}
          {activeTab === 'appearance' && (
            <Card className="divide-y divide-line overflow-hidden">
              <PrefRow
                title="Theme Mode"
                description="Switch between Soft Blue Bento light and midnight dark surfaces."
              >
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-subtle border border-line">
                  {[
                    { id: 'light', label: 'Light', icon: Sun },
                    { id: 'dark', label: 'Dark', icon: Moon },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => theme !== opt.id && toggleTheme()}
                        className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-[12.5px] font-medium transition-colors ${
                          active ? 'bg-surface text-accent shadow-xs' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" /> {opt.label}
                      </button>
                    );
                  })}
                </div>
              </PrefRow>

              <PrefRow
                title="Privacy Blur (Hide Amounts)"
                description="Blur all ₹ balances across Dashboard, Finance, Assets & My Flat until toggled back."
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-secondary">
                    {hideAmounts ? <EyeOff className="w-4 h-4 text-accent" /> : <Eye className="w-4 h-4 text-ink-muted" />}
                    {hideAmounts ? 'Hidden' : 'Visible'}
                  </span>
                  <MaterialSwitch checked={hideAmounts} onChange={toggleHideAmounts} ariaLabel="Toggle privacy blur" />
                </div>
              </PrefRow>

              <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { id: 'light', label: 'Light Mode', desc: 'Crisp #F4F7FB canvas with high-contrast ink', previewBg: 'bg-[#F4F7FB]', cardBg: 'bg-white border-slate-200', barBg: 'bg-blue-500', lineBg: 'bg-slate-200' },
                  { id: 'dark', label: 'Dark Mode', desc: 'Low-glare #0B0F19 midnight surfaces', previewBg: 'bg-[#0B0F19]', cardBg: 'bg-[#141B29] border-white/10', barBg: 'bg-blue-400', lineBg: 'bg-white/15' },
                ].map((opt) => {
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => theme !== opt.id && toggleTheme()}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        active
                          ? 'border-accent ring-2 ring-accent/20 bg-accent-soft/40'
                          : 'border-line bg-surface hover:border-accent/40 hover:bg-subtle/60'
                      }`}
                    >
                      {/* Miniature Bento Preview */}
                      <div className={`h-24 rounded-xl p-2.5 border border-black/10 dark:border-white/10 ${opt.previewBg} flex flex-col justify-between`}>
                        <div className="flex items-center justify-between">
                          <div className={`w-12 h-2 rounded-full ${opt.lineBg}`} />
                          <div className={`w-5 h-2 rounded-full ${opt.barBg}`} />
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 flex-1 mt-2">
                          <div className={`col-span-2 rounded-lg border p-1.5 ${opt.cardBg} flex flex-col justify-between`}>
                            <div className={`w-10 h-1.5 rounded-full ${opt.lineBg}`} />
                            <div className={`w-16 h-2.5 rounded-full ${opt.barBg}`} />
                          </div>
                          <div className={`rounded-lg border p-1.5 ${opt.cardBg} flex flex-col justify-end gap-1`}>
                            <div className={`w-full h-1.5 rounded-full ${opt.lineBg}`} />
                            <div className={`w-2/3 h-1.5 rounded-full ${opt.lineBg}`} />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="text-[13.5px] font-semibold text-ink">{opt.label}</div>
                        {active && <Badge tone="accent">Active</Badge>}
                      </div>
                      <div className="text-[11.5px] text-ink-secondary mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          {/* CATEGORIES & WALLETS */}
          {activeTab === 'categories' && (
            <DataBackupTab
              section="categories"
              bankAccounts={bankAccounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              investmentTypes={investmentTypes}
              removeCategory={removeCategory}
            />
          )}

          {/* GOOGLE CALENDAR */}
          {activeTab === 'calendar' && <CalendarSettingsTab />}

          {/* AI KEYS & FAILOVER */}
          {activeTab === 'ai' && <AiKeysSettings />}

          {/* REMINDERS */}
          {activeTab === 'reminders' && <RemindersSettings />}

          {/* DATA & BACKUP */}
          {activeTab === 'data' && (
            <DataBackupTab
              section="backup"
              bankAccounts={bankAccounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              investmentTypes={investmentTypes}
              removeCategory={removeCategory}
            />
          )}

          {/* SECURITY & APP LOCK */}
          {activeTab === 'security' && (
            <div className="space-y-5">
              <SecuritySettingsTab />
              <form onSubmit={handleUpdate}>
                <Card className="divide-y divide-line overflow-hidden">
                  <PrefRow
                    title="Change Password"
                    description="Leave blank to keep your current password. Minimum 6 characters."
                  >
                    <Input
                      type="password"
                      leftIcon={Lock}
                      placeholder="New password"
                      value={formData.password}
                      onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                      className="w-full sm:max-w-xs"
                    />
                  </PrefRow>
                  <div className="px-5 sm:px-6 py-3.5 bg-subtle/40 flex justify-end">
                    <Button type="submit" size="sm" loading={saving}>Update Password</Button>
                  </div>
                </Card>
              </form>
            </div>
          )}

          {/* DANGER ZONE */}
          {activeTab === 'danger' && (
            <Card className="border-negative/30 bg-negative-soft/25 overflow-hidden">
              <PrefRow
                title={<span className="text-negative inline-flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Delete Account</span>}
                description="Permanently deletes your account and all LifeOS records. Download a JSON backup first."
              >
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" rightIcon={ChevronRight} onClick={() => setActiveTab('data')}>
                    Go to Backup
                  </Button>
                  <Button variant="danger" size="sm" leftIcon={Trash2} onClick={handleDeleteAccount}>
                    Delete Account
                  </Button>
                </div>
              </PrefRow>
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  );
};

export default Settings;
