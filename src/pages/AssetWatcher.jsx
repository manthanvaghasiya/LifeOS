import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import {
  LayoutGrid, Repeat, Coins, TrendingUp, Plus, Upload, RefreshCw,
  ChevronLeft, ChevronRight, Camera, Sparkles,
} from 'lucide-react';
import API from '../services/api';
import useAssets from '../hooks/useAssets';
import useCategories from '../hooks/useCategories';
import { useToast } from '../context/ToastContext';
import { Haptics } from '../utils/haptics';
import { PageContainer, PageHeader, Button } from '../components/ui/ds';
import AssetSkeleton from '../components/assets/AssetSkeleton';
import InvestorKpiStrip from '../components/assets/InvestorKpiStrip';
import HoldingsTab from '../components/assets/HoldingsTab';
import SipSchedulesTab from '../components/assets/SipSchedulesTab';
import MetalsTab from '../components/assets/MetalsTab';
import IpoTrackerTab from '../components/assets/IpoTrackerTab';
import WealthSimulatorTab from '../components/assets/WealthSimulatorTab';
import HoldingModal from '../components/assets/HoldingModal';
import UpdatePriceModal from '../components/assets/UpdatePriceModal';
import PriceHistoryModal from '../components/assets/PriceHistoryModal';
import ImportHoldingsModal from '../components/assets/ImportHoldingsModal';

const TABS = [
  { id: 'holdings', label: 'Holdings', mobileLabel: 'Holdings', icon: LayoutGrid },
  { id: 'sips', label: 'SIP Schedules', mobileLabel: 'SIPs', icon: Repeat },
  { id: 'metals', label: 'Gold & Silver', mobileLabel: 'Gold & Silver', icon: Coins },
  { id: 'ipos', label: 'Mainboard IPOs', mobileLabel: 'IPOs', icon: TrendingUp },
  { id: 'simulator', label: 'What-If Simulator', mobileLabel: 'Simulate', icon: Sparkles },
];

const toMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

