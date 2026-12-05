import express from 'express';
import 'dotenv/config';
import { pool } from './db.js';
import routes from './routes/index.js';

const app = express();
const port = Number(process.env.PORT || 5100);

app.use(express.json());

app.get('/api/health', async (_req, res) => {
  const [rows] = await pool.query('SELECT COUNT(*) AS children FROM CHILD');
  res.json(rows[0]);
});

app.use('/api', routes);

app.use((err, _req, res, _next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});

app.listen(port, '127.0.0.1', (error) => {
  if (error) throw error;
  console.log(`Server is running on http://127.0.0.1:${port}`);
});
