import express from 'express';
import mongoose from 'mongoose';
import Customer from '../models/Customer.js';
import Job from '../models/Job.js';

const router = express.Router();

// The fields a caller is allowed to set
const JOB_FIELDS = ['customer', 'description', 'address', 'status', 'price', 'paid', 'scheduledDate'];

function pickJobFields(body) {
  return Object.fromEntries(
    Object.entries(body ?? {}).filter(([key]) => JOB_FIELDS.includes(key))
  );
}

// Find a job by id. A badly formed id counts as not found.
async function findJob(id) {
  return mongoose.isValidObjectId(id) ? Job.findById(id) : null;
}

// List all jobs
router.get('/', async (req, res) => {
  const jobs = await Job.find();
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
  const customer = req.body?.customer;
  if (customer && mongoose.isValidObjectId(customer) && !(await Customer.exists({ _id: customer }))) {
    return res.status(400).json({ error: 'Customer not found' });
  }
  const job = await Job.create(pickJobFields(req.body));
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
  const { customer } = updates;
  if (customer && mongoose.isValidObjectId(customer) && !(await Customer.exists({ _id: customer }))) {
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
