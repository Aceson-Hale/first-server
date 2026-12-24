import express from 'express';
import { createWeatherLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather';
const TIMEOUT_MS = 5000;

// Get the current weather for a city: GET /api/weather?city=Provo
router.get('/', createWeatherLimiter(), async (req, res) => {
  const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  if (!city) return res.status(400).json({ error: 'city is required' });

  // Give up if the weather service takes too long
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const url = `${WEATHER_URL}?q=${encodeURIComponent(city)}&appid=${process.env.OWM_KEY}&units=metric`;
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      if (response.status === 404) return res.status(404).json({ error: 'City not found' });
      // Never pass on their 401: the frontend would think the user's login expired
      console.error(`Weather service answered ${response.status}`);
      return res.status(502).json({ error: 'Weather service unavailable' });
    }

    const data = await response.json();
    res.json({ city: data.name, temp: data.main.temp, description: data.weather[0].description });
  } catch (err) {
    // Log only the error's name, because its message can contain the URL and key
    console.error(`Weather request failed: ${err.name}`);
    res.status(502).json({ error: 'Weather service did not respond' });
  } finally {
    clearTimeout(timer);
  }
});

export default router;
