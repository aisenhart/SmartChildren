import express from 'express';
import 'dotenv/config';
import { pool } from './db.js';
import controller from './controller.js';

const app = express();
const port = process.env.PORT;

app.use(express.json());

app.get('/api/health', async (_req, res) => {
  const [rows] = await pool.query('SELECT COUNT(*) AS children FROM CHILD');
  res.json(rows[0]);
});

app.use('/api', controller);

app.use((err, _req, res, _next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});
