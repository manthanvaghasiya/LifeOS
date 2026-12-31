const express = require('express');
const router = express.Router();
const Asset = require('../models/Asset');
const RecurringItem = require('../models/RecurringItem');
const Ipo = require('../models/Ipo');
const PortfolioSnapshot = require('../models/PortfolioSnapshot');
const { protect } = require('../middleware/authMiddleware');
const { fetchLiveAssetPrice, mapWithConcurrency } = require('../services/marketPrices');

const METAL_SET = new Set(['Gold ETF', 'Silver ETF', 'Physical Gold']);
const MF_SET = new Set(['Mutual Fund', 'Liquid Fund']);

const getIstMonthKey = () => {
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return ist.toISOString().slice(0, 7);
};

const monthKeyToLabel = (monthKey) => {
    const [y, m] = String(monthKey).split('-').map(Number);
    if (!y || !m) return monthKey;
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
};

const isMfAssetDoc = (a) => {
    const cls = a?.assetClass || a?.category || 'Other';
    if (MF_SET.has(cls)) return true;
    if (cls === 'Index Fund') {
        const isEtf = a?.unitType === 'shares' || /\b(etf|bees|ietf|silvercase|goldcase|growwrail)\b/i.test(a?.assetName || '');
        return !isEtf;
    }
    return false;
};

