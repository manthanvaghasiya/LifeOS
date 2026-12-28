const express = require('express');
const router = express.Router();
const Asset = require('../models/Asset');
const RecurringItem = require('../models/RecurringItem');
const { protect } = require('../middleware/authMiddleware');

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

// @route   GET /api/assets
// @desc    Get all assets for a user
// @access  Private
router.get('/', protect, async (req, res) => {
    try {
        const assets = await Asset.find({ user: req.user._id }).sort({ createdAt: -1 });
        res.json(assets);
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
