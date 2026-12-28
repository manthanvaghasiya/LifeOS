import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Briefcase, LayoutGrid, Repeat, Coins, TrendingUp } from 'lucide-react';
import API from '../services/api';
import useAssets from '../hooks/useAssets';
import useCategories from '../hooks/useCategories';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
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
  { id: 'holdings', label: 'Holdings', icon: LayoutGrid },
  { id: 'sips', label: 'SIP Schedules', icon: Repeat },
  { id: 'metals', label: 'Gold & Silver', icon: Coins },
  { id: 'ipos', label: 'Mainboard IPOs', icon: TrendingUp },
];

const AssetWatcher = () => {
  const toast = useToast();
  const { uiStyle } = useTheme() || { uiStyle: 'minimal' };
  const isClassic = uiStyle === 'classic';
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
    <div className="min-h-screen bg-canvas px-4 sm:px-6 lg:px-8 py-6 pb-28">
      <div className="max-w-[1380px] mx-auto space-y-6">
        <div>
          <div className="flex items-center gap-1.5 text-accent mb-1">
            <Briefcase size={14} />
            <span className="font-medium uppercase tracking-wider text-[11px]">Investments</span>
          </div>
          <h1 className="ds-page-title">
            Portfolio, SIPs &amp; IPOs
          </h1>
          <p className="text-[13.5px] text-muted mt-1">
            Multi-broker holdings, recurring SIP schedules, metals, and Mainboard IPO tracking.
          </p>
        </div>

        <InvestorKpiStrip assets={assets} sips={sips} ipos={ipos} />

        <div className={`${isClassic ? 'flex' : 'flex lg:hidden'} items-center gap-1 bg-surface border border-line p-1 rounded-[12px] overflow-x-auto no-scrollbar shadow-xs`}>
          {TABS.map(({ id, label, icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] text-[13px] font-medium whitespace-nowrap transition-colors ${
                activeTab === id
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-ink hover:bg-subtle'
              }`}
            >
              {React.createElement(icon, { size: 15 })}
              <span>{label}</span>
            </button>
          ))}
        </div>

        {activeTab === 'holdings' && (
          <HoldingsTab assets={assets} onAdd={openAdd} onEdit={openEdit} onUpdatePrice={setPriceAsset} onDelete={handleDeleteAsset} onViewHistory={setHistoryAsset} />
        )}
        {activeTab === 'sips' && (
          <SipSchedulesTab sips={sips} setSips={setSips} assets={assets} bankAccounts={bankAccounts} onAssetSynced={replaceAsset} />
        )}
        {activeTab === 'metals' && (
          <MetalsTab assets={assets} onAddMetal={openAdd} onEdit={openEdit} onUpdatePrice={setPriceAsset} onDelete={handleDeleteAsset} onViewHistory={setHistoryAsset} />
        )}
        {activeTab === 'ipos' && <IpoTrackerTab ipos={ipos} setIpos={setIpos} bankAccounts={bankAccounts} />}
      </div>

      <HoldingModal
        isOpen={holdingModal.open}
        onClose={() => setHoldingModal({ open: false, asset: null, presetClass: null })}
        initialAsset={holdingModal.asset}
        defaultAssetClass={holdingModal.presetClass}
        onSubmit={handleSaveHolding}
      />
      <UpdatePriceModal asset={priceAsset} onClose={() => setPriceAsset(null)} onSave={handleSavePrice} />
      <PriceHistoryModal asset={historyAsset} onClose={() => setHistoryAsset(null)} />
    </div>
  );
};

export default AssetWatcher;
