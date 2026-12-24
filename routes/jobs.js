import { randomUUID } from 'node:crypto';
import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { receiveImage, WRONG_TYPE_MESSAGE } from '../middleware/upload.js';
import Customer from '../models/Customer.js';
import Job from '../models/Job.js';
import { checkText } from '../utils/checkText.js';
import { detectImageType } from '../utils/imageType.js';
import { sendError } from '../utils/sendError.js';
import { storeFile } from '../utils/storeFile.js';

const router = express.Router();

// The fields a caller is allowed to set
const JOB_FIELDS = ['customer', 'description', 'address', 'status', 'price', 'paid', 'scheduledDate'];

function pickJobFields(body) {
  return Object.fromEntries(
    Object.entries(body ?? {}).filter(([key]) => JOB_FIELDS.includes(key))
  );
}

// Page size for the job list
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

// One or more field names separated by spaces, each with an optional leading -
const SORT_FORMAT = /^-?\w+( -?\w+)*$/;

const STATUSES = Job.schema.path('status').enumValues;

// True for a real calendar date like 2027-01-15, with or without a time.
// JavaScript would quietly turn 2027-02-30 into March 2, so check the day too.
function isValidDate(value) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/);
  if (!match || Number.isNaN(Date.parse(value))) return false;
  const day = new Date(`${match[1]}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(match[1]);
}

// One check per field. Each returns a message, or null if the value is fine.
const JOB_CHECKS = {
  customer: (value) => {
    if (value === undefined) return 'Customer is required';
    return typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value) ? null : 'Customer must be a valid customer id';
  },
  description: (value) => checkText(value, 'Description', 200),
  address: (value) => checkText(value, 'Address', 200),
  status: (value) => (STATUSES.includes(value) ? null : `Status must be one of: ${STATUSES.join(', ')}`),
  price: (value) => (Number.isFinite(value) && value >= 0 ? null : 'Price must be a number of 0 or more'),
  paid: (value) => (typeof value === 'boolean' ? null : 'Paid must be true or false'),
  scheduledDate: (value) => (isValidDate(value) ? null : 'Scheduled date must be a valid date, like 2027-01-15'),
};

// Check the fields that were sent, plus any required ones. Returns the first problem, or null.
function findJobProblem(fields, required = []) {
  for (const name of JOB_FIELDS) {
    if (name in fields || required.includes(name)) {
      const problem = JOB_CHECKS[name](fields[name]);
      if (problem) return problem;
    }
  }
  return null;
}

// List the current user's jobs. Optional query: paid, sort (like price or -price), page and limit
router.get('/', requireAuth, async (req, res) => {
  try {
    const filter = { userId: req.user.sub };
    // Query values are strings, so turn paid into a real boolean
    if (req.query.paid !== undefined) filter.paid = req.query.paid === 'true';

    const sort = req.query.sort || '-createdAt';
    if (typeof sort !== 'string' || !SORT_FORMAT.test(sort)) {
      return res.status(400).json({ error: 'Sort must be a field name, like price or -price' });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const requestedLimit = parseInt(req.query.limit, 10);
    const limit = Math.min(requestedLimit >= 1 ? requestedLimit : DEFAULT_LIMIT, MAX_LIMIT);
    const skip = (page - 1) * limit;

    const jobs = await Job.find(filter).sort(sort).limit(limit).skip(skip).populate('customer');
    res.json(jobs);
  } catch (err) {
    sendError(err, res);
  }
});

// Get one of the current user's jobs by id
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id).populate('customer');
    if (!job) return res.status(404).json({ error: 'Not found' });
    // userId is a database id and sub is text, so compare them both as text
    if (String(job.userId) !== req.user.sub) {
      return res.status(403).json({ error: 'You do not have access to this job' });
    }
    res.status(200).json(job);
  } catch (err) {
    sendError(err, res);
  }
});

// Create a job
router.post('/', requireAuth, async (req, res) => {
  try {
    const fields = pickJobFields(req.body);
    const problem = findJobProblem(fields, ['customer', 'description', 'address']);
    if (problem) return res.status(400).json({ error: problem });
    // Someone else's customer gets the same answer as one that doesn't exist
    if (!(await Customer.exists({ _id: fields.customer, userId: req.user.sub }))) {
      return res.status(400).json({ error: 'Customer not found' });
    }
    // The owner comes from the verified token, never from the request body
    const job = await Job.create({ ...fields, userId: req.user.sub });
    res.status(201).json(job);
  } catch (err) {
    sendError(err, res);
  }
});

// Update one of the current user's jobs by id
router.put('/:id', requireAuth, async (req, res) => {
  try {
    // Check who owns the job before changing anything
    const existingJob = await Job.findById(req.params.id);
    if (!existingJob) return res.status(404).json({ error: 'Not found' });
    if (String(existingJob.userId) !== req.user.sub) {
      return res.status(403).json({ error: 'You do not have access to this job' });
    }

    const updates = pickJobFields(req.body);
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'Provide at least one field to update' });
    }
    const problem = findJobProblem(updates);
    if (problem) return res.status(400).json({ error: problem });
    if (updates.customer && !(await Customer.exists({ _id: updates.customer, userId: req.user.sub }))) {
      return res.status(400).json({ error: 'Customer not found' });
    }
    // Updates skip the model's rules unless runValidators is on
    const job = await Job.findByIdAndUpdate(req.params.id, updates, { returnDocument: 'after', runValidators: true });
    if (!job) return res.status(404).json({ error: 'Not found' });
    res.json(job);
  } catch (err) {
    sendError(err, res);
  }
});

// Stops the request unless the job exists and belongs to the current user
async function requireOwnJob(req, res, next) {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Not found' });
    if (String(job.userId) !== req.user.sub) {
      return res.status(403).json({ error: 'You do not have access to this job' });
    }
    next();
  } catch (err) {
    sendError(err, res);
  }
}

// Add or replace a job's photo. The owner is checked before the file is read.
router.post('/:id/image', requireAuth, requireOwnJob, receiveImage, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file was sent' });
    const type = detectImageType(req.file.buffer);
    if (!type) return res.status(400).json({ error: WRONG_TYPE_MESSAGE });

    // A new random name, so the uploaded file's own name is never used
    const imageUrl = await storeFile(req.file.buffer, `${randomUUID()}.${type}`);
    // Only the URL goes in the database, never the file
    const job = await Job.findByIdAndUpdate(req.params.id, { imageUrl }, { returnDocument: 'after', runValidators: true });
    if (!job) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(job);
  } catch (err) {
    sendError(err, res);
  }
});

// Delete one of the current user's jobs by id
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    // Check who owns the job before deleting it
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ error: 'Not found' });
    if (String(job.userId) !== req.user.sub) {
      return res.status(403).json({ error: 'You do not have access to this job' });
    }
    await job.deleteOne();
    res.json({ message: 'Job deleted', id: job.id });
  } catch (err) {
    sendError(err, res);
  }
});

export default router;
