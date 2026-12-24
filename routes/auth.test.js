import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';
import Customer from '../models/Customer.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { connectTestDatabase, clearTestDatabase, closeTestDatabase } from '../tests/testDatabase.js';

// The first run may need time to download the temporary database
beforeAll(connectTestDatabase, 120000);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

// A made-up secret, so the tests never need the real one
process.env.JWT_SECRET = 'test-only-secret';

const PASSWORD = 'practice-pass-1';

function signUp(email) {
  return request(app).post('/signup').send({ email, password: PASSWORD, name: 'Test User' });
}

function logIn(email, password = PASSWORD) {
  return request(app).post('/login').send({ email, password });
}

test('POST /signup stores a bcrypt hash, not the password', async () => {
  const response = await signUp('a@example.com');
  expect(response.status).toBe(201);

  const user = await User.findOne({ email: 'a@example.com' });
  expect(user.password).not.toBe(PASSWORD);
  expect(user.password).toMatch(/^\$2[aby]\$/);
  expect(await bcrypt.compare(PASSWORD, user.password)).toBe(true);
});

test('POST /login with the correct password returns 200 and a token', async () => {
  const signup = await signUp('a@example.com');

  const response = await logIn('a@example.com');

  expect(response.status).toBe(200);
  const payload = jwt.verify(response.body.token, process.env.JWT_SECRET);
  expect(payload.sub).toBe(signup.body.id);
});

test('POST /login with a wrong password returns 401 and no token', async () => {
  await signUp('a@example.com');

  const response = await logIn('a@example.com', 'wrong-password');

  expect(response.status).toBe(401);
  expect(response.body).toEqual({ error: 'Invalid email or password.' });
});

test('GET /jobs without a token returns 401', async () => {
  const response = await request(app).get('/jobs');

  expect(response.status).toBe(401);
  expect(response.body).toEqual({ error: 'Authentication required' });
});

test("DELETE /jobs/:id returns 403 for another user's job, and the job still exists", async () => {
  // Arrange: users A and B both log in, and A creates a job
  const userA = await signUp('a@example.com');
  await signUp('b@example.com');
  const loginA = await logIn('a@example.com');
  const loginB = await logIn('b@example.com');
  const customer = await Customer.create({ userId: userA.body.id, name: 'Pat Smith', phone: '555-123-4567' });
  const created = await request(app)
    .post('/jobs')
    .set('Authorization', `Bearer ${loginA.body.token}`)
    .send({ customer: customer.id, description: 'Fix leaky faucet', address: '123 Main St' });
  expect(created.status).toBe(201);
  expect(created.body.userId).toBe(userA.body.id);

  // Act: B tries to delete A's job
  const response = await request(app)
    .delete(`/jobs/${created.body._id}`)
    .set('Authorization', `Bearer ${loginB.body.token}`);

  // Assert: B is refused, and the job is still in the database
  expect(response.status).toBe(403);
  expect(await Job.findById(created.body._id)).not.toBeNull();
});
