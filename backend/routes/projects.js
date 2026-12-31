const express = require('express');
const router = express.Router();
const Project = require('../models/Project');
const ProjectPhase = require('../models/ProjectPhase');
const ProjectVendor = require('../models/ProjectVendor');
const ProjectTask = require('../models/ProjectTask');
const Transaction = require('../models/Transaction');
const Task = require('../models/Task');
const { protect } = require('../middleware/authMiddleware');
const { syncTaskToGoogle } = require('../services/taskCalendarSync');

const STARTER_TEMPLATES = {
  home: [
    { name: 'Booking, Down Payment & Builder', bucket: 'property', notes: 'Token, booking, down payment, builder installments' },
    { name: 'Paperwork & Registration', bucket: 'property', notes: 'Sale deed, stamp duty, registry, loan docs, society NOC' },
    { name: 'Possession & Keys', bucket: 'property', notes: 'Inspection checklist, electricity meter, water, builder handover' },
    { name: 'Lawn & Terrace', bucket: 'interior', notes: 'Drainage, turf/plants, outdoor lighting, seating' },
    { name: 'Interior Design & Ceiling', bucket: 'interior', notes: 'Layout planning, false ceiling, mood boards' },
    { name: 'Carpentry & Kitchen', bucket: 'interior', notes: 'Modular kitchen, wardrobes, TV unit, doors' },
    { name: 'Electrician & Wiring', bucket: 'interior', notes: 'Switches, concealed lighting, AC points, DB board' },
    { name: 'Plumbing & Sanitary', bucket: 'interior', notes: 'Bathroom fittings, RO line, geyser, leak tests' },
    { name: 'Painting & Flooring', bucket: 'interior', notes: 'Putty, primer, wall colors, polish' },
    { name: 'Appliances & Furniture', bucket: 'interior', notes: 'AC, fridge, sofa, beds, curtains' },
  ],
  software: [
    { name: 'Discovery & Requirements', bucket: 'general', notes: 'Scope, goals, sitemap, tech stack' },
    { name: 'UI/UX Design', bucket: 'general', notes: 'Wireframes, design system, prototypes' },
    { name: 'Core Development', bucket: 'general', notes: 'WordPress/backend setup, database, APIs' },
    { name: 'Pages & Integrations', bucket: 'general', notes: 'Responsive pages, plugins, forms, SEO' },
    { name: 'Testing & QA', bucket: 'general', notes: 'Mobile check, speed optimization, security' },
    { name: 'Launch & Handover', bucket: 'general', notes: 'Domain, SSL, backups, monitoring' },
  ],
};

