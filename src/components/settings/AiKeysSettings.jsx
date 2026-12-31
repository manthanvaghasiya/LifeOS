import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles, Plus, CheckCircle2, AlertTriangle, Clock, Trash2,
  RefreshCw, Power, ShieldCheck, Loader2, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';
import API from '../../services/api';
import { Card, Button, Input, Badge } from '../ui/ds';

const STATE_BADGE = {
  healthy: { label: 'Healthy', tone: 'success' },
  cooling: { label: 'Cooling', tone: 'warning' },
  invalid: { label: 'Invalid', tone: 'danger' },
  disabled: { label: 'Disabled', tone: 'neutral' },
};

const AiKeysSettings = () => {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null);
  const [keys, setKeys] = useState([]);
  const [rawKeys, setRawKeys] = useState('');
  const [label, setLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadPool = useCallback(async () => {
    try {
      const res = await API.get('/ai/keys');
      setStatus(res.data?.status || null);
      setKeys(Array.isArray(res.data?.keys) ? res.data.keys : []);
    } catch {
      toast.error('Could not load AI key pool.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPool();
  }, [loadPool]);

  const handleAddKeys = async (e) => {
    e.preventDefault();
    if (!rawKeys.trim() || saving) return;
    setSaving(true);
    try {
      const res = await API.post('/ai/keys', { apiKeys: rawKeys, label: label.trim() });
      setStatus(res.data?.status || status);
      setKeys(Array.isArray(res.data?.keys) ? res.data.keys : keys);
      setRawKeys('');
      setLabel('');
      const { added = 0, skipped = 0 } = res.data || {};
      toast.success(`Added ${added} key(s)${skipped ? ` (${skipped} duplicate skipped)` : ''}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save key(s).');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (id) => {
    setBusyId(id);
    try {
      const res = await API.post(`/ai/keys/${encodeURIComponent(id)}/test`);
      setStatus(res.data?.status || status);
      setKeys(Array.isArray(res.data?.keys) ? res.data.keys : keys);
      if (res.data?.ok) {
        toast.success(`Key works! (${res.data.model})`);
      } else {
        toast.error(res.data?.error || 'Key failed verification.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Test failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggle = async (id) => {
    setBusyId(id);
    try {
      const res = await API.post(`/ai/keys/${encodeURIComponent(id)}/toggle`);
      setStatus(res.data?.status || status);
      setKeys(Array.isArray(res.data?.keys) ? res.data.keys : keys);
    } catch {
      toast.error('Could not toggle key.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReset = async (id) => {
    setBusyId(id);
    try {
      const res = await API.post(`/ai/keys/${encodeURIComponent(id)}/reset`);
      setStatus(res.data?.status || status);
      setKeys(Array.isArray(res.data?.keys) ? res.data.keys : keys);
      toast.success('Cooldown & invalid flag cleared.');
    } catch {
      toast.error('Could not reset key.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Remove this Gemini API key from LifeOS?')) return;
    setBusyId(id);
    try {
      const res = await API.delete(`/ai/keys/${encodeURIComponent(id)}`);
      setStatus(res.data?.status || status);
      setKeys(Array.isArray(res.data?.keys) ? res.data.keys : keys);
      toast.success('Key removed.');
    } catch {
      toast.error('Could not delete key.');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <Card padding="lg" className="flex items-center justify-center min-h-[200px]">
        <Loader2 className="w-6 h-6 animate-spin text-accent" />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Pool Health Overview */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-accent-soft text-accent inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-[15px] font-bold text-ink">Resilient Gemini AI Key Pool</h3>
              <p className="text-[12px] text-ink-muted mt-0.5 leading-snug">
                If any key hits quota or gets cancelled, LifeOS automatically rotates to your next healthy key with model fallback.
              </p>
            </div>
          </div>
          <Button size="sm" variant="secondary" leftIcon={RefreshCw} onClick={loadPool}>
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-xl bg-subtle/60 border border-line">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Healthy</div>
            <div className="num text-[22px] font-bold text-positive leading-tight">{status?.healthyCount ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-subtle/60 border border-line">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Cooling</div>
            <div className="num text-[22px] font-bold text-warning leading-tight">{status?.coolingCount ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-subtle/60 border border-line">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Invalid</div>
            <div className="num text-[22px] font-bold text-negative leading-tight">{status?.invalidCount ?? 0}</div>
          </div>
          <div className="p-3 rounded-xl bg-subtle/60 border border-line">
            <div className="text-[10.5px] font-semibold uppercase tracking-wide text-ink-muted">Env Backup</div>
            <div className="num text-[22px] font-bold text-ink leading-tight">{status?.envKeyCount ?? 0}</div>
          </div>
        </div>

        <div className="text-[11.5px] text-ink-secondary flex flex-wrap items-center gap-2 pt-1">
          <ShieldCheck className="w-3.5 h-3.5 text-positive shrink-0" />
          <span>Encrypted with AES-256-GCM at rest · Never returned to browser</span>
          <span className="text-ink-muted">·</span>
          <span className="inline-flex items-center gap-1 text-ink-muted">
            <Zap className="w-3 h-3 text-accent" />
            Models: {[status?.model, ...(status?.fallbackModels || [])].filter(Boolean).join(' → ')}
          </span>
        </div>
      </Card>

      {/* Add New Key(s) */}
      <Card padding="md">
        <form onSubmit={handleAddKeys} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-[14px] font-bold text-ink">Add Gemini API Key(s)</h4>
              <p className="text-[11.5px] text-ink-muted">
                Paste 1 key or multiple keys (one per line or comma-separated). Get free keys from{' '}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="text-accent underline">
                  Google AI Studio
                </a>.
              </p>
            </div>
          </div>

          <Input
            label="Label (Optional)"
            placeholder="e.g. Primary Account, Backup Gmail"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />

          <textarea
            rows={3}
            value={rawKeys}
            onChange={(e) => setRawKeys(e.target.value)}
            placeholder="AIzaSy... (one per line or comma-separated)"
            className="w-full p-3 rounded-xl bg-subtle border border-line font-mono text-[12px] text-ink outline-none focus:border-accent resize-y"
          />

          <div className="flex justify-end">
            <Button type="submit" size="sm" leftIcon={Plus} loading={saving} disabled={!rawKeys.trim()}>
              Encrypt &amp; Add Key(s)
            </Button>
          </div>
        </form>
      </Card>

      {/* Stored Key List */}
      <Card className="overflow-hidden">
        <div className="px-5 py-3.5 border-b border-line/70 flex items-center justify-between">
          <h4 className="text-[13.5px] font-bold text-ink">Saved Keys ({keys.length})</h4>
          <span className="text-[11px] text-ink-muted">LRU rotation · No 4-key limit</span>
        </div>

        {keys.length === 0 ? (
          <div className="p-6 text-center text-[12.5px] text-ink-muted">
            No keys saved in your DB pool yet. Add 2+ free Gemini keys above so AI never stops if one key hits quota or gets cancelled.
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {keys.map((k) => {
              const badge = STATE_BADGE[k.state] || STATE_BADGE.healthy;
              const isBusy = busyId === k.id;
              return (
                <div key={k.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13.5px] font-semibold text-ink">{k.label}</span>
                      <span className="font-mono text-[11px] text-ink-muted">••••{k.last4}</span>
                      <Badge tone={badge.tone}>
                        {k.state === 'cooling' && k.cooldownSecondsLeft > 0
                          ? `Cooling ${k.cooldownSecondsLeft}s`
                          : badge.label}
                      </Badge>
                    </div>
                    <div className="num text-[11px] text-ink-muted flex items-center gap-3 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-positive">
                        <CheckCircle2 className="w-3 h-3" /> {k.successCount} ok
                      </span>
                      <span className="inline-flex items-center gap-1 text-negative">
                        <AlertTriangle className="w-3 h-3" /> {k.errorCount} err
                      </span>
                      {k.lastUsedAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {new Date(k.lastUsedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                    {k.lastError && (
                      <p className="text-[11px] text-negative truncate max-w-lg" title={k.lastError}>
                        {k.lastError}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={isBusy}
                      onClick={() => handleTest(k.id)}
                      className="min-h-[40px] sm:min-h-0"
                    >
                      Test
                    </Button>
                    {(k.isInvalid || k.state === 'cooling') && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReset(k.id)}
                        title="Clear cooldown / invalid flag"
                        className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-subtle sm:bg-transparent inline-flex items-center justify-center text-accent hover:bg-accent-soft"
                      >
                        <RefreshCw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggle(k.id)}
                      title={k.isDisabled ? 'Enable key' : 'Disable key'}
                      className={`w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-subtle sm:bg-transparent inline-flex items-center justify-center ${
                        k.isDisabled ? 'text-ink-muted hover:bg-subtle' : 'text-positive hover:bg-positive-soft'
                      }`}
                    >
                      <Power className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(k.id)}
                      title="Delete key"
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg bg-subtle sm:bg-transparent inline-flex items-center justify-center text-ink-muted hover:text-negative hover:bg-negative-soft"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};

export default AiKeysSettings;
