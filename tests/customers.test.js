import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import Customer from '../models/Customer.js';
import Job from '../models/Job.js';
import { connectTestDatabase, clearTestDatabase, closeTestDatabase } from './testDatabase.js';

// The first run may need time to download the temporary database
beforeAll(connectTestDatabase, 120000);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

// A made-up secret, so the tests never need the real one
process.env.JWT_SECRET = 'test-only-secret';

// Two made-up users
const USER_A = new mongoose.Types.ObjectId().toString();
const USER_B = new mongoose.Types.ObjectId().toString();

function sendAs(userId, method, path) {
  const token = jwt.sign({ sub: userId, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return request(app)[method](path).set('Authorization', `Bearer ${token}`);
}

function createCustomer(userId, name) {
  return Customer.create({ userId, name, phone: '555-0100' });
}

test('GET /customers returns only your own customers', async () => {
  await createCustomer(USER_A, 'Customer of A');
  await createCustomer(USER_B, 'Customer of B');

  const response = await sendAs(USER_B, 'get', '/customers');

  expect(response.status).toBe(200);
  expect(response.body.map(({ name }) => name)).toEqual(['Customer of B']);
});

test('POST /customers takes the owner from the token, not the request', async () => {
  const response = await sendAs(USER_B, 'post', '/customers').send({
    name: 'Pat Smith',
    phone: '555-0100',
    userId: USER_A,
  });

  expect(response.status).toBe(201);
  expect(response.body.userId).toBe(USER_B);
});

test("DELETE /customers/:id refuses another user's customer", async () => {
  const customer = await createCustomer(USER_A, 'Customer of A');

  const refused = await sendAs(USER_B, 'delete', `/customers/${customer.id}`);
  expect(refused.status).toBe(403);
  expect(await Customer.countDocuments()).toBe(1);

  const allowed = await sendAs(USER_A, 'delete', `/customers/${customer.id}`);
  expect(allowed.status).toBe(200);
});

test("a job can't use another user's customer", async () => {
  const theirs = await createCustomer(USER_A, 'Customer of A');
  const own = await createCustomer(USER_B, 'Customer of B');
  const details = { description: 'Fix sink', address: '1 Main St' };

  const created = await sendAs(USER_B, 'post', '/jobs').send({ ...details, customer: theirs.id });
  expect(created.status).toBe(400);
  expect(created.body.error).toBe('Customer not found');

  const job = await Job.create({ ...details, userId: USER_B, customer: own.id });
  const updated = await sendAs(USER_B, 'put', `/jobs/${job.id}`).send({ customer: theirs.id });
  expect(updated.status).toBe(400);
  expect(String((await Job.findById(job.id)).customer)).toBe(own.id);
});