// Shared helper to build the enriched project workspace payload
const buildProjectBundle = async (userId, project) => {
  const [phases, vendors, tasks, transactions] = await Promise.all([
    ProjectPhase.find({ user: userId, project: project._id }).sort({ order: 1, createdAt: 1 }).lean(),
    ProjectVendor.find({ user: userId, project: project._id }).sort({ createdAt: -1 }).lean(),
    ProjectTask.find({ user: userId, project: project._id }).sort({ isCompleted: 1, dueDate: 1, createdAt: -1 }).lean(),
    Transaction.find({ user: userId, projectId: project._id }).sort({ date: -1, createdAt: -1 }).lean(),
  ]);

  const expenseTxs = transactions.filter((t) => t.type === 'expense');
  const paidByPhase = new Map();
  const paidByVendor = new Map();
  expenseTxs.forEach((t) => {
    const amt = Number(t.amount) || 0;
    if (t.phaseId) {
      const k = String(t.phaseId);
      paidByPhase.set(k, (paidByPhase.get(k) || 0) + amt);
    }
    if (t.vendorId) {
      const k = String(t.vendorId);
      paidByVendor.set(k, (paidByVendor.get(k) || 0) + amt);
    }
  });

  const enrichedPhases = phases.map((ph) => {
    const paid = paidByPhase.get(String(ph._id)) || 0;
    const phTasks = tasks.filter((t) => String(t.phase) === String(ph._id));
    const phVendors = vendors.filter((v) => String(v.phase) === String(ph._id));
    const inferredBucket =
      ph.bucket ||
      (/booking|down payment|builder|paperwork|registration|possession|stamp|loan/i.test(ph.name)
        ? 'property'
        : 'interior');
    return {
      ...ph,
      bucket: inferredBucket,
      paidAmount: paid,
      remainingAmount: (Number(ph.estimatedBudget) || 0) - paid,
      taskCount: phTasks.length,
      doneTasks: phTasks.filter((t) => t.isCompleted).length,
      vendorCount: phVendors.length,
    };
  });

  const phaseBucketMap = new Map(enrichedPhases.map((ph) => [String(ph._id), ph.bucket]));

  const enrichedVendors = vendors.map((v) => {
    const paid = paidByVendor.get(String(v._id)) || 0;
    const quoted = Number(v.quotedAmount) || 0;
    return {
      ...v,
      paidAmount: paid,
      pendingAmount: quoted > 0 ? quoted - paid : 0,
    };
  });

  let propertyPaid = 0;
  let interiorPaid = 0;
  expenseTxs.forEach((t) => {
    const amt = Number(t.amount) || 0;
    const b = t.phaseId ? phaseBucketMap.get(String(t.phaseId)) : 'interior';
    if (b === 'property') propertyPaid += amt;
    else interiorPaid += amt;
  });

  const totalPaid = expenseTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const totalQuoted = enrichedVendors.reduce((s, v) => s + (Number(v.quotedAmount) || 0), 0);
  const totalVendorPending = enrichedVendors.reduce((s, v) => s + Math.max(0, v.pendingAmount), 0);
  const phaseBudgetSum = enrichedPhases.reduce((s, ph) => s + (Number(ph.estimatedBudget) || 0), 0);
  const effectiveBudget = project.totalBudget > 0 ? project.totalBudget : phaseBudgetSum;

  const plannedPayments = Array.isArray(project.plannedPayments) ? project.plannedPayments : [];
  const plannedTotal = plannedPayments.reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const pendingPlannedTotal = plannedPayments
    .filter((m) => !m.isPaid)
    .reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const pendingPlannedCount = plannedPayments.filter((m) => !m.isPaid).length;
  const projectedTotal = totalPaid + pendingPlannedTotal;

  return {
    project,
    phases: enrichedPhases,
    vendors: enrichedVendors,
    tasks,
    transactions,
    summary: {
      totalPaid,
      propertyPaid,
      interiorPaid,
      totalQuoted,
      totalVendorPending,
      effectiveBudget,
      phaseBudgetSum,
      remainingBudget: effectiveBudget - totalPaid,
      budgetPct: effectiveBudget > 0 ? Math.round((totalPaid / effectiveBudget) * 100) : 0,
      plannedTotal,
      pendingPlannedTotal,
      pendingPlannedCount,
      projectedTotal,
      projectedVariance: effectiveBudget > 0 ? effectiveBudget - projectedTotal : 0,
      donePhases: enrichedPhases.filter((ph) => ph.status === 'done').length,
      pendingPhases: enrichedPhases.filter((ph) => ph.status !== 'done').length,
      phaseCount: enrichedPhases.length,
      doneTasks: tasks.filter((t) => t.isCompleted).length,
      taskCount: tasks.length,
      txCount: expenseTxs.length,
    },
  };
};

// Verify project ownership helper
const getOwnedProject = async (projectId, userId) => {
  const project = await Project.findOne({ _id: projectId, user: userId });
  return project;
};