// Build & upsert an exact month-end portfolio snapshot from live MongoDB records
const capturePortfolioSnapshot = async (userId, monthKey = getIstMonthKey(), notes = undefined) => {
    const safeMonth = /^\d{4}-\d{2}$/.test(String(monthKey || '')) ? String(monthKey) : getIstMonthKey();

    const [assets, sips, ipos] = await Promise.all([
        Asset.find({ user: userId }).sort({ currentValue: -1 }).lean(),
        RecurringItem.find({ user: userId, kind: 'sip', isActive: true }).lean(),
        Ipo.find({ user: userId }).lean(),
    ]);

    let totalInvested = 0;
    let totalValue = 0;
    let mfInv = 0; let mfVal = 0;
    let metalInv = 0; let metalVal = 0;
    let eqInv = 0; let eqVal = 0;

    const holdings = assets.map((a) => {
        const inv = round2(a.investedAmount || 0);
        const val = round2(a.currentValue || 0);
        const pnl = round2(val - inv);
        totalInvested += inv;
        totalValue += val;

        if (isMfAssetDoc(a)) {
            mfInv += inv; mfVal += val;
        } else if (METAL_SET.has(a.assetClass || a.category)) {
            metalInv += inv; metalVal += val;
        } else {
            eqInv += inv; eqVal += val;
        }

        return {
            assetName: a.assetName,
            assetClass: a.assetClass || a.category || 'Other',
            subCategory: a.subCategory || 'Other',
            broker: a.broker || 'Other',
            tickerOrIsin: a.tickerOrIsin || '',
            unitType: a.unitType || 'units',
            quantity: a.quantity || 0,
            avgBuyPrice: a.avgBuyPrice ?? null,
            unitPrice: a.unitPrice ?? null,
            investedAmount: inv,
            currentValue: val,
            pnl,
        };
    });

    totalInvested = round2(totalInvested);
    totalValue = round2(totalValue);
    const unrealizedPnL = round2(totalValue - totalInvested);
    const unrealizedPnLPct = totalInvested > 0 ? round2((unrealizedPnL / totalInvested) * 100) : 0;

    const sipMonthlyPlan = round2(sips.reduce((s, r) => s + (Number(r.amount) || 0), 0));

    let realizedIpoMonth = 0;
    let realizedIpoCumulative = 0;
    ipos.forEach((ipo) => {
        if (ipo.realizedGainLoss === null || ipo.realizedGainLoss === undefined) return;
        const gain = Number(ipo.realizedGainLoss) || 0;
        const refDate = ipo.listingDate || ipo.allotmentDate || ipo.updatedAt;
        const ipoMonth = refDate ? new Date(refDate).toISOString().slice(0, 7) : '';
        if (ipoMonth === safeMonth) realizedIpoMonth += gain;
        if (!ipoMonth || ipoMonth <= safeMonth) realizedIpoCumulative += gain;
    });

    const updateFields = {
        user: userId,
        month: safeMonth,
        label: monthKeyToLabel(safeMonth),
        capturedAt: new Date(),
        totalInvested,
        totalValue,
        unrealizedPnL,
        unrealizedPnLPct,
        mutualFundInvested: round2(mfInv),
        mutualFundValue: round2(mfVal),
        equityInvested: round2(eqInv),
        equityValue: round2(eqVal),
        metalsInvested: round2(metalInv),
        metalsValue: round2(metalVal),
        sipMonthlyPlan,
        realizedIpoMonth: round2(realizedIpoMonth),
        realizedIpoCumulative: round2(realizedIpoCumulative),
        holdingsCount: holdings.length,
        holdings,
    };
    if (notes !== undefined) updateFields.notes = String(notes || '').trim().slice(0, 500);

    return PortfolioSnapshot.findOneAndUpdate(
        { user: userId, month: safeMonth },
        { $set: updateFields },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();
};

const enrichSnapshotsWithMom = (snapshotsDesc) => {
    const asc = [...snapshotsDesc].sort((a, b) => a.month.localeCompare(b.month));
    const enriched = asc.map((snap, i) => {
        const prev = i > 0 ? asc[i - 1] : null;
        const momValueChange = prev ? round2(snap.totalValue - prev.totalValue) : null;
        const momValuePct = prev && prev.totalValue > 0 ? round2(((snap.totalValue - prev.totalValue) / prev.totalValue) * 100) : null;
        const momInvestedChange = prev ? round2(snap.totalInvested - prev.totalInvested) : null;
        return { ...snap, momValueChange, momValuePct, momInvestedChange };
    });
    return enriched.reverse();
};

const VALID_ASSET_CLASSES = ['Equity', 'Mutual Fund', 'Gold ETF', 'Silver ETF', 'Index Fund', 'Liquid Fund', 'Physical Gold', 'Other'];
const VALID_SUB_CATEGORIES = ['Index', 'Mid-Cap', 'Flexi-Cap', 'Small-Cap', 'Sectoral', 'Liquid', 'Large-Cap', 'Other'];
const VALID_BROKERS = ['Groww', 'ICICI Direct', 'Physical / Bank', 'Other'];
const VALID_UNIT_TYPES = ['shares', 'units', 'grams'];

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const round4 = (n) => Math.round((Number(n) || 0) * 10000) / 10000;

const toPosOrNull = (val) => {
    if (val === undefined || val === null || val === '') return null;
    const num = Number(val);
    return Number.isFinite(num) && num >= 0 ? num : null;
};

const computeHoldingNumbers = (input, existing = null) => {
    const qtyRaw = input.quantity !== undefined ? Number(input.quantity) : (existing ? Number(existing.quantity) : 1);
    const quantity = Number.isFinite(qtyRaw) && qtyRaw >= 0 ? qtyRaw : 0;

    let unitPrice = input.unitPrice !== undefined ? toPosOrNull(input.unitPrice) : (existing ? toPosOrNull(existing.unitPrice) : null);
    let avgBuyPrice = input.avgBuyPrice !== undefined ? toPosOrNull(input.avgBuyPrice) : (existing ? toPosOrNull(existing.avgBuyPrice) : null);

    let currentValue = input.currentValue !== undefined && input.currentValue !== ''
        ? Math.max(0, Number(input.currentValue) || 0)
        : (existing ? Math.max(0, Number(existing.currentValue) || 0) : 0);

    // Support both unit-based calculation (quantity * unitPrice) and direct currentValue fallback
    if (unitPrice !== null && unitPrice > 0 && quantity > 0) {
        currentValue = round2(quantity * unitPrice);
    } else if (unitPrice === null && quantity > 0 && currentValue > 0 && input.useDirectValue) {
        unitPrice = round4(currentValue / quantity);
    }

    let investedAmount = input.investedAmount !== undefined && input.investedAmount !== ''
        ? Math.max(0, Number(input.investedAmount) || 0)
        : (existing ? Math.max(0, Number(existing.investedAmount) || 0) : 0);

    if (investedAmount === 0 && avgBuyPrice !== null && avgBuyPrice > 0 && quantity > 0) {
        investedAmount = round2(quantity * avgBuyPrice);
    } else if (avgBuyPrice === null && investedAmount > 0 && quantity > 0) {
        avgBuyPrice = round4(investedAmount / quantity);
    }

    return {
        quantity: round4(quantity),
        unitPrice: unitPrice !== null ? round4(unitPrice) : null,
        avgBuyPrice: avgBuyPrice !== null ? round4(avgBuyPrice) : null,
        investedAmount: round2(investedAmount),
        currentValue: round2(currentValue)
    };
};

// Non-blocking daily auto-sync: refreshes live prices once per day after 4:15 PM IST
// and ensures both current month & previous month PortfolioSnapshots stay saved automatically.
const autoSyncState = new Map(); // userId -> 'YYYY-MM-DD'
const autoSyncInFlight = new Set();

const getIstNowParts = () => {
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    return {
        dateKey: ist.toISOString().slice(0, 10),
        monthKey: ist.toISOString().slice(0, 7),
        hour: ist.getUTCHours(),
        minute: ist.getUTCMinutes(),
        dayOfWeek: ist.getUTCDay(),
    };
};

const getPrevMonthKey = (monthKey) => {
    const [y, m] = String(monthKey).split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 2, 1));
    return d.toISOString().slice(0, 7);
};

