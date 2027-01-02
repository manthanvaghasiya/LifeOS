import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Plus, BookOpen, Loader2, MousePointerClick } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, SearchInput, Button, EmptyState } from '../ui/ds';
import KhataSummaryBar from './khata/KhataSummaryBar';
import PartyCard from './khata/PartyCard';
import PartyFormModal from './khata/PartyFormModal';
import SettlePartyModal from './khata/SettlePartyModal';
import PartyLedgerDrawer from './khata/PartyLedgerDrawer';
import PartyLedgerPanel from './khata/PartyLedgerPanel';

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const isDesktopViewport = () =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;

const KhataSection = ({ bankAccounts = [], onTransactionCreated }) => {
  const toast = useToast();
  const todayKey = getTodayKey();
  const defaultBank = bankAccounts[0] || '';

  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('all');

  // Modals / Drawers / Master-Detail selection
  const [showPartyForm, setShowPartyForm] = useState(false);
  const [editingPartyId, setEditingPartyId] = useState(null);
  const [partyForm, setPartyForm] = useState({
    name: '', phone: '', partyType: 'client', notes: '',
    openingAmount: '', openingType: 'receivable', openingDueDate: '',
  });
  const [savingParty, setSavingParty] = useState(false);
  const partyLockRef = useRef(false);

  // Desktop inline inspector selection vs Mobile modal sheet
  const [selectedPartyId, setSelectedPartyId] = useState(null);
  const [mobileDrawerPartyId, setMobileDrawerPartyId] = useState(null);

  const [settleParty, setSettleParty] = useState(null);
  const [settleMode, setSettleMode] = useState('Bank');
  const [settleBank, setSettleBank] = useState(defaultBank);
  const [settling, setSettling] = useState(false);

  const [linkEntryModal, setLinkEntryModal] = useState(null); // { partyId, partyName, entry }
  const [linkMode, setLinkMode] = useState('Bank');
  const [linkBank, setLinkBank] = useState(defaultBank);
  const [linkingEntry, setLinkingEntry] = useState(false);

  const [entryForm, setEntryForm] = useState({
    entryType: 'receivable', amount: '', date: todayKey, dueDate: '',
    note: '', recordInFinance: true, paymentMode: 'Bank', bankAccountName: defaultBank,
  });
  const [savingEntry, setSavingEntry] = useState(false);

  const fetchParties = useCallback(async () => {
    try {
      const res = await API.get('/khata');
      setParties(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error('Failed to load Business Khata.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchParties();
  }, [fetchParties]);

  // Keep Khata live when an entry is logged from + Add Transaction modal or Activity Undo
  useEffect(() => {
    const handleSync = (e) => {
      const entity = e?.detail?.entityType;
      if (!entity || entity === 'khata' || entity === 'transaction') {
        fetchParties();
      }
    };
    window.addEventListener('lifeos-data-updated', handleSync);
    return () => window.removeEventListener('lifeos-data-updated', handleSync);
  }, [fetchParties]);

  const stats = useMemo(() => {
    let totalGet = 0;
    let totalGive = 0;
    let receivableCount = 0;
    let payableCount = 0;
    let overdueCount = 0;
    parties.forEach((p) => {
      if (p.balance > 0) {
        totalGet += p.balance;
        receivableCount += 1;
      } else if (p.balance < 0) {
        totalGive += Math.abs(p.balance);
        payableCount += 1;
      }
      if (p.nextDueDate && Math.abs(p.balance) > 0.009) {
        if (new Date(p.nextDueDate).toISOString().split('T')[0] < todayKey) overdueCount += 1;
      }
    });
    return {
      totalGet: Math.round(totalGet * 100) / 100,
      totalGive: Math.round(totalGive * 100) / 100,
      net: Math.round((totalGet - totalGive) * 100) / 100,
      receivableCount,
      payableCount,
      overdueCount,
    };
  }, [parties, todayKey]);

  const filteredParties = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return parties.filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.phone || '').toLowerCase().includes(q) ||
        (p.notes || '').toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (filterMode === 'get') return p.balance > 0;
      if (filterMode === 'give') return p.balance < 0;
      if (filterMode === 'settled') return Math.abs(p.balance) <= 0.009;
      if (filterMode === 'client') return p.partyType === 'client';
      if (filterMode === 'vendor') return p.partyType === 'vendor';
      return true;
    });
  }, [parties, searchTerm, filterMode]);

  // Keep desktop inspector pinned to a valid visible party automatically
  useEffect(() => {
    if (filteredParties.length === 0) {
      if (selectedPartyId !== null) setSelectedPartyId(null);
      return;
    }
    const stillVisible = filteredParties.some((p) => p._id === selectedPartyId);
    if (!stillVisible) {
      setSelectedPartyId(filteredParties[0]._id);
    }
  }, [filteredParties, selectedPartyId]);

  const selectedParty = useMemo(
    () => parties.find((p) => p._id === selectedPartyId) || null,
    [parties, selectedPartyId]
  );

  const mobileDrawerParty = useMemo(
    () => parties.find((p) => p._id === mobileDrawerPartyId) || null,
    [parties, mobileDrawerPartyId]
  );

  const handleSelectParty = (party) => {
    setSelectedPartyId(party._id);
    if (!isDesktopViewport()) {
      setMobileDrawerPartyId(party._id);
    }
  };

  const resetPartyForm = () => {
    setEditingPartyId(null);
    setPartyForm({
      name: '', phone: '', partyType: 'client', notes: '',
      openingAmount: '', openingType: 'receivable', openingDueDate: '',
    });
    setShowPartyForm(false);
  };

  const handleSaveParty = async (e) => {
    e.preventDefault();
    if (!partyForm.name.trim() || partyLockRef.current) return;
    partyLockRef.current = true;
    setSavingParty(true);
    try {
      if (editingPartyId) {
        const res = await API.put(`/khata/${editingPartyId}`, {
          name: partyForm.name.trim(),
          phone: partyForm.phone.trim(),
          partyType: partyForm.partyType,
          notes: partyForm.notes.trim(),
        });
        setParties((prev) => prev.map((p) => (p._id === editingPartyId ? res.data : p)));
        toast.success('Party updated.');
      } else {
        const res = await API.post('/khata', {
          name: partyForm.name.trim(),
          phone: partyForm.phone.trim(),
          partyType: partyForm.partyType,
          notes: partyForm.notes.trim(),
          openingAmount: partyForm.openingAmount ? Number(partyForm.openingAmount) : 0,
          openingType: partyForm.openingType,
          openingDueDate: partyForm.openingDueDate || null,
        });
        setParties((prev) => [res.data, ...prev]);
        setSelectedPartyId(res.data._id);
        toast.success('Party added to Khata.');
      }
      resetPartyForm();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save party.');
    } finally {
      partyLockRef.current = false;
      setSavingParty(false);
    }
  };

  const handleDeleteParty = async (id) => {
    if (!window.confirm('Delete this party and all its Khata entries?')) return;
    try {
      await API.delete(`/khata/${id}`);
      setParties((prev) => prev.filter((p) => p._id !== id));
      if (selectedPartyId === id) setSelectedPartyId(null);
      if (mobileDrawerPartyId === id) setMobileDrawerPartyId(null);
      toast.success('Party deleted.');
    } catch {
      toast.error('Failed to delete party.');
    }
  };

  const handleAddEntry = async (e) => {
    e.preventDefault();
    const targetParty = mobileDrawerParty || selectedParty;
    if (!targetParty || !entryForm.amount || Number(entryForm.amount) <= 0 || savingEntry) return false;
    setSavingEntry(true);
    const canSyncFinance = entryForm.entryType !== 'payable';
    try {
      const res = await API.post(`/khata/${targetParty._id}/entries`, {
        entryType: entryForm.entryType,
        amount: Number(entryForm.amount),
        date: entryForm.date || todayKey,
        dueDate: (entryForm.entryType === 'receivable' || entryForm.entryType === 'payable') ? (entryForm.dueDate || null) : null,
        note: entryForm.note.trim(),
        recordInFinance: canSyncFinance ? Boolean(entryForm.recordInFinance) : false,
        paymentMode: entryForm.paymentMode,
        bankAccountName: entryForm.paymentMode === 'Bank' ? (entryForm.bankAccountName || defaultBank) : null,
      });
      setParties((prev) => prev.map((p) => (p._id === targetParty._id ? res.data.party : p)));
      if (res.data.transaction) {
        onTransactionCreated?.(res.data.transaction);
        window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
      }
      setEntryForm((prev) => ({ ...prev, amount: '', dueDate: '', note: '' }));
      toast.success(
        res.data.transaction
          ? `Recorded in Khata & ${entryForm.paymentMode === 'Bank' ? (entryForm.bankAccountName || defaultBank || 'Bank') : 'Cash'}.`
          : 'Entry added.'
      );
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add entry.');
      return false;
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (entryId) => {
    const targetParty = mobileDrawerParty || selectedParty;
    if (!targetParty || !window.confirm('Remove this entry? If linked to a bank/cash entry, that will also be removed.')) return;
    try {
      const res = await API.delete(`/khata/${targetParty._id}/entries/${entryId}`);
      const updatedParty = res.data?.party || res.data;
      setParties((prev) => prev.map((p) => (p._id === targetParty._id ? updatedParty : p)));
      if (res.data?.deletedTransactionId) {
        window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
      }
      toast.success(res.data?.deletedTransactionId ? 'Entry & linked Finance debit removed.' : 'Entry removed.');
    } catch {
      toast.error('Failed to remove entry.');
    }
  };

  const handleOpenLinkEntry = (party, entry) => {
    setLinkEntryModal({ partyId: party._id, partyName: party.name, entry });
    setLinkMode(entry.paymentMode || 'Bank');
    setLinkBank(entry.bankAccountName || defaultBank);
  };

  const handleConfirmLinkEntry = async () => {
    if (!linkEntryModal || linkingEntry) return;
    setLinkingEntry(true);
    try {
      const bank = linkMode === 'Bank' ? (linkBank || defaultBank) : null;
      const res = await API.post(`/khata/${linkEntryModal.partyId}/entries/${linkEntryModal.entry._id}/link-finance`, {
        paymentMode: linkMode,
        bankAccountName: bank,
      });
      setParties((prev) => prev.map((p) => (p._id === linkEntryModal.partyId ? res.data.party : p)));
      if (res.data.transaction) {
        onTransactionCreated?.(res.data.transaction);
        window.dispatchEvent(new CustomEvent('lifeos-data-updated', { detail: { entityType: 'transaction' } }));
      }
      toast.success(`Synced with ${bank || 'Cash'}!`);
      setLinkEntryModal(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not link entry to bank.');
    } finally {
      setLinkingEntry(false);
    }
  };

  const handleEditParty = (p) => {
    setMobileDrawerPartyId(null);
    setEditingPartyId(p._id);
    setPartyForm({
      name: p.name || '',
      phone: p.phone || '',
      partyType: p.partyType || 'client',
      notes: p.notes || '',
      openingAmount: '',
      openingType: 'receivable',
      openingDueDate: '',
    });
    setShowPartyForm(true);
  };

  const handleOpenSettle = (p) => {
    setMobileDrawerPartyId(null);
    setSettleParty(p);
  };

  const handleConfirmSettle = async () => {
    if (!settleParty || Math.abs(settleParty.balance) <= 0.009 || settling) return;
    setSettling(true);
    try {
      const bank = settleMode === 'Bank' ? (settleBank || defaultBank) : null;
      const res = await API.post(`/khata/${settleParty._id}/settle`, {
        paymentMode: settleMode,
        bankAccountName: bank,
        date: todayKey,
        recordInFinance: true,
        note: `Settled via ${bank || 'Cash'}`,
      });
      setParties((prev) => prev.map((p) => (p._id === settleParty._id ? res.data.party : p)));
      if (res.data.transaction) onTransactionCreated?.(res.data.transaction);
      toast.success(`Settled & logged in ${bank || 'Cash'}.`);
      setSettleParty(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to settle party.');
    } finally {
      setSettling(false);
    }
  };

  if (loading) {
    return (
      <Card padding="lg" className="flex flex-col items-center justify-center gap-2 text-ink-muted py-16">
        <Loader2 className="w-7 h-7 animate-spin text-accent" />
        <span className="text-[13px]">Loading Business Khata...</span>
      </Card>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <KhataSummaryBar stats={stats} />

      {/* Search + Filter Toolbar — clean single-row search + add on mobile */}
      <div className="space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-3">
        <div className="flex items-center gap-2 min-w-0 lg:flex-1">
          <SearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search client or vendor..."
            className="flex-1 min-w-0 sm:max-w-xs"
          />
          <Button
            leftIcon={Plus}
            onClick={() => { resetPartyForm(); setShowPartyForm(true); }}
            className="lg:hidden shrink-0 h-10 px-3.5"
          >
            <span className="min-[390px]:hidden">Add</span>
            <span className="hidden min-[390px]:inline">Add Party</span>
          </Button>
        </div>

        <div className="flex items-center gap-2 min-w-0 lg:flex-1 lg:justify-end">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-3 min-[375px]:-mx-4 px-3 min-[375px]:px-4 lg:mx-0 lg:px-0 pb-0.5 lg:pb-0 w-full lg:w-auto">
            {[
              { id: 'all', label: 'All', mobileLabel: 'All' },
              { id: 'get', label: 'Receivable', mobileLabel: 'Get' },
              { id: 'give', label: 'Payable', mobileLabel: 'Give' },
              { id: 'client', label: 'Clients', mobileLabel: 'Clients' },
              { id: 'vendor', label: 'Vendors', mobileLabel: 'Vendors' },
              { id: 'settled', label: 'Settled', mobileLabel: 'Settled' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`min-h-[36px] lg:min-h-0 lg:h-8 px-3.5 lg:px-3 rounded-full text-[12px] font-semibold lg:font-medium border whitespace-nowrap transition-colors shrink-0 active:scale-95 ${
                  filterMode === f.id
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink hover:border-accent/40'
                }`}
              >
                <span className="lg:hidden">{f.mobileLabel}</span>
                <span className="hidden lg:inline">{f.label}</span>
              </button>
            ))}
          </div>

          <Button
            leftIcon={Plus}
            onClick={() => { resetPartyForm(); setShowPartyForm(true); }}
            className="hidden lg:inline-flex shrink-0"
          >
            Add Party
          </Button>
        </div>
      </div>

      {/* Master-Detail on lg+ / Card Grid on < lg */}
      {filteredParties.length > 0 ? (
        <>
          {/* DESKTOP MASTER-DETAIL SPLIT WORKSPACE */}
          <div className="hidden lg:grid lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 xl:col-span-4 space-y-2.5 max-h-[calc(100vh-260px)] overflow-y-auto pr-1">
              <div className="flex items-center justify-between px-1 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <span>Parties</span>
                <span className="num">{filteredParties.length} shown</span>
              </div>
              {filteredParties.map((party) => (
                <PartyCard
                  key={party._id}
                  party={party}
                  todayKey={todayKey}
                  isSelected={party._id === selectedPartyId}
                  onOpenLedger={handleSelectParty}
                  onSettle={handleOpenSettle}
                />
              ))}
            </div>

            <Card padding="lg" className="lg:col-span-7 xl:col-span-8 sticky top-[76px]">
              {selectedParty ? (
                <PartyLedgerPanel
                  party={selectedParty}
                  bankAccounts={bankAccounts}
                  entryForm={entryForm}
                  setEntryForm={setEntryForm}
                  savingEntry={savingEntry}
                  onAddEntry={handleAddEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onLinkEntry={(entry) => handleOpenLinkEntry(selectedParty, entry)}
                  onEditParty={handleEditParty}
                  onDeleteParty={handleDeleteParty}
                  onOpenSettle={handleOpenSettle}
                  showHeader
                  todayKey={todayKey}
                />
              ) : (
                <EmptyState
                  icon={MousePointerClick}
                  title="Select a party"
                  description="Choose a client or vendor on the left to inspect their running ledger and log entries."
                />
              )}
            </Card>
          </div>

          {/* MOBILE & TABLET GROUPED PASSBOOK LIST */}
          <div className="lg:hidden rounded-2xl bg-surface border border-line overflow-hidden divide-y divide-line shadow-xs">
            {filteredParties.map((party) => (
              <PartyCard
                key={party._id}
                party={party}
                todayKey={todayKey}
                onOpenLedger={handleSelectParty}
                onSettle={handleOpenSettle}
              />
            ))}
          </div>
        </>
      ) : (
        <Card>
          <EmptyState
            icon={BookOpen}
            title="No parties found"
            description="Add a client or vendor to start tracking receivables and payables."
            action={
              <Button leftIcon={Plus} onClick={() => { resetPartyForm(); setShowPartyForm(true); }}>
                Add Party
              </Button>
            }
          />
        </Card>
      )}

      <PartyFormModal
        isOpen={showPartyForm}
        onClose={resetPartyForm}
        editingPartyId={editingPartyId}
        partyForm={partyForm}
        setPartyForm={setPartyForm}
        saving={savingParty}
        onSubmit={handleSaveParty}
      />

      <SettlePartyModal
        party={settleParty}
        onClose={() => setSettleParty(null)}
        bankAccounts={bankAccounts}
        settleMode={settleMode}
        setSettleMode={setSettleMode}
        settleBank={settleBank}
        setSettleBank={setSettleBank}
        settling={settling}
        onConfirmSettle={handleConfirmSettle}
      />

      {/* Mobile-only modal drawer */}
      <PartyLedgerDrawer
        party={mobileDrawerParty}
        onClose={() => setMobileDrawerPartyId(null)}
        bankAccounts={bankAccounts}
        entryForm={entryForm}
        setEntryForm={setEntryForm}
        savingEntry={savingEntry}
        onAddEntry={handleAddEntry}
        onDeleteEntry={handleDeleteEntry}
        onLinkEntry={(entry) => handleOpenLinkEntry(mobileDrawerParty, entry)}
        onEditParty={handleEditParty}
        onDeleteParty={handleDeleteParty}
        onOpenSettle={handleOpenSettle}
        todayKey={todayKey}
      />

      {/* 1-Click Deduct / Sync Existing Khata Entry to Bank or Cash */}
      {linkEntryModal && (
        <div
          className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          onClick={() => !linkingEntry && setLinkEntryModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-surface border border-line p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="text-[16px] font-bold text-ink">
                {linkEntryModal.entry.entryType === 'payment_in' ? 'Add to Bank / Cash' : 'Deduct from Bank / Cash'}
              </h3>
              <p className="text-[12.5px] text-ink-muted mt-0.5">
                {linkEntryModal.partyName} · ₹{Number(linkEntryModal.entry.amount).toLocaleString('en-IN')}
                {linkEntryModal.entry.note ? ` · ${linkEntryModal.entry.note}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-2xl bg-subtle border border-line h-11">
              {['Bank', 'Cash'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLinkMode(mode)}
                  className={`rounded-xl text-[13px] font-semibold transition-colors ${
                    linkMode === mode ? 'bg-surface text-ink shadow-xs border border-line' : 'text-ink-muted'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {linkMode === 'Bank' && bankAccounts.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {bankAccounts.map((bank) => {
                  const active = (linkBank || defaultBank) === bank;
                  return (
                    <button
                      key={bank}
                      type="button"
                      onClick={() => setLinkBank(bank)}
                      className={`h-10 px-4 rounded-xl text-[13px] font-semibold border transition-colors ${
                        active ? 'bg-accent text-white border-accent' : 'bg-subtle border-line text-ink-secondary'
                      }`}
                    >
                      {bank}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <Button variant="secondary" className="flex-1" onClick={() => setLinkEntryModal(null)} disabled={linkingEntry}>
                Cancel
              </Button>
              <Button className="flex-1" loading={linkingEntry} onClick={handleConfirmLinkEntry}>
                {linkEntryModal.entry.entryType === 'payment_in' ? 'Add Now' : 'Deduct Now'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KhataSection;
