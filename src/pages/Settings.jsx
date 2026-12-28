import React, { useState, useEffect } from 'react';
import {
  User, Mail, Lock, Trash2, LogOut, Shield,
  Moon, Sun, Monitor, AlertTriangle, Camera,
  Trophy, Database, Bell, Tags
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../services/api';
import RemindersSettings from '../components/settings/RemindersSettings';
import DataBackupTab from '../components/settings/DataBackupTab';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import useCategories from '../hooks/useCategories';
import { PageContainer, PageHeader, Card, Button, Input, ProgressBar, Badge } from '../components/ui/ds';

const SETTINGS_TABS = [
  { id: 'profile', label: 'Profile & XP', icon: User },
  { id: 'categories', label: 'Categories & Wallets', icon: Tags },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'data', label: 'Data & Backup', icon: Database },
  { id: 'appearance', label: 'Appearance', icon: Monitor },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'danger', label: 'Danger Zone', icon: AlertTriangle, danger: true },
];

const Settings = () => {
  const { user, login, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { expenseCategories, incomeCategories, investmentTypes, bankAccounts, removeCategory } = useCategories();

  const fileInputRef = React.useRef(null);
  const [imagePreview, setImagePreview] = useState(user?.avatar || null);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = SETTINGS_TABS.some((t) => t.id === rawTab) ? rawTab : 'profile';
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
    }
  }, [user]);

  const currentXP = Number(user?.currentXP) || 0;
  const requiredXP = Math.max(1, Number(user?.requiredXP) || 100);
  const xpProgress = Math.min(100, Math.round((currentXP / requiredXP) * 100));

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setImagePreview(URL.createObjectURL(file));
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
      const res = await API.put('/users/profile', formData);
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
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="System · Preferences"
        title="Settings"
        subtitle="Profile, wallets, reminders, JSON backup, and appearance."
        secondaryActions={
          <Button variant="secondary" leftIcon={LogOut} onClick={logout}>
            Log Out
          </Button>
        }
      />

      {/* Left-tab Desktop Settings Panel / Scrollable Pill Bar on Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card padding="sm" className="lg:col-span-3 lg:sticky lg:top-20">
          <nav aria-label="Settings sections" className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
            {SETTINGS_TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2.5 h-10 px-3 rounded-[10px] text-[13px] font-medium whitespace-nowrap transition-colors shrink-0 lg:w-full text-left ${
                    active
                      ? t.danger
                        ? 'bg-negative-soft text-negative'
                        : 'bg-accent-soft text-accent'
                      : t.danger
                      ? 'text-negative/80 hover:bg-negative-soft/60'
                      : 'text-ink-secondary hover:text-ink hover:bg-subtle'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>
        </Card>

        <div className="lg:col-span-9 space-y-5">
          {/* PROFILE & XP */}
          {activeTab === 'profile' && (
            <Card padding="lg" className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-line">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="relative w-20 h-20 rounded-full bg-accent-soft text-accent font-semibold text-2xl flex items-center justify-center overflow-hidden shrink-0 border border-line"
                  aria-label="Change avatar"
                >
                  {imagePreview ? (
                    <img src={imagePreview} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span>{(user?.name || 'U').charAt(0).toUpperCase()}</span>
                  )}
                  <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-surface border border-line flex items-center justify-center">
                    <Camera className="w-3 h-3 text-ink-secondary" />
                  </span>
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageChange} className="hidden" />

                <div className="flex-1 min-w-0">
                  <h2 className="text-[18px] font-semibold text-ink truncate">{user?.name}</h2>
                  <p className="text-[13px] text-ink-secondary truncate">{user?.email}</p>
                  <div className="mt-3 max-w-xs space-y-1.5">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="inline-flex items-center gap-1 font-medium text-ink">
                        <Trophy className="w-3.5 h-3.5 text-warning" /> Level {user?.level || 1}
                      </span>
                      <span className="num text-ink-muted">{currentXP} / {requiredXP} XP</span>
                    </div>
                    <ProgressBar value={xpProgress} tone="accent" label="XP progress" />
                  </div>
                </div>
              </div>

              <form onSubmit={handleUpdate} className="space-y-4 max-w-md">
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
                <Button type="submit" loading={saving}>Save Changes</Button>
              </form>
            </Card>
          )}

          {/* CATEGORIES & WALLETS */}
          {activeTab === 'categories' && (
            <DataBackupTab
              bankAccounts={bankAccounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              investmentTypes={investmentTypes}
              removeCategory={removeCategory}
            />
          )}

          {/* REMINDERS */}
          {activeTab === 'reminders' && <RemindersSettings />}

          {/* DATA & BACKUP */}
          {activeTab === 'data' && (
            <DataBackupTab
              bankAccounts={bankAccounts}
              expenseCategories={expenseCategories}
              incomeCategories={incomeCategories}
              investmentTypes={investmentTypes}
              removeCategory={removeCategory}
            />
          )}

          {/* APPEARANCE */}
          {activeTab === 'appearance' && (
            <Card padding="lg" className="space-y-6">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Theme Mode</h2>
                <p className="text-[12.5px] text-ink-secondary mt-0.5">Choose Light or Dark surfaces.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 max-w-lg">
                  {[
                    { id: 'light', label: 'Light Mode', desc: 'Soft Indigo Bento light surfaces', icon: Sun },
                    { id: 'dark', label: 'Dark Mode', desc: 'Low-glare midnight surfaces', icon: Moon },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => theme !== opt.id && toggleTheme()}
                        className={`p-4 rounded-2xl border text-left transition-colors ${
                          active
                            ? 'border-accent bg-accent-soft/60'
                            : 'border-line bg-surface hover:bg-subtle'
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
              </div>
            </Card>
          )}

          {/* SECURITY */}
          {activeTab === 'security' && (
            <Card padding="lg" className="space-y-4">
              <div>
                <h2 className="text-[16px] font-semibold text-ink">Password &amp; Security</h2>
                <p className="text-[12.5px] text-ink-secondary mt-0.5">Leave blank to keep your current password.</p>
              </div>
              <form onSubmit={handleUpdate} className="space-y-4 max-w-md">
                <Input
                  label="New Password"
                  type="password"
                  leftIcon={Lock}
                  placeholder="Min 6 characters"
                  value={formData.password}
                  onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                />
                <Button type="submit" loading={saving}>Update Password</Button>
              </form>
            </Card>
          )}

          {/* DANGER ZONE */}
          {activeTab === 'danger' && (
            <Card padding="lg" className="border-negative/30 bg-negative-soft/30">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-negative-soft text-negative flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-3">
                  <div>
                    <h2 className="text-[16px] font-semibold text-negative">Danger Zone</h2>
                    <p className="text-[13px] text-ink-secondary mt-0.5 max-w-md">
                      Permanently delete your account and all LifeOS records. This cannot be undone.
                    </p>
                  </div>
                  <Button variant="danger" leftIcon={Trash2} onClick={handleDeleteAccount}>
                    Delete My Account
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  );
};

export default Settings;
