import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../app.js';
import Job from '../models/Job.js';
import { UPLOADS_DIR } from '../utils/storeFile.js';
import { connectTestDatabase, clearTestDatabase, closeTestDatabase } from './testDatabase.js';

// A made-up secret, so the tests never need the real one
process.env.JWT_SECRET = 'test-only-secret';

const OWNER_ID = new mongoose.Types.ObjectId().toString();
const OTHER_ID = new mongoose.Types.ObjectId().toString();
const WRONG_TYPE = 'Only PNG, JPG, and WEBP images are allowed';

// A real 1x1 pixel PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

let job;
let savedUrls;

// The first run may need time to download the temporary database
beforeAll(connectTestDatabase, 120000);

beforeEach(async () => {
  savedUrls = [];
  job = await Job.create({
    userId: OWNER_ID,
    customer: new mongoose.Types.ObjectId(),
    description: 'Fix sink',
    address: '1 Main St',
  });
});

// Delete only the files these tests saved, never the real photos
afterEach(async () => {
  await Promise.all(savedUrls.map((url) => rm(path.join(UPLOADS_DIR, path.basename(url)))));
  await clearTestDatabase();
});

afterAll(closeTestDatabase);

function postImage(userId = OWNER_ID, jobId = job.id) {
  const token = jwt.sign({ sub: userId, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return request(app).post(`/jobs/${jobId}/image`).set('Authorization', `Bearer ${token}`);
}

async function expectRefused(response, status, error) {
  expect(response.status).toBe(status);
  expect(response.body).toEqual({ error });
  expect((await Job.findById(job.id)).imageUrl).toBeUndefined();
}

test('a valid image is saved under a random name, and the job gets its URL', async () => {
  const response = await postImage().attach('image', PNG, { filename: '../../evil.png', contentType: 'image/png' });
  if (response.body.imageUrl) savedUrls.push(response.body.imageUrl);

  expect(response.status).toBe(200);
  expect(response.body._id).toBe(job.id);
  expect(response.body.imageUrl).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
  expect((await Job.findById(job.id)).imageUrl).toBe(response.body.imageUrl);

  const saved = await readFile(path.join(UPLOADS_DIR, path.basename(response.body.imageUrl)));
  expect(saved.equals(PNG)).toBe(true);
  const served = await request(app).get(response.body.imageUrl);
  expect(served.status).toBe(200);
  expect(served.headers['content-type']).toBe('image/png');
});

test('no file returns 400', async () => {
  await expectRefused(await postImage(), 400, 'No file was sent');
});

test('a file over 5 MB returns 400', async () => {
  const tooLarge = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
  const response = await postImage().attach('image', tooLarge, { filename: 'big.png', contentType: 'image/png' });
  await expectRefused(response, 400, 'File too large, max 5 MB');
});

test('a PDF returns 400', async () => {
  const response = await postImage().attach('image', Buffer.from('%PDF-1.7'), { filename: 'a.pdf', contentType: 'application/pdf' });
  await expectRefused(response, 400, WRONG_TYPE);
});

test('a PDF pretending to be a PNG returns 400', async () => {
  const response = await postImage().attach('image', Buffer.from('%PDF-1.7'), { filename: 'a.png', contentType: 'image/png' });
  await expectRefused(response, 400, WRONG_TYPE);
});

test('the wrong field name returns 400', async () => {
  const response = await postImage().attach('photo', PNG, { filename: 'a.png', contentType: 'image/png' });
  await expectRefused(response, 400, 'Send one file, in a field named "image"');
});

test('no token returns 401', async () => {
  const response = await request(app)
    .post(`/jobs/${job.id}/image`)
    .attach('image', PNG, { filename: 'a.png', contentType: 'image/png' });
  await expectRefused(response, 401, 'Authentication required');
});

test("another user's job returns 403", async () => {
  const response = await postImage(OTHER_ID).attach('image', PNG, { filename: 'a.png', contentType: 'image/png' });
  await expectRefused(response, 403, 'You do not have access to this job');
});

test('a job that does not exist returns 404', async () => {
  const missingId = new mongoose.Types.ObjectId().toString();
  const response = await postImage(OWNER_ID, missingId).attach('image', PNG, { filename: 'a.png', contentType: 'image/png' });
  await expectRefused(response, 404, 'Not found');
});