const AssetWatcher = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    assets, addAsset, updateAsset, updateAssetPrice, replaceAsset, removeAsset,
    importAssets, refreshPrices, loading,
  } = useAssets();
  const { bankAccounts } = useCategories();

  const rawTab = searchParams.get('tab');
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'holdings';
  const setActiveTab = (id) => setSearchParams(id === 'holdings' ? {} : { tab: id }, { replace: true });

  // Unified Finance-style month switcher controlling ALL tabs & KPIs
  const [viewDate, setViewDate] = useState(() => new Date());
  const selectedMonth = toMonthKey(viewDate);
  const currentMonth = toMonthKey(new Date());
  const isCurrentMonth = selectedMonth === currentMonth;
  const isPastMonth = selectedMonth < currentMonth;
  const monthLabel = viewDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const shortMonthLabel = viewDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  const shiftMonth = (delta) => {
    Haptics.selection();
    setViewDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const [sips, setSips] = useState([]);
  const [ipos, setIpos] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [savingSnap, setSavingSnap] = useState(false);
  const [holdingModal, setHoldingModal] = useState({ open: false, asset: null, presetClass: null });
  const [priceAsset, setPriceAsset] = useState(null);
  const [historyAsset, setHistoryAsset] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [refreshingPrices, setRefreshingPrices] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [recRes, ipoRes, snapRes] = await Promise.all([
          API.get('/recurring'),
          API.get('/ipos'),
          API.get('/assets/snapshots'),
        ]);
        if (!active) return;
        setSips(Array.isArray(recRes.data) ? recRes.data.filter((r) => r.kind === 'sip') : []);
        setIpos(Array.isArray(ipoRes.data) ? ipoRes.data : []);
        setSnapshots(Array.isArray(snapRes.data) ? snapRes.data : []);
      } catch (err) {
        console.error('Failed to load investor data:', err);
        if (active) toast.error('Failed to load SIPs & IPOs.');
      }
    })();
    return () => { active = false; };
  }, [toast]);

  const activeSnapshot = useMemo(
    () => snapshots.find((s) => s.month === selectedMonth) || null,
    [snapshots, selectedMonth]
  );

  // If viewing a past month that has a saved snapshot, show that exact frozen month's holdings!
  const displayAssets = useMemo(() => {
    if (isPastMonth && activeSnapshot?.holdings?.length) {
      return activeSnapshot.holdings.map((h, i) => ({
        ...h,
        _id: `snap-${selectedMonth}-${i}`,
        _isSnapshot: true,
      }));
    }
    return assets;
  }, [isPastMonth, activeSnapshot, assets, selectedMonth]);

  const handleSaveSnapshot = async () => {
    if (savingSnap) return;
    setSavingSnap(true);
    try {
      const res = await API.post('/assets/snapshots', { month: selectedMonth });
      if (Array.isArray(res.data)) setSnapshots(res.data);
      toast.success(`Saved closing snapshot for ${monthLabel}!`);
    } catch {
      toast.error('Could not save monthly snapshot.');
    } finally {
      setSavingSnap(false);
    }
  };

  const handleSaveHolding = async (payload, editId) => {
    const res = editId ? await updateAsset(editId, payload) : await addAsset(payload);
    toast[res ? 'success' : 'error'](res ? (editId ? 'Holding updated.' : 'Holding added.') : 'Failed to save holding.');
    return Boolean(res);
  };

  const handleSavePrice = async (id, payload) => {
    const res = await updateAssetPrice(id, payload);
    if (res && historyAsset?._id === id) setHistoryAsset(res);
    toast[res ? 'success' : 'error'](res ? 'Price updated.' : 'Failed to update price.');
    return Boolean(res);
  };

  const handleDeleteAsset = async (id) => {
    if (!window.confirm('Delete this holding?')) return;
    const ok = await removeAsset(id);
    toast[ok ? 'success' : 'error'](ok ? 'Holding deleted.' : 'Failed to delete holding.');
  };

  const handleImportHoldings = async (payload) => {
    try {
      const res = await importAssets(payload);
      const { imported = 0, updated = 0, skipped = 0 } = res || {};
      const parts = [];
      if (imported) parts.push(`${imported} added`);
      if (updated) parts.push(`${updated} updated`);
      if (skipped) parts.push(`${skipped} skipped`);
      toast.success(parts.length ? `Import complete: ${parts.join(' · ')}` : 'No changes needed.');
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not import holdings.');
      return false;
    }
  };

  const handleImportIpos = async (iposList) => {
    try {
      const res = await API.post('/ipos/import', { ipos: iposList });
      if (Array.isArray(res.data?.ipos)) setIpos(res.data.ipos);
      const { imported = 0, updated = 0 } = res.data || {};
      toast.success(`Realized IPOs saved: ${imported} added · ${updated} updated`);
      setActiveTab('ipos');
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not import realized IPOs.');
      return false;
    }
  };

  const handleRefreshPrices = async () => {
    if (assets.length === 0) {
      toast.info('Import or add holdings first to refresh live prices.');
      return;
    }
    setRefreshingPrices(true);
    Haptics.light();
    try {
      const res = await refreshPrices();
      const { updated = 0, unchanged = 0, failed = 0 } = res || {};
      const msg = `Live prices: ${updated} updated · ${unchanged} unchanged${failed ? ` · ${failed} unmatched` : ''}`;
      toast[updated > 0 || failed === 0 ? 'success' : 'info'](msg);
      const snapRes = await API.get('/assets/snapshots');
      if (Array.isArray(snapRes.data)) setSnapshots(snapRes.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not refresh live prices.');
    } finally {
      setRefreshingPrices(false);
    }
  };

  if (loading) return <AssetSkeleton />;

  const openAdd = (presetClass = null) => setHoldingModal({ open: true, asset: null, presetClass });
  const openEdit = (asset) => {
    if (asset?._isSnapshot) {
      toast.info('Viewing a saved past month snapshot. Switch to the current month to edit.');
      return;
    }
    setHoldingModal({ open: true, asset, presetClass: null });
  };

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Wealth · Investments"
        title="Portfolio, SIPs & IPOs"
        subtitle={`Month-wise tracking for ${monthLabel} · Groww & ICICI Direct live AMFI/NSE prices.`}
        secondaryActions={
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 min-w-0">
            {/* Unified Month Switcher (matches Finance page!) */}
            <div className="flex-1 sm:flex-none inline-flex items-center justify-between gap-0.5 bg-surface border border-line rounded-full p-1 shadow-xs min-w-0">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center text-ink-secondary hover:bg-subtle hover:text-ink shrink-0 active:scale-90 transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="num text-[12px] sm:text-[12.5px] font-semibold text-ink px-1.5 sm:px-2 sm:min-w-[116px] text-center whitespace-nowrap truncate">
                <span className="min-[410px]:hidden">{shortMonthLabel}</span>
                <span className="hidden min-[410px]:inline">{monthLabel}</span>
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="w-8 h-8 sm:w-7 sm:h-7 rounded-full inline-flex items-center justify-center text-ink-secondary hover:bg-subtle hover:text-ink shrink-0 active:scale-90 transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Compact mobile + Add keeps month switcher & action on one row */}
            <Button
              leftIcon={Plus}
              onClick={() => openAdd(activeTab === 'metals' ? 'Gold ETF' : null)}
              className="sm:hidden shrink-0 !h-10 !px-3.5 whitespace-nowrap"
            >
              <span>Add</span>
            </Button>

            <div className="hidden xl:flex items-center gap-2">
              {isCurrentMonth && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={Camera}
                  loading={savingSnap}
                  onClick={handleSaveSnapshot}
                  title={`Save ${monthLabel} closing snapshot`}
                >
                  Save Month
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                leftIcon={RefreshCw}
                loading={refreshingPrices}
                onClick={handleRefreshPrices}
              >
                Refresh Prices
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={Upload}
                onClick={() => setImportOpen(true)}
              >
                Import CSV
              </Button>
            </div>
          </div>
        }
        primaryAction={
          <Button
            leftIcon={Plus}
            onClick={() => openAdd(activeTab === 'metals' ? 'Gold ETF' : null)}
            className="hidden sm:inline-flex shrink-0"
          >
            Add Holding
          </Button>
        }
      />

      {/* Compact mobile & laptop sync/import bar */}
      <div className="xl:hidden flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={RefreshCw}
          loading={refreshingPrices}
          onClick={handleRefreshPrices}
          className="flex-1 sm:flex-none"
        >
          Refresh Prices
        </Button>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={Upload}
          onClick={() => setImportOpen(true)}
          className="flex-1 sm:flex-none"
        >
          Import CSV
        </Button>
        {isCurrentMonth && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={Camera}
            loading={savingSnap}
            onClick={handleSaveSnapshot}
            className="sm:flex-none"
          >
            Save {shortMonthLabel}
          </Button>
        )}
      </div>

      {isPastMonth && activeSnapshot && (
        <div className="px-4 py-2 rounded-xl bg-accent-soft/60 border border-accent/25 text-[12px] font-medium text-ink flex flex-wrap items-center justify-between gap-2">
          <span>
            Showing saved closing snapshot for <strong>{monthLabel}</strong> ({activeSnapshot.holdingsCount} holdings).
          </span>
          <button
            type="button"
            onClick={() => setViewDate(new Date())}
            className="text-accent font-bold hover:underline"
          >
            Back to {new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })} →
          </button>
        </div>
      )}

      <InvestorKpiStrip
        activeTab={activeTab}
        assets={displayAssets}
        sips={sips}
        ipos={ipos}
        selectedMonth={selectedMonth}
        monthLabel={shortMonthLabel}
        snapshot={activeSnapshot}
      />

      <div className="lg:hidden -mx-3 min-[375px]:-mx-4 px-3 min-[375px]:px-4 overflow-x-auto no-scrollbar snap-x snap-mandatory">
        <div role="tablist" aria-label="Investments views" className="inline-flex items-center gap-1.5 min-w-max pb-0.5">
          {TABS.map((t) => {
            const IconComp = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  if (!isActive) {
                    Haptics.selection();
                    setActiveTab(t.id);
                  }
                }}
                className={`relative snap-start min-h-[42px] md:min-h-[44px] px-4 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors tap-scale ${
                  isActive
                    ? 'text-white'
                    : 'bg-white dark:bg-[#1A2138] md:bg-surface border border-[#EEF0F6] dark:border-[#28324E] md:border-line text-[#6B7280] dark:text-ink-muted md:text-ink-secondary shadow-[0_4px_14px_-6px_rgba(26,33,56,0.08)] md:shadow-none'
                }`}
              >
                {isActive && (
                  <Motion.span
                    layoutId="mobile-assets-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#5B67F1] md:bg-accent shadow-[0_6px_16px_-4px_rgba(91,103,241,0.45)] md:shadow-xs"
                  />
                )}
                <IconComp className="relative z-10 w-4 h-4 shrink-0" strokeWidth={2.2} />
                <span className="relative z-10">{t.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'holdings' && (
        <HoldingsTab
          assets={displayAssets}
          sips={sips}
          onOpenSips={() => setActiveTab('sips')}
          onAdd={openAdd}
          onEdit={openEdit}
          onUpdatePrice={(a) => !a?._isSnapshot && setPriceAsset(a)}
          onDelete={(id) => !String(id).startsWith('snap-') && handleDeleteAsset(id)}
          onViewHistory={(a) => !a?._isSnapshot && setHistoryAsset(a)}
        />
      )}
      {activeTab === 'sips' && (
        <SipSchedulesTab
          sips={sips}
          setSips={setSips}
          assets={assets}
          bankAccounts={bankAccounts}
          selectedMonth={selectedMonth}
          onAssetSynced={replaceAsset}
        />
      )}
      {activeTab === 'metals' && (
        <MetalsTab
          assets={displayAssets}
          onAddMetal={openAdd}
          onEdit={openEdit}
          onUpdatePrice={(a) => !a?._isSnapshot && setPriceAsset(a)}
          onDelete={(id) => !String(id).startsWith('snap-') && handleDeleteAsset(id)}
          onViewHistory={(a) => !a?._isSnapshot && setHistoryAsset(a)}
        />
      )}
      {activeTab === 'ipos' && (
        <IpoTrackerTab
          ipos={ipos}
          setIpos={setIpos}
          assets={displayAssets}
          bankAccounts={bankAccounts}
          selectedMonth={selectedMonth}
          monthLabel={shortMonthLabel}
        />
      )}
      {activeTab === 'simulator' && (
        <WealthSimulatorTab assets={assets} sips={sips} />
      )}

      <HoldingModal
        isOpen={holdingModal.open}
        onClose={() => setHoldingModal({ open: false, asset: null, presetClass: null })}
        initialAsset={holdingModal.asset}
        defaultAssetClass={holdingModal.presetClass}
        onSubmit={handleSaveHolding}
      />
      <UpdatePriceModal asset={priceAsset} onClose={() => setPriceAsset(null)} onSave={handleSavePrice} />
      <PriceHistoryModal asset={historyAsset} onClose={() => setHistoryAsset(null)} />
      <ImportHoldingsModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={handleImportHoldings}
        onImportIpos={handleImportIpos}
      />
    </PageContainer>
  );
};

export default AssetWatcher;