// 0. PERSONAL "MY FLAT" AUTO-INITIALIZER (click once -> opens straight into My Flat, zero wizard!)
router.get('/my-flat', protect, async (req, res) => {
  try {
    let flat = await Project.findOne({ user: req.user.id, type: 'home' }).sort({ createdAt: 1 });
    if (!flat) {
      flat = await Project.create({
        user: req.user.id,
        name: 'My Flat',
        type: 'home',
        status: 'active',
        subtitle: 'Personal Home & Renovation Book',
        totalBudget: 0,
      });
      await ProjectPhase.insertMany(
        STARTER_TEMPLATES.home.map((tpl, idx) => ({
          user: req.user.id,
          project: flat._id,
          name: tpl.name,
          bucket: tpl.bucket,
          notes: tpl.notes,
          estimatedBudget: 0,
          status: 'pending',
          order: idx,
        }))
      );
    }
    const bundle = await buildProjectBundle(req.user.id, flat);
    res.json(bundle);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 1. GET ALL PROJECTS (with live aggregated financial + progress stats)
router.get('/', protect, async (req, res) => {
  try {
    const projects = await Project.find({ user: req.user.id }).sort({ createdAt: -1 }).lean();
    if (projects.length === 0) return res.json([]);

    const projectIds = projects.map((p) => p._id);

    const [phases, vendors, tasks, txs] = await Promise.all([
      ProjectPhase.find({ user: req.user.id, project: { $in: projectIds } }).lean(),
      ProjectVendor.find({ user: req.user.id, project: { $in: projectIds } }).lean(),
      ProjectTask.find({ user: req.user.id, project: { $in: projectIds } }).lean(),
      Transaction.find({ user: req.user.id, projectId: { $in: projectIds }, type: 'expense' }).lean(),
    ]);

    const enriched = projects.map((p) => {
      const pid = String(p._id);
      const pPhases = phases.filter((x) => String(x.project) === pid);
      const pVendors = vendors.filter((x) => String(x.project) === pid);
      const pTasks = tasks.filter((x) => String(x.project) === pid);
      const pTxs = txs.filter((x) => String(x.projectId) === pid);

      const totalPaid = pTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const totalQuoted = pVendors.reduce((s, v) => s + (Number(v.quotedAmount) || 0), 0);
      const phaseBudgetSum = pPhases.reduce((s, ph) => s + (Number(ph.estimatedBudget) || 0), 0);
      const effectiveBudget = p.totalBudget > 0 ? p.totalBudget : phaseBudgetSum;
      const donePhases = pPhases.filter((ph) => ph.status === 'done').length;
      const doneTasks = pTasks.filter((t) => t.isCompleted).length;

      return {
        ...p,
        stats: {
          totalPaid,
          totalQuoted,
          effectiveBudget,
          remainingBudget: effectiveBudget - totalPaid,
          budgetPct: effectiveBudget > 0 ? Math.round((totalPaid / effectiveBudget) * 100) : 0,
          phaseCount: pPhases.length,
          donePhases,
          vendorCount: pVendors.length,
          taskCount: pTasks.length,
          doneTasks,
          txCount: pTxs.length,
        },
      };
    });

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 2. CREATE PROJECT (with optional smart starter template for Home / Software)
router.post('/', protect, async (req, res) => {
  try {
    const {
      name,
      type = 'home',
      status = 'active',
      subtitle = '',
      description = '',
      totalBudget = 0,
      startDate,
      targetDate,
      color = '#2563EB',
      applyTemplate = true,
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Project name is required.' });
    }

    const project = await Project.create({
      user: req.user.id,
      name: String(name).trim(),
      type,
      status,
      subtitle: String(subtitle || '').trim(),
      description: String(description || '').trim(),
      totalBudget: Math.max(0, Number(totalBudget) || 0),
      startDate: startDate || Date.now(),
      targetDate: targetDate || null,
      color,
    });

    if (applyTemplate && STARTER_TEMPLATES[type]) {
      const seedDocs = STARTER_TEMPLATES[type].map((tpl, idx) => ({
        user: req.user.id,
        project: project._id,
        name: tpl.name,
        bucket: tpl.bucket || 'general',
        notes: tpl.notes,
        estimatedBudget: 0,
        status: 'pending',
        order: idx,
      }));
      await ProjectPhase.insertMany(seedDocs);
    }

    res.status(201).json(project);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to create project.' });
  }
});

// 3. GET SINGLE PROJECT FULL WORKSPACE BUNDLE
router.get('/:id', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });
    const bundle = await buildProjectBundle(req.user.id, project);
    res.json(bundle);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. UPDATE & DELETE PROJECT
router.put('/:id', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const { name, type, status, subtitle, description, totalBudget, startDate, targetDate, color } = req.body || {};
    if (name !== undefined && String(name).trim()) project.name = String(name).trim();
    if (type) project.type = type;
    if (status) project.status = status;
    if (subtitle !== undefined) project.subtitle = String(subtitle || '').trim();
    if (description !== undefined) project.description = String(description || '').trim();
    if (totalBudget !== undefined) project.totalBudget = Math.max(0, Number(totalBudget) || 0);
    if (startDate !== undefined) project.startDate = startDate || project.startDate;
    if (targetDate !== undefined) project.targetDate = targetDate || null;
    if (color) project.color = color;

    await project.save();
    res.json(project);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    await Promise.all([
      ProjectPhase.deleteMany({ user: req.user.id, project: project._id }),
      ProjectVendor.deleteMany({ user: req.user.id, project: project._id }),
      ProjectTask.deleteMany({ user: req.user.id, project: project._id }),
      // Preserve real bank transactions; just unlink project reference
      Transaction.updateMany(
        { user: req.user.id, projectId: project._id },
        { $set: { projectId: null, phaseId: null, vendorId: null } }
      ),
    ]);
    await project.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 5. PHASES / ROOMS CRUD
// -----------------------------------------------------------------------------
router.post('/:id/phases', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const count = await ProjectPhase.countDocuments({ user: req.user.id, project: project._id });
    const phase = await ProjectPhase.create({
      user: req.user.id,
      project: project._id,
      name: String(req.body.name || '').trim(),
      bucket: req.body.bucket || 'interior',
      estimatedBudget: Math.max(0, Number(req.body.estimatedBudget) || 0),
      status: req.body.status || 'pending',
      order: req.body.order ?? count,
      notes: String(req.body.notes || '').trim(),
    });
    res.status(201).json(phase);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to add phase.' });
  }
});

router.put('/:id/phases/:phaseId', protect, async (req, res) => {
  try {
    const phase = await ProjectPhase.findOne({ _id: req.params.phaseId, user: req.user.id, project: req.params.id });
    if (!phase) return res.status(404).json({ message: 'Phase not found.' });

    const { name, estimatedBudget, status, order, notes } = req.body || {};
    if (name !== undefined && String(name).trim()) phase.name = String(name).trim();
    if (estimatedBudget !== undefined) phase.estimatedBudget = Math.max(0, Number(estimatedBudget) || 0);
    if (status) phase.status = status;
    if (order !== undefined) phase.order = Number(order);
    if (notes !== undefined) phase.notes = String(notes || '').trim();
    await phase.save();
    res.json(phase);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id/phases/:phaseId', protect, async (req, res) => {
  try {
    const phase = await ProjectPhase.findOne({ _id: req.params.phaseId, user: req.user.id, project: req.params.id });
    if (!phase) return res.status(404).json({ message: 'Phase not found.' });

    await Promise.all([
      ProjectTask.updateMany({ user: req.user.id, phase: phase._id }, { $set: { phase: null } }),
      ProjectVendor.updateMany({ user: req.user.id, phase: phase._id }, { $set: { phase: null } }),
      Transaction.updateMany({ user: req.user.id, phaseId: phase._id }, { $set: { phaseId: null } }),
    ]);
    await phase.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 6. CONTRACTORS / VENDORS CRUD
// -----------------------------------------------------------------------------
router.post('/:id/vendors', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const vendor = await ProjectVendor.create({
      user: req.user.id,
      project: project._id,
      phase: req.body.phase || null,
      name: String(req.body.name || '').trim(),
      role: String(req.body.role || '').trim(),
      phone: String(req.body.phone || '').trim(),
      quotedAmount: Math.max(0, Number(req.body.quotedAmount) || 0),
      notes: String(req.body.notes || '').trim(),
    });
    res.status(201).json(vendor);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to add contractor.' });
  }
});

router.put('/:id/vendors/:vendorId', protect, async (req, res) => {
  try {
    const vendor = await ProjectVendor.findOne({ _id: req.params.vendorId, user: req.user.id, project: req.params.id });
    if (!vendor) return res.status(404).json({ message: 'Contractor not found.' });

    const { name, role, phone, quotedAmount, phase, notes } = req.body || {};
    if (name !== undefined && String(name).trim()) vendor.name = String(name).trim();
    if (role !== undefined) vendor.role = String(role || '').trim();
    if (phone !== undefined) vendor.phone = String(phone || '').trim();
    if (quotedAmount !== undefined) vendor.quotedAmount = Math.max(0, Number(quotedAmount) || 0);
    if (phase !== undefined) vendor.phase = phase || null;
    if (notes !== undefined) vendor.notes = String(notes || '').trim();
    await vendor.save();
    res.json(vendor);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id/vendors/:vendorId', protect, async (req, res) => {
  try {
    const vendor = await ProjectVendor.findOne({ _id: req.params.vendorId, user: req.user.id, project: req.params.id });
    if (!vendor) return res.status(404).json({ message: 'Contractor not found.' });

    await Transaction.updateMany({ user: req.user.id, vendorId: vendor._id }, { $set: { vendorId: null } });
    await vendor.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 7. PROJECT DAILY TASKS CRUD + 1-CLICK PUSH TO MAIN TASKS & GOOGLE CALENDAR
// -----------------------------------------------------------------------------
router.post('/:id/tasks', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const task = await ProjectTask.create({
      user: req.user.id,
      project: project._id,
      phase: req.body.phase || null,
      vendor: req.body.vendor || null,
      title: String(req.body.title || '').trim(),
      notes: String(req.body.notes || '').trim(),
      priority: req.body.priority || 'Medium',
      dueDate: req.body.dueDate || null,
    });
    res.status(201).json(task);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to add task.' });
  }
});

router.put('/:id/tasks/:taskId', protect, async (req, res) => {
  try {
    const task = await ProjectTask.findOne({ _id: req.params.taskId, user: req.user.id, project: req.params.id });
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const { title, notes, priority, dueDate, phase, vendor, isCompleted } = req.body || {};
    if (title !== undefined && String(title).trim()) task.title = String(title).trim();
    if (notes !== undefined) task.notes = String(notes || '').trim();
    if (priority) task.priority = priority;
    if (dueDate !== undefined) task.dueDate = dueDate || null;
    if (phase !== undefined) task.phase = phase || null;
    if (vendor !== undefined) task.vendor = vendor || null;
    if (isCompleted !== undefined) {
      task.isCompleted = Boolean(isCompleted);
      task.completedAt = task.isCompleted ? new Date() : null;
    }
    await task.save();
    res.json(task);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put('/:id/tasks/:taskId/toggle', protect, async (req, res) => {
  try {
    const task = await ProjectTask.findOne({ _id: req.params.taskId, user: req.user.id, project: req.params.id });
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    task.isCompleted = !task.isCompleted;
    task.completedAt = task.isCompleted ? new Date() : null;
    await task.save();

    // Mirror completion to linked main Task + Google Calendar if synced
    if (task.linkedTaskId) {
      const mainTask = await Task.findOne({ _id: task.linkedTaskId, user: req.user.id });
      if (mainTask) {
        mainTask.isCompleted = task.isCompleted;
        await mainTask.save();
        await syncTaskToGoogle(req.user.id, mainTask, { safe: true });
      }
    }

    res.json(task);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/:id/tasks/:taskId', protect, async (req, res) => {
  try {
    const task = await ProjectTask.findOne({ _id: req.params.taskId, user: req.user.id, project: req.params.id });
    if (!task) return res.status(404).json({ message: 'Task not found.' });
    await task.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/:id/tasks/:taskId/sync-task', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const pTask = await ProjectTask.findOne({ _id: req.params.taskId, user: req.user.id, project: project._id });
    if (!pTask) return res.status(404).json({ message: 'Project task not found.' });

    let mainTask;
    if (pTask.linkedTaskId) {
      mainTask = await Task.findOne({ _id: pTask.linkedTaskId, user: req.user.id });
    }
    if (!mainTask) {
      mainTask = await Task.create({
        user: req.user.id,
        title: `[${project.name}] ${pTask.title}`,
        notes: pTask.notes || `Project: ${project.name}`,
        priority: pTask.priority || 'Medium',
        dueDate: pTask.dueDate || Date.now(),
        isCompleted: Boolean(pTask.isCompleted),
        syncSource: 'lifeos',
      });
      pTask.linkedTaskId = mainTask._id;
      await pTask.save();
    }

    const syncResult = await syncTaskToGoogle(req.user.id, mainTask, { force: true, safe: true });
    res.json({ projectTask: pTask, task: mainTask, ...syncResult });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 8. CAPEX PAYMENTS (Real Bank/Cash Transaction with isCapex: true!)
// -----------------------------------------------------------------------------
router.post('/:id/payments', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const {
      title,
      amount,
      date,
      paymentMode = 'Bank',
      bankAccountName = null,
      phaseId = null,
      vendorId = null,
      paymentKind = 'milestone',
      excludeFromBalance = false,
      milestoneId = null,
    } = req.body || {};

    const numAmt = Number(amount);
    if (!title || !String(title).trim() || !numAmt || numAmt <= 0) {
      return res.status(400).json({ message: 'Title and positive amount are required.' });
    }

    const tx = await Transaction.create({
      user: req.user.id,
      title: String(title).trim(),
      amount: numAmt,
      type: 'expense',
      scope: project.type === 'business' || project.type === 'software' ? 'business' : 'personal',
      category: project.type === 'home' ? 'Home Capex' : 'Project Capex',
      paymentMode: paymentMode === 'Cash' ? 'Cash' : 'Bank',
      bankAccountName: paymentMode === 'Bank' ? (bankAccountName || null) : null,
      date: date || Date.now(),
      excludeFromBalance: Boolean(excludeFromBalance),
      isCapex: true,
      projectId: project._id,
      phaseId: phaseId || null,
      vendorId: vendorId || null,
      paymentKind: paymentKind || 'other',
    });

    if (milestoneId) {
      const m = project.plannedPayments.id(milestoneId);
      if (m) {
        m.isPaid = true;
        m.paidTxId = tx._id;
        m.paidAt = tx.date || new Date();
        await project.save();
      }
    }

    res.status(201).json(tx);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to log payment.' });
  }
});

router.delete('/:id/payments/:txId', protect, async (req, res) => {
  try {
    const tx = await Transaction.findOne({ _id: req.params.txId, user: req.user.id, projectId: req.params.id });
    if (!tx) return res.status(404).json({ message: 'Payment not found.' });

    const project = await getOwnedProject(req.params.id, req.user.id);
    if (project && Array.isArray(project.plannedPayments)) {
      let dirty = false;
      project.plannedPayments.forEach((m) => {
        if (m.paidTxId && String(m.paidTxId) === String(tx._id)) {
          m.isPaid = false;
          m.paidTxId = null;
          m.paidAt = null;
          dirty = true;
        }
      });
      if (dirty) await project.save();
    }

    await tx.deleteOne();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 9. PLANNED / UPCOMING PAYMENTS (Builder Checks, Remaining Cash, Meter, Govt)
// -----------------------------------------------------------------------------
router.post('/:id/milestones', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const { label, amount, mode = 'other', phaseId = null, dueNote = '' } = req.body || {};
    if (!label || !String(label).trim() || Number(amount) < 0) {
      return res.status(400).json({ message: 'Label and non-negative amount are required.' });
    }

    project.plannedPayments.push({
      label: String(label).trim(),
      amount: Number(amount) || 0,
      mode,
      phaseId: phaseId || null,
      dueNote: String(dueNote || '').trim(),
      isPaid: false,
    });
    await project.save();
    res.status(201).json(project.plannedPayments[project.plannedPayments.length - 1]);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Failed to add planned payment.' });
  }
});

router.put('/:id/milestones/:milestoneId', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const m = project.plannedPayments.id(req.params.milestoneId);
    if (!m) return res.status(404).json({ message: 'Planned payment not found.' });

    const { label, amount, mode, phaseId, dueNote, isPaid } = req.body || {};
    if (label !== undefined && String(label).trim()) m.label = String(label).trim();
    if (amount !== undefined) m.amount = Math.max(0, Number(amount) || 0);
    if (mode) m.mode = mode;
    if (phaseId !== undefined) m.phaseId = phaseId || null;
    if (dueNote !== undefined) m.dueNote = String(dueNote || '').trim();
    if (isPaid !== undefined) {
      m.isPaid = Boolean(isPaid);
      m.paidAt = m.isPaid ? (m.paidAt || new Date()) : null;
      if (!m.isPaid) m.paidTxId = null;
    }

    await project.save();
    res.json(m);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.delete('/:id/milestones/:milestoneId', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const m = project.plannedPayments.id(req.params.milestoneId);
    if (!m) return res.status(404).json({ message: 'Planned payment not found.' });

    m.deleteOne();
    await project.save();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// -----------------------------------------------------------------------------
// 10. IDEMPOTENT BULK IMPORT (Budget + Missing Works + Past Payments + Upcoming)
// -----------------------------------------------------------------------------
router.post('/:id/bulk-import', protect, async (req, res) => {
  try {
    const project = await getOwnedProject(req.params.id, req.user.id);
    if (!project) return res.status(404).json({ message: 'Project not found.' });

    const {
      totalBudget,
      subtitle,
      phases = [],
      pastPayments = [],
      plannedPayments = [],
    } = req.body || {};

    let projectDirty = false;
    if (totalBudget !== undefined && Number(totalBudget) >= 0) {
      project.totalBudget = Number(totalBudget);
      projectDirty = true;
    }
    if (subtitle !== undefined && String(subtitle).trim()) {
      project.subtitle = String(subtitle).trim().slice(0, 160);
      projectDirty = true;
    }

    // Map existing phases by lowercase name
    const existingPhases = await ProjectPhase.find({ user: req.user.id, project: project._id });
    const phaseByLowerName = new Map(
      existingPhases.map((p) => [String(p.name).trim().toLowerCase(), p])
    );

    const ensurePhase = async (name, defaults = {}) => {
      if (!name || !String(name).trim()) return null;
      const cleanName = String(name).trim();
      const key = cleanName.toLowerCase();
      const existing = phaseByLowerName.get(key);
      if (existing) {
        let changed = false;
        if (defaults.estimatedBudget !== undefined && existing.estimatedBudget === 0 && Number(defaults.estimatedBudget) > 0) {
          existing.estimatedBudget = Number(defaults.estimatedBudget);
          changed = true;
        }
        if (defaults.status && existing.status === 'pending' && defaults.status !== 'pending') {
          existing.status = defaults.status;
          changed = true;
        }
        if (defaults.notes && !existing.notes) {
          existing.notes = String(defaults.notes).trim().slice(0, 400);
          changed = true;
        }
        if (defaults.bucket && existing.bucket !== defaults.bucket) {
          existing.bucket = defaults.bucket;
          changed = true;
        }
        if (changed) await existing.save();
        return existing;
      }
      const created = await ProjectPhase.create({
        user: req.user.id,
        project: project._id,
        name: cleanName.slice(0, 100),
        bucket: ['property', 'interior', 'general'].includes(defaults.bucket) ? defaults.bucket : 'interior',
        estimatedBudget: Math.max(0, Number(defaults.estimatedBudget) || 0),
        status: ['pending', 'in_progress', 'done'].includes(defaults.status) ? defaults.status : 'pending',
        notes: String(defaults.notes || '').trim().slice(0, 400),
        order: defaults.order ?? phaseByLowerName.size,
      });
      phaseByLowerName.set(key, created);
      return created;
    };

    let addedPhases = 0;
    for (const ph of (Array.isArray(phases) ? phases : [])) {
      if (!ph?.name) continue;
      const existed = phaseByLowerName.has(String(ph.name).trim().toLowerCase());
      await ensurePhase(ph.name, ph);
      if (!existed) addedPhases += 1;
    }

    // Deduplicate past payments by lowercase title + amount
    const existingTxs = await Transaction.find({
      user: req.user.id,
      projectId: project._id,
      type: 'expense',
    }).lean();
    const txKeys = new Set(
      existingTxs.map((t) => `${String(t.title).trim().toLowerCase()}|${Number(t.amount)}`)
    );

    let addedPayments = 0;
    for (const pay of (Array.isArray(pastPayments) ? pastPayments : [])) {
      const title = String(pay?.title || '').trim();
      const amount = Number(pay?.amount);
      if (!title || !amount || amount <= 0) continue;
      const key = `${title.toLowerCase()}|${amount}`;
      if (txKeys.has(key)) continue;

      const phase = pay.phaseName ? await ensurePhase(pay.phaseName, { bucket: pay.bucket }) : null;
      await Transaction.create({
        user: req.user.id,
        title: title.slice(0, 200),
        amount,
        type: 'expense',
        scope: project.type === 'business' || project.type === 'software' ? 'business' : 'personal',
        category: project.type === 'home' ? 'Home Capex' : 'Project Capex',
        paymentMode: pay.paymentMode === 'Bank' ? 'Bank' : 'Cash',
        bankAccountName: null,
        date: pay.date || Date.now(),
        excludeFromBalance: pay.excludeFromBalance !== false,
        isCapex: true,
        projectId: project._id,
        phaseId: phase ? phase._id : null,
        vendorId: null,
        paymentKind: ['advance', 'milestone', 'material', 'labour', 'final', 'other'].includes(pay.paymentKind)
          ? pay.paymentKind
          : 'other',
      });
      txKeys.add(key);
      addedPayments += 1;
    }

    // Deduplicate planned payments by lowercase label + amount
    const plannedKeys = new Set(
      (project.plannedPayments || []).map(
        (m) => `${String(m.label).trim().toLowerCase()}|${Number(m.amount)}`
      )
    );
    let addedPlanned = 0;
    for (const mp of (Array.isArray(plannedPayments) ? plannedPayments : [])) {
      const label = String(mp?.label || '').trim();
      const amount = Number(mp?.amount);
      if (!label || Number.isNaN(amount) || amount < 0) continue;
      const key = `${label.toLowerCase()}|${amount}`;
      if (plannedKeys.has(key)) continue;

      const phase = mp.phaseName ? await ensurePhase(mp.phaseName, { bucket: mp.bucket }) : null;
      project.plannedPayments.push({
        label: label.slice(0, 140),
        amount,
        mode: ['bank', 'check', 'cash', 'estimate', 'other'].includes(mp.mode) ? mp.mode : 'other',
        phaseId: phase ? phase._id : null,
        dueNote: String(mp.dueNote || '').trim().slice(0, 220),
        isPaid: false,
      });
      plannedKeys.add(key);
      addedPlanned += 1;
      projectDirty = true;
    }

    if (projectDirty) await project.save();

    const bundle = await buildProjectBundle(req.user.id, project);
    res.json({
      ...bundle,
      importSummary: { addedPhases, addedPayments, addedPlanned },
    });
  } catch (err) {
    res.status(400).json({ message: err.message || 'Bulk import failed.' });
  }
});

module.exports = router;
