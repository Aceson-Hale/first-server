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

// The made-up user who owns the test jobs
const OWNER_ID = new mongoose.Types.ObjectId().toString();

function createToken() {
  return jwt.sign({ sub: OWNER_ID, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function createCustomer() {
  return Customer.create({ userId: OWNER_ID, name: 'Pat Smith', phone: '555-123-4567' });
}

test('GET /jobs returns the job with its customer filled in', async () => {
  // Arrange: save a customer and a job for them
  const customer = await createCustomer();
  const job = await Job.create({
    userId: OWNER_ID,
    customer: customer.id,
    description: 'Fix leaky faucet',
    address: '123 Main St',
  });

  // Act: ask for the list of jobs
  const response = await request(app)
    .get('/jobs')
    .set('Authorization', `Bearer ${createToken()}`);

  // Assert: the list holds exactly that job, with the customer's name
  expect(response.status).toBe(200);
  expect(Array.isArray(response.body)).toBe(true);
  expect(response.body).toHaveLength(1);
  expect(response.body[0]._id).toBe(job.id);
  expect(response.body[0].description).toBe('Fix leaky faucet');
  expect(response.body[0].customer.name).toBe('Pat Smith');
});

test('GET /jobs/:id returns the correct job', async () => {
  // Arrange: save two jobs, so returning the wrong one would be noticed
  const customer = await createCustomer();
  await Job.create({
    userId: OWNER_ID,
    customer: customer.id,
    description: 'Paint fence',
    address: '9 Oak Ave',
  });
  const job = await Job.create({
    userId: OWNER_ID,
    customer: customer.id,
    description: 'Fix leaky faucet',
    address: '123 Main St',
  });

  // Act: ask for one job by its id
  const response = await request(app)
    .get(`/jobs/${job.id}`)
    .set('Authorization', `Bearer ${createToken()}`);

  // Assert: it's the job we asked for, with its customer
  expect(response.status).toBe(200);
  expect(response.body._id).toBe(job.id);
  expect(response.body.description).toBe('Fix leaky faucet');
  expect(response.body.address).toBe('123 Main St');
  expect(response.body.customer.name).toBe('Pat Smith');
});

test('POST /jobs creates a job', async () => {
  // Arrange: save a customer and prepare the job to send
  const customer = await createCustomer();
  const newJob = {
    customer: customer.id,
    description: 'Fix leaky faucet',
    address: '123 Main St',
  };

  // Act: send the new job
  const response = await request(app)
    .post('/jobs')
    .set('Authorization', `Bearer ${createToken()}`)
    .send(newJob);

  // Assert: the reply matches what was sent, and the job has an id
  expect(response.status).toBe(201);
  expect(response.body.description).toBe(newJob.description);
  expect(response.body.customer).toBe(customer.id);
  expect(response.body._id).toBeDefined();
});

test('POST /jobs without a description returns 400', async () => {
  // Arrange: save a customer and prepare a job with no description
  const customer = await createCustomer();
  const incompleteJob = { customer: customer.id, address: '123 Main St' };

  // Act: send the incomplete job
  const response = await request(app)
    .post('/jobs')
    .set('Authorization', `Bearer ${createToken()}`)
    .send(incompleteJob);

  // Assert: the error names the missing field, and nothing was saved
  expect(response.status).toBe(400);
  expect(response.body.error).toBe('Description is required');
  expect(await Job.countDocuments()).toBe(0);
});
