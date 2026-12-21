import express from 'express';

const router = express.Router();

let tasks = [
  { id: 1, title: 'Learn Express', done: false },
  { id: 2, title: 'Build a CRUD API', done: false },
  { id: 3, title: 'Drink coffee', done: true },
];

// List all tasks
router.get('/', (req, res) => {
  res.json(tasks);
});

// Get one task by id
router.get('/:id', (req, res) => {
  const task = tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  res.status(200).json(task);
});

// Create a task
router.post('/', (req, res) => {
  const { title, done = false } = req.body ?? {};
  if (typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'Title is required' });
  }
  const newTask = { id: Date.now(), title, done };
  tasks.push(newTask);
  res.status(201).json(newTask);
});

// Update a task by id
router.put('/:id', (req, res) => {
  const task = tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  const { title, done } = req.body ?? {};
  if (title === undefined && done === undefined) {
    return res.status(400).json({ error: 'Provide title or done to update' });
  }
  if (title !== undefined) task.title = title;
  if (done !== undefined) task.done = done;
  res.json(task);
});

// Delete a task by id
router.delete('/:id', (req, res) => {
  const task = tasks.find((t) => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: 'Task not found' });
  tasks = tasks.filter((t) => t.id !== task.id);
  res.json(task);
});

export default router;
