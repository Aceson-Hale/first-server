import express from 'express';
import morgan from 'morgan';
import { requestTimer } from './middleware/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import customersRouter from './routes/customers.js';
import jobsRouter from './routes/jobs.js';

// Builds the app without starting it, so tests can import it.
// server.js connects to the database and starts listening.
const app = express();

app.use(morgan('dev'));
app.use(requestTimer);
app.use(express.json());

app.get('/api/hello', (req, res) => {
  res.json({ message: 'hello' });
});

app.use('/customers', customersRouter);
app.use('/jobs', jobsRouter);

// Error handler: must stay after all routes
app.use(errorHandler);

export default app;
