import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { LayoutGrid, Repeat, Coins, TrendingUp, Plus } from 'lucide-react';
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
import HoldingModal from '../components/assets/HoldingModal';
import UpdatePriceModal from '../components/assets/UpdatePriceModal';
import PriceHistoryModal from '../components/assets/PriceHistoryModal';

const TABS = [
  { id: 'holdings', label: 'Holdings', mobileLabel: 'Holdings', icon: LayoutGrid },
  { id: 'sips', label: 'SIP Schedules', mobileLabel: 'SIPs', icon: Repeat },
  { id: 'metals', label: 'Gold & Silver', mobileLabel: 'Gold & Silver', icon: Coins },
  { id: 'ipos', label: 'Mainboard IPOs', mobileLabel: 'IPOs', icon: TrendingUp },
];

const AssetWatcher = () => {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { assets, addAsset, updateAsset, updateAssetPrice, replaceAsset, removeAsset, loading } = useAssets();
  const { bankAccounts } = useCategories();

  const rawTab = searchParams.get('tab');
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : 'holdings';
  const setActiveTab = (id) => setSearchParams(id === 'holdings' ? {} : { tab: id }, { replace: true });

  const [sips, setSips] = useState([]);
  const [ipos, setIpos] = useState([]);
  const [holdingModal, setHoldingModal] = useState({ open: false, asset: null, presetClass: null });
  const [priceAsset, setPriceAsset] = useState(null);
  const [historyAsset, setHistoryAsset] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [recRes, ipoRes] = await Promise.all([API.get('/recurring'), API.get('/ipos')]);
        if (!active) return;
        setSips(Array.isArray(recRes.data) ? recRes.data.filter((r) => r.kind === 'sip') : []);
        setIpos(Array.isArray(ipoRes.data) ? ipoRes.data : []);
      } catch (err) {
        console.error('Failed to load investor data:', err);
        if (active) toast.error('Failed to load SIPs & IPOs.');
      }
    })();
    return () => { active = false; };
  }, [toast]);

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

  if (loading) return <AssetSkeleton />;

  const openAdd = (presetClass = null) => setHoldingModal({ open: true, asset: null, presetClass });
  const openEdit = (asset) => setHoldingModal({ open: true, asset, presetClass: null });

  return (
    <PageContainer className="space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="Wealth · Investments"
        title="Portfolio, SIPs & IPOs"
        subtitle="Multi-broker holdings, recurring SIP schedules, metals hedge, and Mainboard IPO tracking (manual prices)."
        primaryAction={
          <Button leftIcon={Plus} onClick={() => openAdd(activeTab === 'metals' ? 'Gold ETF' : null)}>
            Add Holding
          </Button>
        }
      />

      <InvestorKpiStrip assets={assets} sips={sips} ipos={ipos} />

      <div className="lg:hidden -mx-4 px-4 overflow-x-auto no-scrollbar snap-x snap-mandatory">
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
                    : 'bg-white dark:bg-[#1A2138] md:bg-surface border border-[#EEF0F6] dark:border-[#28324E] md:border-line text-[#6B7280] dark:text-[#9CA3B8] md:text-ink-secondary shadow-[0_4px_14px_-6px_rgba(26,33,56,0.08)] md:shadow-none'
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
          assets={assets}
          onAdd={openAdd}
          onEdit={openEdit}
          onUpdatePrice={setPriceAsset}
          onDelete={handleDeleteAsset}
          onViewHistory={setHistoryAsset}
        />
      )}
      {activeTab === 'sips' && (
        <SipSchedulesTab
          sips={sips}
          setSips={setSips}
          assets={assets}
          bankAccounts={bankAccounts}
          onAssetSynced={replaceAsset}
        />
      )}
      {activeTab === 'metals' && (
        <MetalsTab
          assets={assets}
          onAddMetal={openAdd}
          onEdit={openEdit}
          onUpdatePrice={setPriceAsset}
          onDelete={handleDeleteAsset}
          onViewHistory={setHistoryAsset}
        />
      )}
      {activeTab === 'ipos' && (
        <IpoTrackerTab ipos={ipos} setIpos={setIpos} bankAccounts={bankAccounts} />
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
    </PageContainer>
  );
};

export default AssetWatcher;
