const express = require('express');
const router = express.Router();
const Lead = require('../models/Lead');
const { protect } = require('../middleware/authMiddleware');

const VALID_SOURCES = ['Cold Call', 'Upwork', 'Freelancer', 'LinkedIn #1', 'LinkedIn #2', 'Email', 'Referral', 'Other'];
const VALID_STAGES = ['New', 'Contacted', 'Follow-up', 'Proposal Sent', 'Won', 'Lost'];

// 1. GET ALL LEADS
router.get('/', protect, async (req, res) => {
  try {
    const leads = await Lead.find({ user: req.user.id }).sort({ nextFollowUpDate: 1, createdAt: -1 });
    res.json(leads);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE LEAD
router.post('/', protect, async (req, res) => {
  try {
    const { name, phone, email, source, stage, dealValue, nextFollowUpDate, notes } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Lead name is required' });
    }

    const safeSource = VALID_SOURCES.includes(source) ? source : 'Cold Call';
    const safeStage = VALID_STAGES.includes(stage) ? stage : 'New';
    const now = new Date();

    const lead = await Lead.create({
      user: req.user.id,
      name: String(name).trim().slice(0, 120),
      phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
      email: typeof email === 'string' ? email.trim().slice(0, 120) : '',
      source: safeSource,
      stage: safeStage,
      dealValue: Math.max(0, Number(dealValue) || 0),
      nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null,
      lastContactedAt: ['Contacted', 'Follow-up', 'Proposal Sent', 'Won'].includes(safeStage) ? now : null,
      proposalSentAt: ['Proposal Sent', 'Won'].includes(safeStage) ? now : null,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 600) : ''
    });

    res.status(201).json(lead);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 3. UPDATE LEAD
router.put('/:id', protect, async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ message: 'Lead not found' });
    if (lead.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    const { name, phone, email, source, stage, dealValue, nextFollowUpDate, notes } = req.body;
    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ message: 'Lead name cannot be empty' });
      lead.name = String(name).trim().slice(0, 120);
    }
    if (phone !== undefined && typeof phone === 'string') lead.phone = phone.trim().slice(0, 40);
    if (email !== undefined && typeof email === 'string') lead.email = email.trim().slice(0, 120);
    if (source !== undefined && VALID_SOURCES.includes(source)) lead.source = source;
    if (dealValue !== undefined) lead.dealValue = Math.max(0, Number(dealValue) || 0);
    if (nextFollowUpDate !== undefined) lead.nextFollowUpDate = nextFollowUpDate ? new Date(nextFollowUpDate) : null;
    if (notes !== undefined && typeof notes === 'string') lead.notes = notes.trim().slice(0, 600);

    if (stage !== undefined && VALID_STAGES.includes(stage)) {
      const prevStage = lead.stage;
      lead.stage = stage;
      const now = new Date();
      if (stage !== prevStage && ['Contacted', 'Follow-up', 'Proposal Sent', 'Won'].includes(stage)) {
        lead.lastContactedAt = now;
      }
      if (!lead.proposalSentAt && ['Proposal Sent', 'Won'].includes(stage)) {
        lead.proposalSentAt = now;
      }
    }

    await lead.save();
    res.json(lead);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. DELETE LEAD
router.delete('/:id', protect, async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ message: 'Lead not found' });
    if (lead.user.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

    await lead.deleteOne();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
