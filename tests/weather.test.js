import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../app.js';

// A made-up key and a pretend weather service, so no real request is sent
const FAKE_KEY = 'fake-weather-key';
const realFetch = global.fetch;
const realKey = process.env.OWM_KEY;
let logged;

beforeEach(() => {
  process.env.OWM_KEY = FAKE_KEY;
  global.fetch = jest.fn();
  logged = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  // The key must never reach the logs
  expect(JSON.stringify(logged.mock.calls)).not.toContain(FAKE_KEY);
  logged.mockRestore();
  global.fetch = realFetch;
  if (realKey === undefined) delete process.env.OWM_KEY;
  else process.env.OWM_KEY = realKey;
});

function answerWith(status, body = {}) {
  global.fetch.mockResolvedValue(new Response(JSON.stringify(body), { status }));
}

test.each(['/api/weather', '/api/weather?city=', '/api/weather?city=%20'])(
  '%s returns 400 without calling the weather service',
  async (path) => {
    const response = await request(app).get(path);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'city is required' });
    expect(global.fetch).not.toHaveBeenCalled();
  }
);

test('returns only the city, temperature and description', async () => {
  answerWith(200, {
    name: 'New York',
    main: { temp: 4.6, humidity: 80 },
    weather: [{ description: 'light rain', icon: '10d' }],
  });

  const response = await request(app).get('/api/weather').query({ city: 'New York&units=imperial' });

  expect(response.status).toBe(200);
  expect(response.body).toEqual({ city: 'New York', temp: 4.6, description: 'light rain' });
  // The city is encoded, so it can't add settings of its own to the address
  const url = new URL(global.fetch.mock.calls[0][0]);
  expect(url.searchParams.get('q')).toBe('New York&units=imperial');
  expect(url.searchParams.getAll('units')).toEqual(['metric']);
});

test.each([
  [404, 404, 'City not found'],
  [401, 502, 'Weather service unavailable'],
  [429, 502, 'Weather service unavailable'],
  [500, 502, 'Weather service unavailable'],
])('when the weather service answers %i, we answer %i', async (theirs, ours, message) => {
  answerWith(theirs, { message: 'their own message' });

  const response = await request(app).get('/api/weather?city=Provo');

  expect(response.status).toBe(ours);
  expect(response.body).toEqual({ error: message });
});

test('a network error returns 502 and never shows the key', async () => {
  global.fetch.mockRejectedValue(new TypeError(`Failed to reach https://example.com?appid=${FAKE_KEY}`));

  const response = await request(app).get('/api/weather?city=Provo');

  expect(response.status).toBe(502);
  expect(response.body).toEqual({ error: 'Weather service did not respond' });
});

test('the 11th request in a minute gets a 429', async () => {
  // The limit is off during tests, so turn it on for this one
  process.env.NODE_ENV = 'development';
  try {
    for (let i = 0; i < 10; i++) {
      expect((await request(app).get('/api/weather')).status).toBe(400);
    }
    const response = await request(app).get('/api/weather?city=Provo');

    expect(response.status).toBe(429);
    expect(response.body).toEqual({ error: 'Too many weather checks. Please try again in a minute.' });
    expect(global.fetch).not.toHaveBeenCalled();
  } finally {
    process.env.NODE_ENV = 'test';
  }
});