const runAutoPortfolioSync = async (userId) => {
    const uid = String(userId);
    const { dateKey, monthKey, hour, minute, dayOfWeek } = getIstNowParts();
    if (autoSyncInFlight.has(uid) || autoSyncState.get(uid) === dateKey) return;

    const isAfterMarketClose = dayOfWeek >= 1 && dayOfWeek <= 5 && (hour > 16 || (hour === 16 && minute >= 15));
    const currentSnap = await PortfolioSnapshot.findOne({ user: userId, month: monthKey }).select('capturedAt').lean();
    const snapStale = !currentSnap || Date.now() - new Date(currentSnap.capturedAt).getTime() > 24 * 60 * 60 * 1000;

    if (!isAfterMarketClose && !snapStale) {
        autoSyncState.set(uid, dateKey);
        return;
    }

    autoSyncInFlight.add(uid);
    try {
        const list = await Asset.find({ user: userId });
        if (list.length > 0 && isAfterMarketClose) {
            await mapWithConcurrency(list, 4, async (asset) => {
                if (!(Number(asset.quantity) > 0)) return;
                const quote = await fetchLiveAssetPrice(asset).catch(() => null);
                if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) return;
                const nextUnit = round4(quote.price);
                const nextValue = round2(asset.quantity * nextUnit);
                if (nextUnit !== asset.unitPrice || nextValue !== asset.currentValue) {
                    asset.unitPrice = nextUnit;
                    asset.currentValue = nextValue;
                    asset.priceHistory.push({
                        date: new Date(),
                        recordedPrice: nextValue,
                        unitPrice: nextUnit,
                    });
                    if (!asset.tickerOrIsin && quote.symbol) {
                        asset.tickerOrIsin = String(quote.symbol).toUpperCase().slice(0, 40);
                    }
                    await asset.save();
                }
            });
        }
        await capturePortfolioSnapshot(userId, monthKey);
        const prevMonth = getPrevMonthKey(monthKey);
        const hasPrev = await PortfolioSnapshot.exists({ user: userId, month: prevMonth });
        if (!hasPrev && list.length > 0) {
            await capturePortfolioSnapshot(userId, prevMonth);
        }
        autoSyncState.set(uid, dateKey);
    } catch (err) {
        console.warn('Auto portfolio sync skipped:', err.message);
    } finally {
        autoSyncInFlight.delete(uid);
    }
};

