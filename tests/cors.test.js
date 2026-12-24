import request from 'supertest';
import app from '../app.js';

// These requests never reach the database, so no test database is needed
const FRONTEND = 'http://localhost:3000';
const originalClientUrl = process.env.CLIENT_URL;

beforeEach(() => {
  delete process.env.CLIENT_URL;
});

afterAll(() => {
  if (originalClientUrl !== undefined) process.env.CLIENT_URL = originalClientUrl;
});

test('only the frontend is allowed, and never "*"', async () => {
  const response = await request(app).get('/api/hello').set('Origin', 'http://evil.example');

  // The browser compares this with the page's address, so evil.example is blocked
  expect(response.headers['access-control-allow-origin']).toBe(FRONTEND);
});

test('CLIENT_URL changes which website is allowed', async () => {
  process.env.CLIENT_URL = 'https://fixlist.example';

  const response = await request(app).get('/api/hello');

  expect(response.headers['access-control-allow-origin']).toBe('https://fixlist.example');
});

test('the browser may send the Authorization header to /jobs', async () => {
  const response = await request(app)
    .options('/jobs')
    .set('Origin', FRONTEND)
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'authorization,content-type');

  expect(response.status).toBe(204);
  expect(response.headers['access-control-allow-headers']).toBe('authorization,content-type');
});

test('GET /jobs is still locked, and the frontend can read the 401', async () => {
  const response = await request(app).get('/jobs').set('Origin', FRONTEND);

  expect(response.status).toBe(401);
  expect(response.headers['access-control-allow-origin']).toBe(FRONTEND);
});
