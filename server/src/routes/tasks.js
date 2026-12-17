const express = require('express');
const mongoose = require('mongoose');
const Task = require('../models/Task');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth); // every task route requires a signed-in user

const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['all', 'pending', 'completed', 'overdue', 'upcoming'];

// Validates a task payload. Returns { error } or { data }.
function parseTask(body) {
  const title = String(body.title || '').trim();
  const description = String(body.description || '').trim();
  const priority = body.priority || 'medium';
  const dueDate = new Date(body.dueDate);

  if (!title) return { error: 'Title is required' };
  if (title.length > 120) return { error: 'Title must be 120 characters or fewer' };
  if (description.length > 1000) return { error: 'Description must be 1000 characters or fewer' };
  if (!PRIORITIES.includes(priority)) return { error: 'Priority must be low, medium or high' };
  if (!body.dueDate || Number.isNaN(dueDate.getTime())) return { error: 'A valid due date and time is required' };
  return { data: { title, description, priority, dueDate } };
}

// Loads a task only if it belongs to the signed-in user. Otherwise responds 404,
// so the existence of other users' tasks is never revealed.
async function loadOwnTask(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Task not found' });
  const task = await Task.findOne({ _id: req.params.id, user: req.userId });
  if (!task) return res.status(404).json({ message: 'Task not found' });
  req.task = task;
  next();
}
const own = (req, res, next) => loadOwnTask(req, res, next).catch(next);

// Filters shared by the list and the summary counts (always scoped to the user).
function statusFilter(status, now = new Date()) {
  switch (status) {
    case 'pending': return { completed: false };
    case 'completed': return { completed: true };
    case 'overdue': return { completed: false, dueDate: { $lt: now } };
    case 'upcoming': return { completed: false, dueDate: { $gte: now } };
    default: return {};
  }
}

// GET /api/tasks?status=&priority=&search=&sort=
router.get('/', async (req, res, next) => {
  try {
    const { status = 'all', priority, search, sort = 'due' } = req.query;
    if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status filter' });
    if (priority && !PRIORITIES.includes(priority)) return res.status(400).json({ message: 'Invalid priority filter' });

    const filter = { user: req.userId, ...statusFilter(status) };
    if (priority) filter.priority = priority;
    if (search && String(search).trim()) {
      const re = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: re }, { description: re }];
    }

    const order = sort === 'newest' ? { createdAt: -1 } : { dueDate: 1 };
    res.json(await Task.find(filter).sort(order));
  } catch (err) {
    next(err);
  }
});

// GET /api/tasks/summary — counts for the overview tabs
router.get('/summary', async (req, res, next) => {
  try {
    const base = { user: req.userId };
    const [all, pending, completed, overdue, upcoming] = await Promise.all(
      STATUSES.map((s) => Task.countDocuments({ ...base, ...statusFilter(s) }))
    );
    res.json({ all, pending, completed, overdue, upcoming });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { error, data } = parseTask(req.body);
    if (error) return res.status(400).json({ message: error });
    // The owner always comes from the verified token, never from the request body.
    res.status(201).json(await Task.create({ ...data, user: req.userId }));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', own, (req, res) => res.json(req.task));

router.put('/:id', own, async (req, res, next) => {
  try {
    const { error, data } = parseTask(req.body);
    if (error) return res.status(400).json({ message: error });
    Object.assign(req.task, data);
    res.json(await req.task.save());
  } catch (err) {
    next(err);
  }
});

// PATCH /api/tasks/:id/toggle — mark complete or reopen
router.patch('/:id/toggle', own, async (req, res, next) => {
  try {
    req.task.completed = !req.task.completed;
    req.task.completedAt = req.task.completed ? new Date() : null;
    res.json(await req.task.save());
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', own, async (req, res, next) => {
  try {
    await req.task.deleteOne();
    res.json({ message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
