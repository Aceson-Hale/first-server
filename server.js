import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';

const app = express();
const PORT = process.env.PORT ?? 4000;

function requestTimer(req, res, next) {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
}

app.use(morgan('dev'));
app.use(requestTimer);
app.use(express.json());

let tasks = [
  { id: 1, title: 'Learn Express', done: false },
  { id: 2, title: 'Build a CRUD API', done: false },
  { id: 3, title: 'Drink coffee', done: true },
];

app.get('/api/hello', (req, res) => {
  res.json({ message: 'hello' });
});

// List all tasks
app.get('/tasks', (req, res) => {
  res.json(tasks);
});

// Get one task by id
app.get('/tasks/:id', (req, res) => {
  const task = tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.status(200).json(task);
});

// Create a task
app.post('/tasks', (req, res) => {
  const { title, done = false } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }
  const newTask = { id: Date.now(), title, done };
  tasks.push(newTask);
  res.status(201).json(newTask);
});

// Update a task by id
app.put('/tasks/:id', (req, res) => {
  const task = tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const { title, done } = req.body;
  if (title !== undefined) task.title = title;
  if (done !== undefined) task.done = done;
  res.json(task);
});

// Delete a task by id
app.delete('/tasks/:id', (req, res) => {
  const task = tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  tasks = tasks.filter((t) => t.id !== task.id);
  res.json(task);
});

// Error handler: must stay after all routes
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON' });
  }
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
