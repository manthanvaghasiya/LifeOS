import React, { useState, useEffect } from 'react';
import {
  User, Mail, Lock, Trash2, LogOut, Shield,
  Moon, Sun, Monitor, AlertTriangle, Camera,
  Trophy, Database, Bell, Tags, CalendarDays, Sparkles
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../services/api';
import RemindersSettings from '../components/settings/RemindersSettings';
import CalendarSettingsTab from '../components/settings/CalendarSettingsTab';
import DataBackupTab from '../components/settings/DataBackupTab';
import AiKeysSettings from '../components/settings/AiKeysSettings';
import SecuritySettingsTab from '../components/settings/SecuritySettingsTab';
import MobileProfileHub from '../components/settings/MobileProfileHub';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import useCategories from '../hooks/useCategories';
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
      { id: 'profile', label: 'Profile & Account', icon: User },
      { id: 'appearance', label: 'Appearance', icon: Monitor },
      { id: 'calendar', label: 'Google Calendar', icon: CalendarDays },
      { id: 'categories', label: 'Categories & Wallets', icon: Tags },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'ai', label: 'AI Keys & Failover', icon: Sparkles },
      { id: 'reminders', label: 'Reminders', icon: Bell },
      { id: 'data', label: 'Data & Backup', icon: Database },
      { id: 'security', label: 'Security', icon: Shield },
      { id: 'danger', label: 'Danger Zone', icon: AlertTriangle, danger: true },
    ],
  },
];

const ALL_TABS = SETTINGS_GROUPS.flatMap((g) => g.items);

const PrefRow = ({ title, description, children }) => (
  <div className="py-5 px-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div className="sm:max-w-[44%] min-w-0">
      <div className="text-[13.5px] font-semibold text-ink">{title}</div>
      {description && (
        <p className="text-[12px] text-ink-muted mt-0.5 leading-snug">{description}</p>
      )}
    </div>
    <div className="flex-1 sm:max-w-[52%] sm:flex sm:justify-end min-w-0">
      {children}
    </div>
  </div>
);

const Settings = () => {
  const { user, login, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { expenseCategories, incomeCategories, investmentTypes, bankAccounts, removeCategory } = useCategories();

  const fileInputRef = React.useRef(null);
  const [imagePreview, setImagePreview] = useState(user?.avatar || null);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = ALL_TABS.some((t) => t.id === rawTab) ? rawTab : 'profile';
  const setActiveTab = (tabId) =>
    setSearchParams(tabId === 'profile' ? {} : { tab: tabId }, { replace: true });

  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({ ...prev, name: user.name || '', email: user.email || '' }));
      setImagePreview((prev) => (prev && prev.startsWith('data:image/') ? prev : user.avatar || null));
    }
  }, [user]);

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

  return (
    <>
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

      <PageContainer className="hidden md:block space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="System · Preferences"
        title="Settings"
        subtitle="Manage your profile, appearance, wallets, reminders, and full JSON backups."
        secondaryActions={
          <Button variant="secondary" leftIcon={LogOut} onClick={logout}>
            Log Out
          </Button>
        }
      />

      {/* Linear-Style Desktop Glass Settings Console (232px Sticky Sidebar + max-w-3xl Right Pane) */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-[232px] shrink-0 lg:sticky lg:top-[84px] lg:p-3 lg:rounded-[24px] lg:bg-white/75 lg:dark:bg-[#161E30]/72 lg:backdrop-blur-xl lg:border lg:border-white/80 lg:dark:border-white/[0.08] lg:shadow-[inset_0_1px_0_rgba(255,255,255,0.92),0_18px_38px_-22px_rgba(30,58,138,0.16),0_0_0_1px_rgba(148,163,184,0.14)]">
          <nav
            aria-label="Settings sections"
            className="flex lg:flex-col gap-1 lg:gap-4 overflow-x-auto no-scrollbar pb-1 lg:pb-0"
          >
            {SETTINGS_GROUPS.map((group) => (
              <div key={group.label} className="flex lg:flex-col gap-1 shrink-0">
                <span className="hidden lg:block px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-ink-muted">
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
                      <span className="hidden lg:inline">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        <div className="flex-1 min-w-0 w-full max-w-3xl space-y-5">
          {/* PROFILE & ACCOUNT */}
          {activeTab === 'profile' && (
            <form onSubmit={handleUpdate} className="space-y-5">
              <Card className="divide-y divide-line overflow-hidden">
                <PrefRow
                  title="Avatar"
                  description="Displayed in your top navbar and profile menu."
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="relative w-14 h-14 rounded-full shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      aria-label="Change avatar"
                    >
                      <span className="w-full h-full rounded-full bg-accent-soft text-accent font-semibold text-lg flex items-center justify-center overflow-hidden border border-line">
                        {imagePreview ? (
                          <img src={imagePreview} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span>{(user?.name || 'U').charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                      <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-surface border border-line shadow-xs flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Camera className="w-3 h-3 text-ink-secondary" />
                      </span>
                    </button>
                    <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                    <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                      Change
                    </Button>
                  </div>
                </PrefRow>

                <PrefRow title="Full Name" description="Used in greetings and reports.">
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

                <PrefRow title="Level & XP" description="Earned from daily routines, habits, and tasks.">
                  <div className="w-full sm:max-w-xs space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-ink">
                        <Trophy className="w-3.5 h-3.5 text-warning" /> Level {user?.level || 1}
                      </span>
                      <span className="num text-ink-muted">{currentXP} / {requiredXP} XP</span>
                    </div>
                    <ProgressBar value={xpProgress} tone="accent" label="XP progress" />
                  </div>
                </PrefRow>

                <div className="px-5 sm:px-6 py-3.5 bg-subtle/40 flex justify-end">
                  <Button type="submit" size="sm" loading={saving}>Save Changes</Button>
                </div>
              </Card>
            </form>
          )}

          {/* APPEARANCE */}
          {activeTab === 'appearance' && (
            <Card className="divide-y divide-line overflow-hidden">
              <PrefRow
                title="Theme Mode"
                description="Switch between Soft Blue Bento light and midnight dark surfaces."
              >
                <div className="lg:hidden">
                  <MaterialSwitch checked={theme === 'dark'} onChange={toggleTheme} />
                </div>
                <div className="hidden lg:inline-flex items-center gap-1 p-1 rounded-xl bg-subtle border border-line">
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

              <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { id: 'light', label: 'Light Mode', desc: 'Crisp #F4F7FB canvas with high-contrast ink', icon: Sun },
                  { id: 'dark', label: 'Dark Mode', desc: 'Low-glare #0E121B midnight surfaces', icon: Moon },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = theme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => theme !== opt.id && toggleTheme()}
                      className={`p-4 rounded-2xl border text-left transition-all ${
                        active
                          ? 'border-accent bg-accent-soft/55'
                          : 'border-line bg-surface hover:bg-subtle/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Icon className={`w-5 h-5 ${active ? 'text-accent' : 'text-ink-muted'}`} />
                        {active && <Badge tone="accent">Active</Badge>}
                      </div>
                      <div className="text-[14px] font-semibold text-ink mt-3">{opt.label}</div>
                      <div className="text-[12px] text-ink-secondary mt-0.5">{opt.desc}</div>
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
                <Button variant="danger" size="sm" leftIcon={Trash2} onClick={handleDeleteAccount}>
                  Delete Account
                </Button>
              </PrefRow>
            </Card>
          )}
        </div>
      </div>
      </PageContainer>
    </>
  );
};

export default Settings;
