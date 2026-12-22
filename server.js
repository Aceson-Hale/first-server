import express from 'express';
import morgan from 'morgan';
import { loadConfig, connectDB } from './config/db.js';
import { requestTimer } from './middleware/logger.js';
import { errorHandler } from './middleware/errorHandler.js';
import customersRouter from './routes/customers.js';
import jobsRouter from './routes/jobs.js';

const { port: PORT } = loadConfig();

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

connectDB();

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
