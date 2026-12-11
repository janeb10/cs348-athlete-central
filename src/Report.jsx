import { useEffect, useState } from 'react';
import { api, formatTime } from './api';

const noFilters = {
  squad_id: '',
  event_id: '',
  perf_type: '',
  start_date: '',
  end_date: '',
};

const show = (value, fmt = (v) => v) => (value == null ? '—' : fmt(value));

export default function Report({ active }) {
  const [squads, setSquads] = useState([]);
  const [events, setEvents] = useState([]);
  const [filters, setFilters] = useState(noFilters);
  const [report, setReport] = useState({ rows: [], summary: null });
  const [error, setError] = useState('');

  // Dropdown options come from the database
  useEffect(() => {
    Promise.all([api('/api/squads'), api('/api/events')])
      .then(([s, e]) => {
        setSquads(s);
        setEvents(e);
      })
      .catch((err) => setError(err.message));
  }, []);

  // Re-run the report whenever filters change or the tab is opened
  useEffect(() => {
    if (!active) return;
    let cancelled = false;

    const params = Object.entries(filters).filter(([, value]) => value !== '');
    const qs = new URLSearchParams(params).toString();

    api(`/api/report?${qs}`)
      .then((data) => {
        if (!cancelled) {
          setReport(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [active, filters]);

  function update(field) {
    return (e) => setFilters({ ...filters, [field]: e.target.value });
  }

  const { rows, summary } = report;

  return (
    <>
      <div className="card">
        <h2>Filters</h2>
        <div className="grid">
          <label>
            Squad
            <select value={filters.squad_id} onChange={update('squad_id')}>
              <option value="">All squads</option>
              {squads.map((s) => (
                <option key={s.squad_id} value={s.squad_id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Event
            <select value={filters.event_id} onChange={update('event_id')}>
              <option value="">All events</option>
              {events.map((ev) => (
                <option key={ev.event_id} value={ev.event_id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Type
            <select value={filters.perf_type} onChange={update('perf_type')}>
              <option value="">All types</option>
              <option value="training">Training</option>
              <option value="competition">Competition</option>
            </select>
          </label>

          <label>
            From
            <input type="date" value={filters.start_date} onChange={update('start_date')} />
          </label>

          <label>
            To
            <input type="date" value={filters.end_date} onChange={update('end_date')} />
          </label>
        </div>
        <div className="actions">
          <button type="button" onClick={() => setFilters(noFilters)}>
            Clear filters
          </button>
        </div>
        {error && <p className="message">{error}</p>}
      </div>

      <div className="card">
        <h2>Summary</h2>
        <div className="stats">
          <div className="stat">
            <span>Results</span>
            <strong>{show(summary?.results)}</strong>
          </div>
          <div className="stat">
            <span>Best split /500m</span>
            <strong>{show(summary?.best_split, formatTime)}</strong>
          </div>
          <div className="stat">
            <span>Avg split /500m</span>
            <strong>{show(summary?.avg_split, formatTime)}</strong>
          </div>
          <div className="stat">
            <span>Avg W/kg</span>
            <strong>{show(summary?.avg_watts_per_kg)}</strong>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Results ranked by W/kg</h2>
        {rows.length === 0 ? (
          <p>No results match these filters.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Athlete</th>
                <th>Squad</th>
                <th>Event</th>
                <th>Date</th>
                <th>Type</th>
                <th>Time</th>
                <th>Split /500m</th>
                <th>Watts</th>
                <th>W/kg</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.performance_id}>
                  <td>{i + 1}</td>
                  <td>{r.athlete}</td>
                  <td>{r.squad}</td>
                  <td>{r.event}</td>
                  <td>{r.perf_date}</td>
                  <td>{r.perf_type}</td>
                  <td>{formatTime(r.time_seconds)}</td>
                  <td>{formatTime(r.split_500m)}</td>
                  <td>{r.watts}</td>
                  <td>{r.watts_per_kg.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
