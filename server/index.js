import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.use(express.json());

// --- Dropdown data (built from the DB, never hardcoded) ---

app.get('/api/squads', async (req, res) => {
  const [rows] = await pool.execute(
    'SELECT squad_id, name FROM squads ORDER BY name'
  );
  res.json(rows);
});

app.get('/api/events', async (req, res) => {
  const [rows] = await pool.execute(
    'SELECT event_id, name, distance_m FROM events ORDER BY distance_m'
  );
  res.json(rows);
});

app.get('/api/athletes', async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT a.athlete_id,
            CONCAT(a.first_name, ' ', a.last_name) AS name,
            s.name AS squad
       FROM athletes a
       JOIN squads s ON a.squad_id = s.squad_id
      ORDER BY a.last_name, a.first_name`
  );
  res.json(rows);
});

// --- Requirement 1: insert / update / delete performances ---

app.get('/api/performances', async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT p.performance_id, p.athlete_id, p.event_id, p.perf_date,
            p.time_seconds, p.perf_type, p.notes,
            CONCAT(a.first_name, ' ', a.last_name) AS athlete,
            e.name AS event
       FROM performances p
       JOIN athletes a ON p.athlete_id = a.athlete_id
       JOIN events   e ON p.event_id   = e.event_id
      ORDER BY p.perf_date DESC, p.performance_id DESC`
  );
  res.json(rows);
});

// Validate the request body before it ever reaches SQL
function parsePerformance(b) {
  const athleteId = Number(b.athlete_id);
  const eventId = Number(b.event_id);
  const time = Number(b.time_seconds);

  if (!Number.isInteger(athleteId) || athleteId <= 0) return { error: 'Pick an athlete' };
  if (!Number.isInteger(eventId) || eventId <= 0) return { error: 'Pick an event' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.perf_date ?? '')) return { error: 'Date must be YYYY-MM-DD' };
  if (!(time > 0)) return { error: 'Time must be a positive number of seconds' };
  if (!['training', 'competition'].includes(b.perf_type)) return { error: 'Type must be training or competition' };

  const notes = b.notes ? String(b.notes).slice(0, 255) : null;
  return { values: [athleteId, eventId, b.perf_date, time, b.perf_type, notes] };
}

app.post('/api/performances', async (req, res) => {
  const { error, values } = parsePerformance(req.body);
  if (error) return res.status(400).json({ error });

  const [result] = await pool.execute(
    `INSERT INTO performances
       (athlete_id, event_id, perf_date, time_seconds, perf_type, notes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    values
  );
  res.status(201).json({ performance_id: result.insertId });
});

app.put('/api/performances/:id', async (req, res) => {
  const { error, values } = parsePerformance(req.body);
  if (error) return res.status(400).json({ error });

  const [result] = await pool.execute(
    `UPDATE performances
        SET athlete_id = ?, event_id = ?, perf_date = ?,
            time_seconds = ?, perf_type = ?, notes = ?
      WHERE performance_id = ?`,
    [...values, Number(req.params.id)]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

app.delete('/api/performances/:id', async (req, res) => {
  const [result] = await pool.execute(
    'DELETE FROM performances WHERE performance_id = ?',
    [Number(req.params.id)]
  );
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ ok: true });
});

// --- Requirement 2: filtered report + summary stats ---
// Optional filters: squad_id, event_id, perf_type, start_date, end_date

// Validate every filter and turn it into a fixed SQL condition + a ? parameter
function parseReportFilters(q) {
  const where = [];
  const params = [];
  const isId = (v) => Number.isInteger(Number(v)) && Number(v) > 0;
  const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);

  if (q.squad_id) {
    if (!isId(q.squad_id)) return { error: 'Invalid squad' };
    where.push('a.squad_id = ?');
    params.push(Number(q.squad_id));
  }
  if (q.event_id) {
    if (!isId(q.event_id)) return { error: 'Invalid event' };
    where.push('p.event_id = ?');
    params.push(Number(q.event_id));
  }
  if (q.perf_type) {
    if (!['training', 'competition'].includes(q.perf_type)) return { error: 'Invalid type' };
    where.push('p.perf_type = ?');
    params.push(q.perf_type);
  }
  if (q.start_date) {
    if (!isDate(q.start_date)) return { error: 'Invalid start date' };
    where.push('p.perf_date >= ?');
    params.push(q.start_date);
  }
  if (q.end_date) {
    if (!isDate(q.end_date)) return { error: 'Invalid end date' };
    where.push('p.perf_date <= ?');
    params.push(q.end_date);
  }
  return { where, params };
}

app.get('/api/report', async (req, res) => {
  const { error, where, params } = parseReportFilters(req.query);
  if (error) return res.status(400).json({ error });

  // Only fixed SQL text is concatenated; every user value goes through a ? placeholder
  const from = `
    FROM performances p
    JOIN athletes a ON p.athlete_id = a.athlete_id
    JOIN squads   s ON a.squad_id   = s.squad_id
    JOIN events   e ON p.event_id   = e.event_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;

  // Both report queries run in ONE read-only transaction on ONE connection.
  // REPEATABLE READ + a consistent snapshot means the rows and the summary
  // see the exact same data, even if a coach saves an edit in between.
  const conn = await pool.getConnection();
  try {
    await conn.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await conn.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');

    // Split = time per 500m. Watts uses the Concept2 formula: 2.80 / (sec per meter)^3
    const [rows] = await conn.execute(
      `SELECT p.performance_id,
              CONCAT(a.first_name, ' ', a.last_name) AS athlete,
              s.name AS squad,
              e.name AS event,
              p.perf_date,
              p.perf_type,
              p.time_seconds,
              ROUND(p.time_seconds / (e.distance_m / 500), 1)              AS split_500m,
              ROUND(2.80 / POW(p.time_seconds / e.distance_m, 3), 0)       AS watts,
              ROUND(2.80 / POW(p.time_seconds / e.distance_m, 3) / a.weight_kg, 2) AS watts_per_kg
       ${from}
       ORDER BY watts_per_kg DESC`,
      params
    );

    const [[summary]] = await conn.execute(
      `SELECT COUNT(*) AS results,
              ROUND(MIN(p.time_seconds / (e.distance_m / 500)), 1) AS best_split,
              ROUND(AVG(p.time_seconds / (e.distance_m / 500)), 1) AS avg_split,
              ROUND(AVG(2.80 / POW(p.time_seconds / e.distance_m, 3) / a.weight_kg), 2) AS avg_watts_per_kg
       ${from}`,
      params
    );

    await conn.commit();
    res.json({ rows, summary });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release(); // always give the connection back to the pool
  }
});

// --- Error handler: turns DB constraint errors into readable messages ---

app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ error: 'That athlete or event does not exist' });
  }
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({ error: err.sqlMessage });
  }
  res.status(500).json({ error: 'Server error' });
});

// In production, Express also serves the built React app (npm run build -> dist/)
app.use(express.static(path.join(__dirname, '..', 'dist')));

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));