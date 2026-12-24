import bcrypt from 'bcryptjs';
import cors from 'cors';
import express from 'express';
import jwt from 'jsonwebtoken';
import morgan from 'morgan';
import { corsOptions } from './middleware/corsOptions.js';
import { requestTimer } from './middleware/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthLimiter } from './middleware/rateLimit.js';
import customersRouter from './routes/customers.js';
import jobsRouter from './routes/jobs.js';
import weatherRouter from './routes/weather.js';
import User from './models/User.js';
import { checkText } from './utils/checkText.js';
import { sendError } from './utils/sendError.js';
import { UPLOADS_DIR } from './utils/storeFile.js';

// Something, an @, something, a dot, something, with no spaces
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

// Returns the first problem with the signup details, or null if they're fine
function findSignupProblem({ email, password, name }) {
  const emailProblem = checkText(email, 'Email', 254);
  if (emailProblem) return emailProblem;
  if (!EMAIL_FORMAT.test(email.trim())) return 'Email must be a valid email address';
  if (password === undefined) return 'Password is required';
  if (typeof password !== 'string') return 'Password must be text';
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return checkText(name, 'Name', 200);
}

// Builds the app without starting it, so tests can import it.
// server.js connects to the database and starts listening.
const app = express();

app.use(morgan('dev'));
app.use(requestTimer);
// Before every route, so all answers (even errors) reach the frontend
app.use(cors(corsOptions));
app.use(express.json());

app.get('/api/hello', (req, res) => {
  res.json({ message: 'hello' });
});

// Create a user account
app.post('/signup', createAuthLimiter(), async (req, res) => {
  try {
    // Take only these fields, so a caller can't set their own role
    const { email, password, name } = req.body ?? {};
    const problem = findSignupProblem({ email, password, name });
    if (problem) return res.status(400).json({ error: problem });

    // Emails are stored trimmed and in lowercase, so look for that version
    if (await User.exists({ email: email.trim().toLowerCase() })) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    // The model hashes the password before saving
    const user = await User.create({ email, password, name });
    res.status(201).json({ id: user.id, email: user.email, name: user.name });
  } catch (err) {
    // Two signups at the same moment: the database's unique rule stops the second
    if (err.code === 11000) return res.status(409).json({ error: 'Email already registered.' });
    sendError(err, res);
  }
});

// Log in and get a token
app.post('/login', createAuthLimiter(), async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Emails are stored trimmed and in lowercase, so look for that version
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });

    // Same message as above, so a caller can't tell which part was wrong
    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) return res.status(401).json({ error: 'Invalid email or password.' });

    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    res.status(200).json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  } catch (err) {
    sendError(err, res);
  }
});

app.use('/customers', customersRouter);
app.use('/jobs', jobsRouter);
app.use('/api/weather', weatherRouter);

// Job photos. "nosniff" stops a browser from treating a file as anything but an image.
app.use('/uploads', express.static(UPLOADS_DIR, {
  setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff'),
}));

// Error handler: must stay after all routes
app.use(errorHandler);

export default app;