// @route   GET /api/assets
// @desc    Get all assets for a user (triggers non-blocking daily post-market auto-sync)
// @access  Private
router.get('/', protect, async (req, res) => {
    try {
        const assets = await Asset.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.json(assets);
        // Fire-and-forget after response is sent so GET stays instant
        setImmediate(() => {
            runAutoPortfolioSync(req.user._id).catch(() => {});
        });
    } catch (err) {
        console.error('Error fetching assets:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

// @route   POST /api/assets
// @desc    Create a new asset / holding
// @access  Private
router.post('/', protect, async (req, res) => {
    try {
        const {
            assetName, category, assetClass, subCategory, broker,
            tickerOrIsin, unitType, targetPurchasePrice, notes
        } = req.body;

        if (!assetName || !String(assetName).trim()) {
            return res.status(400).json({ message: 'Asset name is required' });
        }

        const safeAssetClass = VALID_ASSET_CLASSES.includes(assetClass) ? assetClass : 'Other';
        const safeSubCategory = VALID_SUB_CATEGORIES.includes(subCategory) ? subCategory : 'Other';
        const safeBroker = VALID_BROKERS.includes(broker) ? broker : 'Other';
        const safeUnitType = VALID_UNIT_TYPES.includes(unitType) ? unitType : 'units';
        const computed = computeHoldingNumbers(req.body);

        const newAsset = new Asset({
            user: req.user._id,
            assetName: String(assetName).trim().slice(0, 120),
            category: category ? String(category).trim().slice(0, 60) : safeAssetClass,
            assetClass: safeAssetClass,
            subCategory: safeSubCategory,
            broker: safeBroker,
            tickerOrIsin: typeof tickerOrIsin === 'string' ? tickerOrIsin.trim().toUpperCase().slice(0, 40) : '',
            unitType: safeUnitType,
            avgBuyPrice: computed.avgBuyPrice,
            unitPrice: computed.unitPrice,
            investedAmount: computed.investedAmount,
            currentValue: computed.currentValue,
            targetPurchasePrice: toPosOrNull(targetPurchasePrice),
            quantity: computed.quantity,
            notes: typeof notes === 'string' ? notes.trim().slice(0, 300) : '',
            priceHistory: [
                {
                    date: new Date(),
                    recordedPrice: computed.currentValue,
                    unitPrice: computed.unitPrice
                }
            ]
        });

        const asset = await newAsset.save();
        res.status(201).json(asset);
    } catch (err) {
        console.error('Error creating asset:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

const normalizeKey = (s) =>
    String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// @route   POST /api/assets/import
// @desc    Bulk upsert holdings imported from Groww / ICICI Direct / generic CSV
// @access  Private
router.post('/import', protect, async (req, res) => {
    try {
        const rawHoldings = Array.isArray(req.body?.holdings) ? req.body.holdings : [];
        const brokerFallback = VALID_BROKERS.includes(req.body?.brokerFallback) ? req.body.brokerFallback : 'Other';

        if (rawHoldings.length === 0) {
            return res.status(400).json({ message: 'No holdings provided to import.' });
        }
        if (rawHoldings.length > 500) {
            return res.status(400).json({ message: 'Please import up to 500 holdings at a time.' });
        }

        const existingAssets = await Asset.find({ user: req.user._id });
        const byTickerBroker = new Map();
        const byNameBroker = new Map();

        const indexAsset = (doc) => {
            const b = doc.broker || 'Other';
            const t = String(doc.tickerOrIsin || '').trim().toUpperCase();
            if (t) byTickerBroker.set(`${b}::${t}`, doc);
            const n = normalizeKey(doc.assetName);
            if (n) byNameBroker.set(`${b}::${n}`, doc);
        };
        existingAssets.forEach(indexAsset);

        let imported = 0;
        let updated = 0;
        let skipped = 0;

        for (const row of rawHoldings) {
            const assetName = String(row?.assetName || '').trim().slice(0, 120);
            if (!assetName) {
                skipped++;
                continue;
            }

            const broker = VALID_BROKERS.includes(row?.broker) ? row.broker : brokerFallback;
            const assetClass = VALID_ASSET_CLASSES.includes(row?.assetClass) ? row.assetClass : 'Equity';
            const subCategory = VALID_SUB_CATEGORIES.includes(row?.subCategory) ? row.subCategory : 'Other';
            const unitType = VALID_UNIT_TYPES.includes(row?.unitType)
                ? row.unitType
                : (['Mutual Fund', 'Index Fund', 'Liquid Fund'].includes(assetClass) ? 'units' : 'shares');
            const tickerOrIsin = typeof row?.tickerOrIsin === 'string'
                ? row.tickerOrIsin.trim().toUpperCase().slice(0, 40)
                : '';

            const match =
                (tickerOrIsin && byTickerBroker.get(`${broker}::${tickerOrIsin}`)) ||
                byNameBroker.get(`${broker}::${normalizeKey(assetName)}`) ||
                null;

            if (match) {
                const prevValue = match.currentValue;
                const prevUnit = match.unitPrice;
                const computed = computeHoldingNumbers({
                    ...row,
                    useDirectValue: row?.unitPrice === undefined || row?.unitPrice === null || row?.unitPrice === '',
                }, match);

                match.assetName = assetName;
                match.assetClass = assetClass;
                match.category = assetClass;
                if (subCategory !== 'Other') match.subCategory = subCategory;
                match.unitType = unitType;
                if (tickerOrIsin && !match.tickerOrIsin) match.tickerOrIsin = tickerOrIsin;
                if (typeof row?.notes === 'string' && row.notes.trim()) {
                    match.notes = row.notes.trim().slice(0, 300);
                }
                match.quantity = computed.quantity;
                match.avgBuyPrice = computed.avgBuyPrice;
                match.unitPrice = computed.unitPrice;
                match.investedAmount = computed.investedAmount;
                match.currentValue = computed.currentValue;

                if (match.currentValue !== prevValue || match.unitPrice !== prevUnit) {
                    match.priceHistory.push({
                        date: new Date(),
                        recordedPrice: match.currentValue,
                        unitPrice: match.unitPrice,
                    });
                }
                await match.save();
                indexAsset(match);
                updated++;
            } else {
                const computed = computeHoldingNumbers({
                    ...row,
                    useDirectValue: row?.unitPrice === undefined || row?.unitPrice === null || row?.unitPrice === '',
                });
                const created = await Asset.create({
                    user: req.user._id,
                    assetName,
                    category: assetClass,
                    assetClass,
                    subCategory,
                    broker,
                    tickerOrIsin,
                    unitType,
                    avgBuyPrice: computed.avgBuyPrice,
                    unitPrice: computed.unitPrice,
                    investedAmount: computed.investedAmount,
                    currentValue: computed.currentValue,
                    quantity: computed.quantity,
                    notes: typeof row?.notes === 'string' ? row.notes.trim().slice(0, 300) : '',
                    priceHistory: [
                        {
                            date: new Date(),
                            recordedPrice: computed.currentValue,
                            unitPrice: computed.unitPrice,
                        },
                    ],
                });
                indexAsset(created);
                imported++;
            }
        }

        const assets = await Asset.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.json({ imported, updated, skipped, assets });
    } catch (err) {
        console.error('Error importing holdings:', err.message);
        res.status(500).json({ message: 'Import failed: ' + err.message });
    }
});

// @route   POST /api/assets/refresh-prices
// @desc    Refresh live NAV (AMFI mfapi.in) & NSE/BSE prices (Yahoo Finance) for user holdings
// @access  Private
router.post('/refresh-prices', protect, async (req, res) => {
    try {
        const assetIds = Array.isArray(req.body?.assetIds) ? req.body.assetIds.filter(Boolean) : null;
        const filter = { user: req.user._id };
        if (assetIds && assetIds.length > 0) filter._id = { $in: assetIds };

        const holdings = await Asset.find(filter);
        if (holdings.length === 0) {
            return res.json({ updated: 0, unchanged: 0, failed: 0, details: [], assets: [] });
        }

        let updated = 0;
        let unchanged = 0;
        let failed = 0;

        const details = await mapWithConcurrency(holdings, 4, async (asset) => {
            if ((asset.assetClass || asset.category) === 'Physical Gold') {
                unchanged++;
                return { id: asset._id, assetName: asset.assetName, status: 'skipped', reason: 'Manual price (Physical Gold)' };
            }
            if (!(Number(asset.quantity) > 0)) {
                failed++;
                return { id: asset._id, assetName: asset.assetName, status: 'skipped', reason: 'Quantity is 0' };
            }

            const quote = await fetchLiveAssetPrice(asset);
            if (!quote || !Number.isFinite(quote.price) || quote.price <= 0) {
                failed++;
                return { id: asset._id, assetName: asset.assetName, status: 'not_found', reason: 'No matching symbol/NAV found' };
            }

            const nextUnit = round4(quote.price);
            const nextValue = round2(asset.quantity * nextUnit);
            const changed = nextUnit !== asset.unitPrice || nextValue !== asset.currentValue;

            if (!asset.tickerOrIsin && quote.symbol) {
                asset.tickerOrIsin = String(quote.symbol).toUpperCase().slice(0, 40);
            }

            if (changed) {
                asset.unitPrice = nextUnit;
                asset.currentValue = nextValue;
                asset.priceHistory.push({
                    date: new Date(),
                    recordedPrice: nextValue,
                    unitPrice: nextUnit,
                });
                await asset.save();
                updated++;
                return {
                    id: asset._id,
                    assetName: asset.assetName,
                    status: 'updated',
                    price: nextUnit,
                    source: quote.source,
                    symbol: quote.symbol,
                    asOf: quote.asOf,
                };
            }

            if (asset.isModified()) await asset.save();
            unchanged++;
            return {
                id: asset._id,
                assetName: asset.assetName,
                status: 'unchanged',
                price: nextUnit,
                source: quote.source,
                symbol: quote.symbol,
                asOf: quote.asOf,
            };
        });

        const assets = await Asset.find({ user: req.user._id }).sort({ createdAt: -1 });
        // Keep current month's wealth snapshot fresh automatically on every price refresh
        try {
            await capturePortfolioSnapshot(req.user._id, getIstMonthKey());
        } catch (snapErr) {
            console.warn('Auto snapshot skipped:', snapErr.message);
        }
        res.json({ updated, unchanged, failed, details, assets });
    } catch (err) {
        console.error('Error refreshing live asset prices:', err.message);
        res.status(500).json({ message: 'Failed to refresh live prices.' });
    }
});

// @route   GET /api/assets/snapshots
// @desc    Get monthly portfolio closing snapshots sorted newest-first with MoM deltas
// @access  Private
router.get('/snapshots', protect, async (req, res) => {
    try {
        const rows = await PortfolioSnapshot.find({ user: req.user._id }).sort({ month: -1 }).lean();
        res.json(enrichSnapshotsWithMom(rows));
    } catch (err) {
        console.error('Error loading snapshots:', err.message);
        res.status(500).json({ message: 'Failed to load monthly snapshots.' });
    }
});

// @route   POST /api/assets/snapshots
// @desc    Capture or refresh a month-end snapshot from live holdings, SIPs & realized IPOs
// @access  Private
router.post('/snapshots', protect, async (req, res) => {
    try {
        const month = req.body?.month || getIstMonthKey();
        const notes = req.body?.notes !== undefined ? req.body.notes : undefined;
        await capturePortfolioSnapshot(req.user._id, month, notes);
        const rows = await PortfolioSnapshot.find({ user: req.user._id }).sort({ month: -1 }).lean();
        res.json(enrichSnapshotsWithMom(rows));
    } catch (err) {
        console.error('Error saving snapshot:', err.message);
        res.status(500).json({ message: 'Failed to save monthly snapshot.' });
    }
});

// @route   DELETE /api/assets/snapshots/:month
// @desc    Delete a monthly portfolio snapshot
// @access  Private
router.delete('/snapshots/:month', protect, async (req, res) => {
    try {
        const month = String(req.params.month || '');
        if (!/^\d{4}-\d{2}$/.test(month)) {
            return res.status(400).json({ message: 'Invalid month format (expected YYYY-MM).' });
        }
        await PortfolioSnapshot.findOneAndDelete({ user: req.user._id, month });
        const rows = await PortfolioSnapshot.find({ user: req.user._id }).sort({ month: -1 }).lean();
        res.json(enrichSnapshotsWithMom(rows));
    } catch (err) {
        console.error('Error deleting snapshot:', err.message);
        res.status(500).json({ message: 'Failed to delete snapshot.' });
    }
});

// @route   PUT /api/assets/:id
// @desc    Edit full holding details
// @access  Private
router.put('/:id', protect, async (req, res) => {
    try {
        const asset = await Asset.findOne({ _id: req.params.id, user: req.user._id });
        if (!asset) {
            return res.status(404).json({ message: 'Asset not found' });
        }

        const {
            assetName, category, assetClass, subCategory, broker,
            tickerOrIsin, unitType, targetPurchasePrice, notes
        } = req.body;

        const prevValue = asset.currentValue;
        const prevUnitPrice = asset.unitPrice;

        if (assetName !== undefined) {
            if (!String(assetName).trim()) {
                return res.status(400).json({ message: 'Asset name cannot be empty' });
            }
            asset.assetName = String(assetName).trim().slice(0, 120);
        }
        if (assetClass !== undefined && VALID_ASSET_CLASSES.includes(assetClass)) {
            asset.assetClass = assetClass;
            if (category === undefined) asset.category = assetClass;
        }
        if (category !== undefined && typeof category === 'string' && category.trim()) {
            asset.category = category.trim().slice(0, 60);
        }
        if (subCategory !== undefined && VALID_SUB_CATEGORIES.includes(subCategory)) {
            asset.subCategory = subCategory;
        }
        if (broker !== undefined && VALID_BROKERS.includes(broker)) {
            asset.broker = broker;
        }
        if (tickerOrIsin !== undefined && typeof tickerOrIsin === 'string') {
            asset.tickerOrIsin = tickerOrIsin.trim().toUpperCase().slice(0, 40);
        }
        if (unitType !== undefined && VALID_UNIT_TYPES.includes(unitType)) {
            asset.unitType = unitType;
        }
        if (targetPurchasePrice !== undefined) {
            asset.targetPurchasePrice = toPosOrNull(targetPurchasePrice);
        }
        if (notes !== undefined && typeof notes === 'string') {
            asset.notes = notes.trim().slice(0, 300);
        }

        const computed = computeHoldingNumbers(req.body, asset);
        asset.quantity = computed.quantity;
        asset.unitPrice = computed.unitPrice;
        asset.avgBuyPrice = computed.avgBuyPrice;
        asset.investedAmount = computed.investedAmount;
        asset.currentValue = computed.currentValue;

        if (asset.currentValue !== prevValue || asset.unitPrice !== prevUnitPrice) {
            asset.priceHistory.push({
                date: new Date(),
                recordedPrice: asset.currentValue,
                unitPrice: asset.unitPrice
            });
        }

        await asset.save();
        res.json(asset);
    } catch (err) {
        console.error('Error updating asset:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

// @route   PUT /api/assets/:id/price
// @desc    Update the current value or unit price of an asset and record history
// @access  Private
router.put('/:id/price', protect, async (req, res) => {
    try {
        const { newPrice, unitPrice } = req.body;

        if (newPrice === undefined && unitPrice === undefined) {
            return res.status(400).json({ message: 'New price or unit price is required' });
        }

        const asset = await Asset.findOne({ _id: req.params.id, user: req.user._id });
        if (!asset) {
            return res.status(404).json({ message: 'Asset not found' });
        }

        const parsedUnit = unitPrice !== undefined && unitPrice !== null && unitPrice !== '' ? Number(unitPrice) : null;
        if (parsedUnit !== null && Number.isFinite(parsedUnit) && parsedUnit >= 0 && asset.quantity > 0) {
            asset.unitPrice = round4(parsedUnit);
            asset.currentValue = round2(asset.quantity * parsedUnit);
        } else if (newPrice !== undefined && newPrice !== null && newPrice !== '') {
            const parsedVal = Number(newPrice);
            if (!Number.isFinite(parsedVal) || parsedVal < 0) {
                return res.status(400).json({ message: 'Invalid price value' });
            }
            asset.currentValue = round2(parsedVal);
            if (asset.quantity > 0 && asset.unitPrice !== null && asset.unitPrice > 0) {
                asset.unitPrice = round4(parsedVal / asset.quantity);
            }
        }

        asset.priceHistory.push({
            date: new Date(),
            recordedPrice: asset.currentValue,
            unitPrice: asset.unitPrice
        });

        await asset.save();
        res.json(asset);
    } catch (err) {
        console.error('Error updating asset price:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

// @route   DELETE /api/assets/:id
// @desc    Delete an asset tracker
// @access  Private
router.delete('/:id', protect, async (req, res) => {
    try {
        const asset = await Asset.findOneAndDelete({ _id: req.params.id, user: req.user._id });
        if (!asset) {
            return res.status(404).json({ message: 'Asset not found' });
        }
        await RecurringItem.updateMany(
            { user: req.user._id, linkedAssetId: asset._id },
            { $set: { linkedAssetId: null } }
        );
        res.json({ message: 'Asset removed' });
    } catch (err) {
        console.error('Error deleting asset:', err.message);
        res.status(500).json({ message: 'Server Error' });
    }
});

module.exports = router;
