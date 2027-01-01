import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck, Lock, KeyRound, UserCheck, UserX, Phone, Mail, Clock, CheckCircle2, Fingerprint,
} from 'lucide-react';
import API from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Card, Button, Badge, Input } from '../ui/ds';
import {
  LOCK_NOW_EVENT,
  markPinSessionUnlocked,
  syncPinLocalMeta,
} from '../../utils/pinLock';
import {
  checkBiometricSupport,
  isBiometricEnabled,
  enableBiometric,
  disableBiometric,
  promptBiometricUnlock,
} from '../../utils/biometricLock';

const TIMEOUT_OPTIONS = [
  { value: 0, label: 'Immediately when app closes / minimizes' },
  { value: 60, label: 'After 1 minute in background' },
  { value: 300, label: 'After 5 minutes in background' },
  { value: 900, label: 'After 15 minutes in background' },
];

const SecuritySettingsTab = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [pinInput, setPinInput] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [disablePin, setDisablePin] = useState('');
  const [timeoutSec, setTimeoutSec] = useState(() => Number(user?.appLockTimeoutSec) || 0);
  const [savingPin, setSavingPin] = useState(false);
  const [disabling, setDisabling] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loadingReq, setLoadingReq] = useState(false);
  const [busyReqId, setBusyReqId] = useState(null);

  const userId = user?._id || user?.id || null;
  const [bioSupport, setBioSupport] = useState({ available: false, label: 'Fingerprint / Biometric' });
  const [bioEnabled, setBioEnabled] = useState(() => isBiometricEnabled(userId));
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    let active = true;
    checkBiometricSupport().then((info) => {
      if (active) setBioSupport(info);
    });
    return () => { active = false; };
  }, []);

  const hasPin = Boolean(user?.hasPin);
  const isOwner = Boolean(user?.isOwner || String(user?.email || '').toLowerCase() === 'manthanvaghasiya07@gmail.com');

  const loadRequests = useCallback(async () => {
    if (!isOwner) return;
    setLoadingReq(true);
    try {
      const res = await API.get('/auth/access-requests');
      setRequests(Array.isArray(res.data) ? res.data : []);
    } catch {
      // Non-blocking
    } finally {
      setLoadingReq(false);
    }
  }, [isOwner]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleSavePin = async (e) => {
    e.preventDefault();
    const clean = pinInput.trim();
    if (!/^\d{4}$/.test(clean) && !/^\d{6}$/.test(clean)) {
      toast.error('PIN must be exactly 4 or 6 digits.');
      return;
    }
    if (clean !== confirmPin.trim()) {
      toast.error('PINs do not match.');
      return;
    }
    setSavingPin(true);
    try {
      await API.post('/auth/pin/setup', { pin: clean, lockTimeoutSec: Number(timeoutSec) || 0 });
      const fresh = await refreshUser();
      syncPinLocalMeta(fresh || { hasPin: true, appPinLength: clean.length, appLockTimeoutSec: timeoutSec });
      markPinSessionUnlocked();
      setPinInput('');
      setConfirmPin('');
      toast.success(`Auto-Lock ${clean.length}-digit PIN saved! Login with password only once every 30 days.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save PIN.');
    } finally {
      setSavingPin(false);
    }
  };

  const handleTimeoutChange = async (val) => {
    const num = Number(val) || 0;
    setTimeoutSec(num);
    if (!hasPin) return;
    try {
      await API.put('/auth/pin/preferences', { lockTimeoutSec: num });
      const fresh = await refreshUser();
      syncPinLocalMeta(fresh);
      toast.success('Auto-lock timing updated.');
    } catch {
      toast.error('Could not update auto-lock timing.');
    }
  };

  const handleDisablePin = async (e) => {
    e.preventDefault();
    if (!disablePin.trim()) {
      toast.error('Enter your current PIN or password to disable App Lock.');
      return;
    }
    setDisabling(true);
    try {
      const payload = /^\d{4,6}$/.test(disablePin.trim())
        ? { currentPin: disablePin.trim() }
        : { password: disablePin.trim() };
      await API.post('/auth/pin/disable', payload);
      const fresh = await refreshUser();
      syncPinLocalMeta(fresh || { hasPin: false });
      setDisablePin('');
      toast.success('App Lock PIN disabled.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Incorrect PIN or password.');
    } finally {
      setDisabling(false);
    }
  };

  const handleDecision = async (id, action) => {
    setBusyReqId(id);
    try {
      await API.post(`/auth/access-requests/${id}`, { action });
      setRequests((prev) => prev.filter((r) => r._id !== id));
      toast.success(action === 'approve' ? 'User approved! They can now sign in.' : 'Access request declined.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setBusyReqId(null);
    }
  };

  const handleToggleBiometric = async () => {
    if (bioBusy) return;
    if (bioEnabled) {
      disableBiometric(user);
      setBioEnabled(false);
      toast.success('Fingerprint unlock disabled on this device.');
      return;
    }
    setBioBusy(true);
    try {
      const res = await enableBiometric(user);
      if (res?.enabled) {
        markPinSessionUnlocked();
        setBioEnabled(true);
        toast.success(`${res.label} enabled! Next time you open LifeOS, just touch to unlock.`);
      }
    } catch (err) {
      toast.error(err?.message || 'Could not enable fingerprint unlock.');
    } finally {
      setBioBusy(false);
    }
  };

  const handleTestBiometric = async () => {
    setBioBusy(true);
    try {
      const res = await promptBiometricUnlock(user);
      if (res?.authenticated) toast.success('Fingerprint verified ✓');
      else if (res?.message && !res?.cancelled) toast.error(res.message);
    } finally {
      setBioBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 0. Instant Fingerprint / Windows Hello Unlock (Per-Device) */}
      <Card padding="md" className="space-y-3.5 border-accent/25 bg-accent-soft/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#1A2138] dark:bg-[#5B67F1] text-white inline-flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[15.5px] font-bold text-ink">Face &amp; Fingerprint Unlock (This Device)</h3>
                <Badge tone={bioEnabled ? 'success' : 'neutral'}>
                  {bioEnabled ? 'Active' : 'Off'}
                </Badge>
              </div>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                {bioSupport.available
                  ? `Use ${bioSupport.label} to unlock LifeOS in under 1 second — enable separately on your laptop & phone.`
                  : 'Face Unlock / Fingerprint / Windows Hello is not detected or not set up on this device yet.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {bioEnabled && (
              <>
                <Button size="sm" variant="secondary" loading={bioBusy} onClick={handleTestBiometric}>
                  Test
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={Lock}
                  onClick={() => window.dispatchEvent(new Event(LOCK_NOW_EVENT))}
                >
                  Lock Now
                </Button>
              </>
            )}
            <Button
              size="sm"
              variant={bioEnabled ? 'secondary' : 'primary'}
              loading={bioBusy}
              disabled={!bioEnabled && !bioSupport.available}
              leftIcon={Fingerprint}
              onClick={handleToggleBiometric}
            >
              {bioEnabled ? 'Disable' : 'Enable Biometric'}
            </Button>
          </div>
        </div>
      </Card>

      {/* 1. 30-Day Session + Auto-Lock PIN */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15.5px] font-bold text-ink">App Lock PIN &amp; 30-Day Login</h3>
                <Badge tone={hasPin ? 'success' : 'neutral'}>
                  {hasPin ? `Active (${user?.appPinLength || 4}-digit)` : 'Off'}
                </Badge>
              </div>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                Log in with Email &amp; Password only <strong>once every 30 days</strong>. Every time you close or reopen the app, enter your quick PIN to unlock.
              </p>
            </div>
          </div>

          {hasPin && (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={Lock}
              onClick={() => window.dispatchEvent(new Event(LOCK_NOW_EVENT))}
            >
              Lock Now
            </Button>
          )}
        </div>

        <form onSubmit={handleSavePin} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-line">
          <Input
            label={hasPin ? 'New PIN (4 or 6 digits)' : 'Set PIN (4 or 6 digits)'}
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="e.g. 2580"
            leftIcon={KeyRound}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <Input
            label="Confirm PIN"
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="Re-enter PIN"
            leftIcon={KeyRound}
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />

          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label htmlFor="pin-timeout" className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
              Auto-Lock Timing
            </label>
            <select
              id="pin-timeout"
              value={timeoutSec}
              onChange={(e) => handleTimeoutChange(e.target.value)}
              className="ds-input h-10 font-medium"
            >
              {TIMEOUT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" loading={savingPin} leftIcon={ShieldCheck}>
              {hasPin ? 'Update PIN' : 'Enable Auto-Lock PIN'}
            </Button>
          </div>
        </form>

        {hasPin && (
          <form onSubmit={handleDisablePin} className="pt-3 border-t border-line flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[200px]">
              <Input
                label="Disable App Lock (enter current PIN or password)"
                type="password"
                placeholder="Current PIN or password"
                value={disablePin}
                onChange={(e) => setDisablePin(e.target.value)}
              />
            </div>
            <Button type="submit" variant="secondary" loading={disabling}>
              Disable PIN
            </Button>
          </form>
        )}
      </Card>

      {/* 2. Owner-Only Private Access Requests */}
      {isOwner && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15.5px] font-bold text-ink">Private Access Requests</h3>
              <p className="text-[12px] text-ink-muted">
                Anyone else who tries to sign up stays blocked until you approve them (email alert sent to you with mobile &amp; email if <code>RESEND_API_KEY</code> is set).
              </p>
            </div>
            <Badge tone={requests.filter((r) => r.approvalStatus === 'pending').length > 0 ? 'warning' : 'success'}>
              {requests.filter((r) => r.approvalStatus === 'pending').length} pending
            </Badge>
          </div>

          {loadingReq ? (
            <div className="py-6 text-center text-[12.5px] text-ink-muted">Loading requests...</div>
          ) : requests.length === 0 ? (
            <div className="p-4 rounded-xl bg-subtle/60 border border-line flex items-center gap-2.5 text-[13px] text-ink-secondary">
              <CheckCircle2 className="w-4 h-4 text-positive shrink-0" />
              <span>No pending access requests. Your personal LifeOS is fully private.</span>
            </div>
          ) : (
            <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
              {requests.map((r) => (
                <div key={r._id} className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-surface">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[14px] text-ink">{r.name}</span>
                      <Badge tone={r.approvalStatus === 'pending' ? 'warning' : 'danger'} className="text-[10px]">
                        {r.approvalStatus}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[12px] text-ink-muted">
                      <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {r.email}</span>
                      {r.mobileNumber && (
                        <span className="num inline-flex items-center gap-1 font-semibold text-ink-secondary">
                          <Phone className="w-3 h-3" /> {r.mobileNumber}
                        </span>
                      )}
                      {r.requestedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {new Date(r.requestedAt).toLocaleDateString('en-IN')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      leftIcon={UserCheck}
                      loading={busyReqId === r._id}
                      onClick={() => handleDecision(r._id, 'approve')}
                    >
                      Approve
                    </Button>
                    {r.approvalStatus === 'pending' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        leftIcon={UserX}
                        disabled={busyReqId === r._id}
                        onClick={() => handleDecision(r._id, 'reject')}
                      >
                        Decline
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};

export default SecuritySettingsTab;
