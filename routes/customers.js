import express from 'express';
import Customer from '../models/Customer.js';
import { checkText } from '../utils/checkText.js';

const router = express.Router();

// List all customers
router.get('/', async (req, res) => {
  const customers = await Customer.find();
  res.json(customers);
});

// Create a customer
router.post('/', async (req, res) => {
  const { name, phone } = req.body ?? {};
  const problem = checkText(name, 'Name', 200) ?? checkText(phone, 'Phone', 30);
  if (problem) return res.status(400).json({ error: problem });
  const customer = await Customer.create({ name, phone });
  res.status(201).json(customer);
});

export default router;
