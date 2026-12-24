import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import Customer from '../models/Customer.js';
import Job from '../models/Job.js';
import { checkText } from '../utils/checkText.js';
import { sendError } from '../utils/sendError.js';

const router = express.Router();

// List all customers
router.get('/', requireAuth, async (req, res) => {
  try {
    const customers = await Customer.find();
    res.json(customers);
  } catch (err) {
    sendError(err, res);
  }
});

// Create a customer
router.post('/', requireAuth, async (req, res) => {
  try {
    const { name, phone } = req.body ?? {};
    const problem = checkText(name, 'Name', 200) ?? checkText(phone, 'Phone', 30);
    if (problem) return res.status(400).json({ error: problem });
    const customer = await Customer.create({ name, phone });
    res.status(201).json(customer);
  } catch (err) {
    sendError(err, res);
  }
});

// Delete a customer by id, unless they still have jobs
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const customer = await Customer.findById(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Not found' });
    if (await Job.exists({ customer: customer.id })) {
      return res.status(409).json({ error: 'Customer still has jobs. Delete their jobs first.' });
    }
    await customer.deleteOne();
    res.json({ message: 'Customer deleted', id: customer.id });
  } catch (err) {
    sendError(err, res);
  }
});

export default router;
