import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Plus, BookOpen, Loader2 } from 'lucide-react';
import API from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Card, SearchInput, Button, EmptyState } from '../ui/ds';
import KhataSummaryBar from './khata/KhataSummaryBar';
import PartyCard from './khata/PartyCard';
import PartyFormModal from './khata/PartyFormModal';
import SettlePartyModal from './khata/SettlePartyModal';
import PartyLedgerDrawer from './khata/PartyLedgerDrawer';

const getTodayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const KhataSection = ({ bankAccounts = [], onTransactionCreated }) => {
  const toast = useToast();
  const todayKey = getTodayKey();
  const defaultBank = bankAccounts[0] || '';

  const [parties, setParties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('all');

  // Modals / Drawers
  const [showPartyForm, setShowPartyForm] = useState(false);
  const [editingPartyId, setEditingPartyId] = useState(null);
  const [partyForm, setPartyForm] = useState({
    name: '', phone: '', partyType: 'client', notes: '',
    openingAmount: '', openingType: 'receivable', openingDueDate: '',
  });
  const [savingParty, setSavingParty] = useState(false);
  const partyLockRef = useRef(false);

  const [activePartyId, setActivePartyId] = useState(null);
  const [settleParty, setSettleParty] = useState(null);
  const [settleMode, setSettleMode] = useState('Bank');
  const [settleBank, setSettleBank] = useState(defaultBank);
  const [settling, setSettling] = useState(false);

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

  const stats = useMemo(() => {
    let totalGet = 0;
    let totalGive = 0;
    let overdueCount = 0;
    parties.forEach((p) => {
      if (p.balance > 0) totalGet += p.balance;
      else if (p.balance < 0) totalGive += Math.abs(p.balance);
      if (p.nextDueDate && Math.abs(p.balance) > 0.009) {
        if (new Date(p.nextDueDate).toISOString().split('T')[0] < todayKey) overdueCount += 1;
      }
    });
    return {
      totalGet: Math.round(totalGet * 100) / 100,
      totalGive: Math.round(totalGive * 100) / 100,
      net: Math.round((totalGet - totalGive) * 100) / 100,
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

  const activeParty = useMemo(
    () => parties.find((p) => p._id === activePartyId) || null,
    [parties, activePartyId]
  );

  const resetPartyForm = () => {
    setEditingPartyId(null);
    setPartyForm({ name: '', phone: '', partyType: 'client', notes: '', openingAmount: '', openingType: 'receivable', openingDueDate: '' });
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
      if (activePartyId === id) setActivePartyId(null);
      toast.success('Party deleted.');
    } catch {
      toast.error('Failed to delete party.');
    }
  };

  const handleAddEntry = async (e) => {
    e.preventDefault();
    if (!activeParty || !entryForm.amount || Number(entryForm.amount) <= 0 || savingEntry) return;
    setSavingEntry(true);
    const isPayment = entryForm.entryType === 'payment_in' || entryForm.entryType === 'payment_out';
    try {
      const res = await API.post(`/khata/${activeParty._id}/entries`, {
        entryType: entryForm.entryType,
        amount: Number(entryForm.amount),
        date: entryForm.date || todayKey,
        dueDate: !isPayment ? (entryForm.dueDate || null) : null,
        note: entryForm.note.trim(),
        recordInFinance: isPayment ? entryForm.recordInFinance : false,
        paymentMode: entryForm.paymentMode,
        bankAccountName: entryForm.paymentMode === 'Bank' ? (entryForm.bankAccountName || defaultBank) : null,
      });
      setParties((prev) => prev.map((p) => (p._id === activeParty._id ? res.data.party : p)));
      if (res.data.transaction) onTransactionCreated?.(res.data.transaction);
      setEntryForm((prev) => ({ ...prev, amount: '', dueDate: '', note: '' }));
      toast.success(res.data.transaction ? 'Recorded in Khata & Finance.' : 'Entry added.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add entry.');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async (entryId) => {
    if (!activeParty || !window.confirm('Remove this entry?')) return;
    try {
      const res = await API.delete(`/khata/${activeParty._id}/entries/${entryId}`);
      setParties((prev) => prev.map((p) => (p._id === activeParty._id ? res.data : p)));
      toast.success('Entry removed.');
    } catch {
      toast.error('Failed to remove entry.');
    }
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
    <div className="space-y-4">
      <KhataSummaryBar stats={stats} />

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
          <SearchInput
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search client or vendor..."
            className="sm:max-w-xs"
          />
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {[
              { id: 'all', label: 'All' },
              { id: 'get', label: "You'll Get" },
              { id: 'give', label: "You'll Give" },
              { id: 'client', label: 'Clients' },
              { id: 'vendor', label: 'Vendors' },
              { id: 'settled', label: 'Settled' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`h-8 px-3 rounded-full text-[12px] font-medium border whitespace-nowrap transition-colors ${
                  filterMode === f.id
                    ? 'bg-ink text-surface border-ink'
                    : 'bg-surface text-ink-secondary border-line hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <Button leftIcon={Plus} onClick={() => { resetPartyForm(); setShowPartyForm(true); }}>
          Add Party
        </Button>
      </div>

      {/* Party Cards Grid */}
      {filteredParties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredParties.map((party) => (
            <PartyCard
              key={party._id}
              party={party}
              todayKey={todayKey}
              onOpenLedger={(p) => setActivePartyId(p._id)}
              onSettle={(p) => setSettleParty(p)}
            />
          ))}
        </div>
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

      <PartyLedgerDrawer
        party={activeParty}
        onClose={() => setActivePartyId(null)}
        bankAccounts={bankAccounts}
        entryForm={entryForm}
        setEntryForm={setEntryForm}
        savingEntry={savingEntry}
        onAddEntry={handleAddEntry}
        onDeleteEntry={handleDeleteEntry}
        onEditParty={(p) => {
          setActivePartyId(null);
          setEditingPartyId(p._id);
          setPartyForm({ name: p.name || '', phone: p.phone || '', partyType: p.partyType || 'client', notes: p.notes || '', openingAmount: '', openingType: 'receivable', openingDueDate: '' });
          setShowPartyForm(true);
        }}
        onDeleteParty={handleDeleteParty}
        onOpenSettle={(p) => {
          setActivePartyId(null);
          setSettleParty(p);
        }}
      />
    </div>
  );
};

export default KhataSection;
