import app from './app.js';
import { loadConfig, connectDB } from './config/db.js';

const { port: PORT } = loadConfig();

connectDB();

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
