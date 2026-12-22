import express from 'express';
import Customer from '../models/Customer.js';

const router = express.Router();

// List all customers
router.get('/', async (req, res) => {
  const customers = await Customer.find();
  res.json(customers);
});

// Create a customer
router.post('/', async (req, res) => {
  const { name, phone } = req.body ?? {};
  const customer = await Customer.create({ name, phone });
  res.status(201).json(customer);
});

export default router;
