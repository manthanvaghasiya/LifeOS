import React, { useState } from 'react';
import { Home, Code2, Briefcase, Layers, Check, Banknote, CreditCard } from 'lucide-react';
import { ResponsiveModal, Button, Input, Select } from '../ui/ds';
import MaterialSwitch from '../ui/MaterialSwitch';

const getTodayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const TYPE_OPTIONS = [
  { id: 'home', label: 'New Flat / Home', desc: 'Registration, lawn, interior, carpentry, electrician...', icon: Home },
  { id: 'software', label: 'Software / Website', desc: 'WordPress, SaaS, client app builds & milestones', icon: Code2 },
  { id: 'business', label: 'Business Capex', desc: 'Office setup, equipment, big expansion', icon: Briefcase },
  { id: 'custom', label: 'Custom Project', desc: 'Start clean with your own phases', icon: Layers },
];

export const CreateProjectModal = ({ isOpen, onClose, onSave, saving }) => {
  const [name, setName] = useState('');
  const [type, setType] = useState('home');
  const [subtitle, setSubtitle] = useState('');
  const [totalBudget, setTotalBudget] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [applyTemplate, setApplyTemplate] = useState(true);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    onSave({
      name: name.trim(),
      type,
      subtitle: subtitle.trim(),
      totalBudget: Number(totalBudget) || 0,
      targetDate: targetDate || null,
      applyTemplate: type === 'home' || type === 'software' ? applyTemplate : false,
    });
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="New Big Project"
      subtitle="Track rooms, contractors, total costs & daily tasks separately from monthly charts."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-create-project-form" loading={saving} leftIcon={Check} disabled={!name.trim()}>
            Create Project
          </Button>
        </>
      }
    >
      <form id="lifeos-create-project-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TYPE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = type === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setType(opt.id)}
                className={`p-3 rounded-2xl border text-left flex items-start gap-2.5 transition-all ${
                  active
                    ? 'bg-accent-soft border-accent text-ink shadow-xs'
                    : 'glass-well text-ink-secondary hover:border-accent/35'
                }`}
              >
                <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${active ? 'bg-accent text-white' : 'bg-surface text-accent border border-line'}`}>
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-ink">{opt.label}</div>
                  <div className="text-[11px] text-ink-muted leading-snug mt-0.5">{opt.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <Input
          label="Project Name"
          required
          autoFocus
          placeholder={type === 'home' ? 'e.g. My New 3BHK Flat' : 'e.g. Master WordPress Agency Site'}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label="Location / Client (Optional)"
            placeholder={type === 'home' ? 'e.g. Vesu, Surat' : 'e.g. Self / Client'}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
          <Input
            label="Target Budget (₹)"
            type="number"
            min="0"
            placeholder="e.g. 1500000"
            value={totalBudget}
            onChange={(e) => setTotalBudget(e.target.value)}
            inputClassName="num"
          />
          <Input
            label="Target Date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            inputClassName="num"
          />
        </div>

        {(type === 'home' || type === 'software') && (
          <div className="p-3.5 rounded-2xl glass-well flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-ink">
                {type === 'home' ? 'Seed New Flat Rooms & Trades' : 'Seed Software Build Phases'}
              </div>
              <div className="text-[11.5px] text-ink-muted">
                {type === 'home'
                  ? 'Registration, Possession, Lawn, Interior, Carpentry, Electrician, Plumbing, Painting & Appliances.'
                  : 'Discovery, UI/UX Design, Core Dev, Pages, QA Testing & Launch.'}
              </div>
            </div>
            <MaterialSwitch checked={applyTemplate} onChange={setApplyTemplate} ariaLabel="Seed starter template" />
          </div>
        )}
      </form>
    </ResponsiveModal>
  );
};

export const LogPaymentModal = ({
  isOpen,
  onClose,
  onSave,
  saving,
  phases = [],
  vendors = [],
  bankAccounts = [],
  presetPhaseId = '',
  presetVendorId = '',
  presetTitle = '',
  presetAmount = '',
  presetPaymentMode = '',
  milestoneId = null,
}) => {
  const presetVendor = vendors.find((x) => x._id === presetVendorId);
  const [title, setTitle] = useState(
    presetTitle || (presetVendor ? `Payment to ${presetVendor.name}` : '')
  );
  const [amount, setAmount] = useState(presetAmount ? String(presetAmount) : '');
  const [date, setDate] = useState(getTodayLocal());
  const [phaseId, setPhaseId] = useState(presetPhaseId || '');
  const [vendorId, setVendorId] = useState(presetVendorId || '');
  const [paymentKind, setPaymentKind] = useState('milestone');
  const [paymentMode, setPaymentMode] = useState(
    presetPaymentMode === 'Cash' || presetPaymentMode === 'Bank'
      ? presetPaymentMode
      : bankAccounts.length > 0 ? 'Bank' : 'Cash'
  );
  const [bankAccountName, setBankAccountName] = useState(bankAccounts[0] || '');
  const [excludeFromBalance, setExcludeFromBalance] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !Number(amount) || saving) return;
    onSave({
      title: title.trim(),
      amount: Number(amount),
      date,
      phaseId: phaseId || null,
      vendorId: vendorId || null,
      paymentKind,
      paymentMode,
      bankAccountName: paymentMode === 'Bank' ? (bankAccountName || bankAccounts[0] || null) : null,
      excludeFromBalance,
      milestoneId: milestoneId || null,
    });
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={milestoneId ? 'Confirm Planned Payment' : 'Log Project Payment (Capex)'}
      subtitle={
        excludeFromBalance
          ? 'Saved in your Cost Book only — current Bank/Cash balance will NOT change.'
          : 'Deducts from your real bank/cash balance — excluded from monthly spending charts.'
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-capex-pay-form" loading={saving} leftIcon={Check} disabled={!title.trim() || !Number(amount)}>
            Save Payment
          </Button>
        </>
      }
    >
      <form id="lifeos-capex-pay-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl bento-tint px-5 py-4 flex flex-col items-center gap-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-widest text-ink-muted">Amount Paid</span>
          <div className="inline-flex items-baseline gap-1">
            <span className="text-[26px] font-semibold text-ink-muted">₹</span>
            <input
              type="number"
              min="1"
              step="any"
              required
              autoFocus
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="num w-44 bg-transparent text-[38px] font-bold text-ink text-center outline-none placeholder:text-ink-muted/40"
            />
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-accent-soft/60 border border-accent/25 flex items-center justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-bold text-ink">Already paid earlier (Past Record)</div>
            <div className="text-[11px] text-ink-secondary leading-snug">
              ON = counts in My Flat total only; does <strong>not</strong> reduce your live Bank/Cash balance.
            </div>
          </div>
          <MaterialSwitch
            checked={excludeFromBalance}
            onChange={setExcludeFromBalance}
            ariaLabel="Exclude from live Bank or Cash balance"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr,150px] gap-3">
          <Input
            label="Description"
            required
            placeholder="e.g. Carpentry Advance, Switchboards"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            inputClassName="num"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Room / Phase"
            value={phaseId}
            onChange={(e) => setPhaseId(e.target.value)}
            options={[
              { value: '', label: 'General / Unassigned' },
              ...phases.map((p) => ({ value: p._id, label: p.name })),
            ]}
          />
          <Select
            label="Contractor / Vendor"
            value={vendorId}
            onChange={(e) => setVendorId(e.target.value)}
            options={[
              { value: '', label: 'Direct / Material' },
              ...vendors.map((v) => ({ value: v._id, label: `${v.name}${v.role ? ` (${v.role})` : ''}` })),
            ]}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Payment Type"
            value={paymentKind}
            onChange={(e) => setPaymentKind(e.target.value)}
            options={[
              { value: 'advance', label: 'Advance' },
              { value: 'milestone', label: 'Milestone' },
              { value: 'material', label: 'Material Purchase' },
              { value: 'labour', label: 'Labour Charge' },
              { value: 'final', label: 'Final Settlement' },
              { value: 'other', label: 'Other' },
            ]}
          />

          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-ink-secondary">Payment Mode</label>
            <div className="grid grid-cols-2 p-1 rounded-[10px] bg-subtle border border-line h-10">
              {['Bank', 'Cash'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPaymentMode(mode)}
                  className={`rounded-[7px] text-[12px] font-semibold inline-flex items-center justify-center gap-1 transition-all ${
                    paymentMode === mode ? 'bg-surface text-ink shadow-xs border border-line' : 'text-ink-muted'
                  }`}
                >
                  {mode === 'Bank' ? <CreditCard className="w-3.5 h-3.5" /> : <Banknote className="w-3.5 h-3.5" />}
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {paymentMode === 'Bank' && bankAccounts.length > 0 && (
          <Select
            label="Bank Account"
            value={bankAccountName}
            onChange={(e) => setBankAccountName(e.target.value)}
            options={bankAccounts.map((b) => ({ value: b, label: b }))}
          />
        )}
      </form>
    </ResponsiveModal>
  );
};

export const PhaseModal = ({ isOpen, onClose, initialPhase, onSave, saving }) => {
  const [name, setName] = useState(initialPhase?.name || '');
  const [estimatedBudget, setEstimatedBudget] = useState(
    initialPhase?.estimatedBudget ? String(initialPhase.estimatedBudget) : ''
  );
  const [status, setStatus] = useState(initialPhase?.status || 'pending');
  const [notes, setNotes] = useState(initialPhase?.notes || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    onSave({
      name: name.trim(),
      estimatedBudget: Number(estimatedBudget) || 0,
      status,
      notes: notes.trim(),
    });
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={initialPhase ? 'Edit Room / Phase' : 'Add Room / Phase'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-phase-form" loading={saving} leftIcon={Check} disabled={!name.trim()}>
            Save Phase
          </Button>
        </>
      }
    >
      <form id="lifeos-phase-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Name"
          required
          autoFocus
          placeholder="e.g. Lawn & Terrace, Modular Kitchen, Backend API"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Estimated Budget (₹)"
            type="number"
            min="0"
            value={estimatedBudget}
            onChange={(e) => setEstimatedBudget(e.target.value)}
            inputClassName="num"
          />
          <Select
            label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            options={[
              { value: 'pending', label: 'Pending' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'done', label: 'Done' },
            ]}
          />
        </div>
        <Input
          label="Notes"
          placeholder="Scope, material specs, reminders..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </ResponsiveModal>
  );
};

export const VendorModal = ({ isOpen, onClose, initialVendor, phases = [], onSave, saving }) => {
  const [name, setName] = useState(initialVendor?.name || '');
  const [role, setRole] = useState(initialVendor?.role || '');
  const [phone, setPhone] = useState(initialVendor?.phone || '');
  const [quotedAmount, setQuotedAmount] = useState(
    initialVendor?.quotedAmount ? String(initialVendor.quotedAmount) : ''
  );
  const [phase, setPhase] = useState(initialVendor?.phase || '');
  const [notes, setNotes] = useState(initialVendor?.notes || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    onSave({
      name: name.trim(),
      role: role.trim(),
      phone: phone.trim(),
      quotedAmount: Number(quotedAmount) || 0,
      phase: phase || null,
      notes: notes.trim(),
    });
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={initialVendor ? 'Edit Contractor / Vendor' : 'Add Contractor / Vendor'}
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-vendor-form" loading={saving} leftIcon={Check} disabled={!name.trim()}>
            Save Contractor
          </Button>
        </>
      }
    >
      <form id="lifeos-vendor-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Name"
            required
            autoFocus
            placeholder="e.g. Ramesh Bhai"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            label="Trade / Role"
            placeholder="e.g. Electrician, Carpenter, Dev"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Phone / WhatsApp"
            type="tel"
            placeholder="98XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputClassName="num"
          />
          <Input
            label="Agreed Quote (₹)"
            type="number"
            min="0"
            placeholder="Total agreed amount"
            value={quotedAmount}
            onChange={(e) => setQuotedAmount(e.target.value)}
            inputClassName="num"
          />
        </div>
        <Select
          label="Linked Room / Phase"
          value={phase}
          onChange={(e) => setPhase(e.target.value)}
          options={[
            { value: '', label: 'General / Multiple Phases' },
            ...phases.map((p) => ({ value: p._id, label: p.name })),
          ]}
        />
        <Input
          label="Notes / Terms"
          placeholder="e.g. 30% advance, material excluded"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </form>
    </ResponsiveModal>
  );
};

export const BudgetModal = ({ isOpen, onClose, project, onSave, saving }) => {
  const [totalBudget, setTotalBudget] = useState(
    project?.totalBudget ? String(project.totalBudget) : ''
  );
  const [subtitle, setSubtitle] = useState(project?.subtitle || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (saving) return;
    onSave({
      totalBudget: Math.max(0, Number(totalBudget) || 0),
      subtitle: subtitle.trim(),
    });
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Set Overall Budget"
      subtitle="Compare your live Paid + Upcoming total against your max ceiling (e.g. ₹40,00,000)."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-budget-form" loading={saving} leftIcon={Check}>
            Save Budget
          </Button>
        </>
      }
    >
      <form id="lifeos-budget-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Total Target Budget (₹)"
          type="number"
          min="0"
          autoFocus
          placeholder="e.g. 4000000"
          value={totalBudget}
          onChange={(e) => setTotalBudget(e.target.value)}
          inputClassName="num"
        />
        <Input
          label="Short Note / Location (Optional)"
          placeholder="e.g. Flat deal ₹32.41L + Govt + ₹6L Interior"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
        />
      </form>
    </ResponsiveModal>
  );
};

export const MilestoneModal = ({ isOpen, onClose, initialMilestone, phases = [], onSave, saving }) => {
  const [label, setLabel] = useState(initialMilestone?.label || '');
  const [amount, setAmount] = useState(
    initialMilestone?.amount ? String(initialMilestone.amount) : ''
  );
  const [mode, setMode] = useState(initialMilestone?.mode || 'check');
  const [phaseId, setPhaseId] = useState(initialMilestone?.phaseId || '');
  const [dueNote, setDueNote] = useState(initialMilestone?.dueNote || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!label.trim() || Number(amount) < 0 || saving) return;
    onSave({
      label: label.trim(),
      amount: Math.max(0, Number(amount) || 0),
      mode,
      phaseId: phaseId || null,
      dueNote: dueNote.trim(),
    });
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title={initialMilestone ? 'Edit Planned Payment' : 'Add Upcoming Payment'}
      subtitle="Track pending checks, remaining cash, light meter, govt charges & estimates."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-milestone-form" loading={saving} leftIcon={Check} disabled={!label.trim()}>
            Save Item
          </Button>
        </>
      }
    >
      <form id="lifeos-milestone-form" onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Label"
          required
          autoFocus
          placeholder="e.g. Satakhat Check (10%), Light Meter Charge"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Expected Amount (₹)"
            type="number"
            min="0"
            required
            placeholder="e.g. 171000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputClassName="num"
          />
          <Select
            label="Payment Type"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            options={[
              { value: 'check', label: 'Cheque (White)' },
              { value: 'bank', label: 'Bank / UPI' },
              { value: 'cash', label: 'Cash' },
              { value: 'estimate', label: 'Rough Estimate' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </div>
        <Select
          label="Linked Work (Optional)"
          value={phaseId}
          onChange={(e) => setPhaseId(e.target.value)}
          options={[
            { value: '', label: 'General / Unassigned' },
            ...phases.map((p) => ({ value: p._id, label: p.name })),
          ]}
        />
        <Input
          label="Note / Check Point"
          placeholder="e.g. 10% of white amount, collect bill/receipt"
          value={dueNote}
          onChange={(e) => setDueNote(e.target.value)}
        />
      </form>
    </ResponsiveModal>
  );
};

export const ImportDealModal = ({ isOpen, onClose, onImport, saving }) => {
  const [rawJson, setRawJson] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!rawJson.trim() || saving) return;
    try {
      const parsed = JSON.parse(rawJson.trim());
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setError('Please paste a valid JSON object.');
        return;
      }
      onImport(parsed);
    } catch {
      setError('Invalid JSON. Make sure you copied the entire block cleanly.');
    }
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Quick Import Flat Sheet"
      subtitle="Paste your JSON deal summary to add budget, past payments (no balance deduction), and upcoming payments in 1 click. Safe to run again (skips duplicates)."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="lifeos-import-deal-form" loading={saving} leftIcon={Check} disabled={!rawJson.trim()}>
            Import All
          </Button>
        </>
      }
    >
      <form id="lifeos-import-deal-form" onSubmit={handleSubmit} className="space-y-3">
        <textarea
          rows={11}
          autoFocus
          value={rawJson}
          onChange={(e) => { setRawJson(e.target.value); setError(''); }}
          placeholder='{ "totalBudget": 4000000, "pastPayments": [...], "plannedPayments": [...] }'
          className="w-full p-3.5 rounded-2xl bg-subtle border border-line font-mono text-[12px] text-ink outline-none focus:border-accent resize-y"
        />
        {error && (
          <p className="text-[12px] font-semibold text-negative">{error}</p>
        )}
      </form>
    </ResponsiveModal>
  );
};
