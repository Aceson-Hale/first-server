import express from 'express';
import mongoose from 'mongoose';
import Customer from '../models/Customer.js';
import Job from '../models/Job.js';
import { checkText } from '../utils/checkText.js';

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

// Find a job by id. A badly formed id counts as not found.
async function findJob(id) {
  return mongoose.isValidObjectId(id) ? Job.findById(id).populate('customer') : null;
}

// List jobs. Optional query: paid, sort (like price or -price), page and limit
router.get('/', async (req, res) => {
  const filter = {};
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
});

// Get one job by id
router.get('/:id', async (req, res) => {
  const job = await findJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.status(200).json(job);
});

// Create a job
router.post('/', async (req, res) => {
  const fields = pickJobFields(req.body);
  const problem = findJobProblem(fields, ['customer', 'description', 'address']);
  if (problem) return res.status(400).json({ error: problem });
  if (!(await Customer.exists({ _id: fields.customer }))) {
    return res.status(400).json({ error: 'Customer not found' });
  }
  const job = await Job.create(fields);
  res.status(201).json(job);
});

// Update a job by id
router.put('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Job not found' });
  }
  const updates = pickJobFields(req.body);
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'Provide at least one field to update' });
  }
  const problem = findJobProblem(updates);
  if (problem) return res.status(400).json({ error: problem });
  if (updates.customer && !(await Customer.exists({ _id: updates.customer }))) {
    return res.status(400).json({ error: 'Customer not found' });
  }
  // Updates skip the model's rules unless runValidators is on
  const job = await Job.findByIdAndUpdate(req.params.id, updates, { returnDocument: 'after', runValidators: true });
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(job);
});

// Delete a job by id
router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Job not found' });
  }
  const job = await Job.findByIdAndDelete(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json({ message: 'Job deleted', id: job.id });
});

export default router;
