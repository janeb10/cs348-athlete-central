import { useEffect, useState } from 'react';
import { api, formatTime, parseTime } from './api';

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

const emptyForm = () => ({
  athlete_id: '',
  event_id: '',
  perf_date: today(),
  time: '',
  perf_type: 'training',
  notes: '',
});

export default function Performances() {
  const [athletes, setAthletes] = useState([]);
  const [events, setEvents] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  // Load dropdown options + the results table from the database
  useEffect(() => {
    Promise.all([
      api('/api/athletes'),
      api('/api/events'),
      api('/api/performances'),
    ])
      .then(([a, e, r]) => {
        setAthletes(a);
        setEvents(e);
        setRows(r);
      })
      .catch((err) => setMessage(err.message));
  }, []);

  async function loadRows() {
    setRows(await api('/api/performances'));
  }

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const time_seconds = parseTime(form.time);
    if (!(time_seconds > 0)) {
      setMessage('Enter time as m:ss.s (e.g. 6:17.9)');
      return;
    }

    const body = JSON.stringify({
      athlete_id: form.athlete_id,
      event_id: form.event_id,
      perf_date: form.perf_date,
      time_seconds,
      perf_type: form.perf_type,
      notes: form.notes,
    });

    try {
      if (editingId) {
        await api(`/api/performances/${editingId}`, { method: 'PUT', body });
        setMessage(`Result #${editingId} updated`);
      } else {
        const { performance_id } = await api('/api/performances', { method: 'POST', body });
        setMessage(`Result #${performance_id} added`);
      }
      setForm(emptyForm());
      setEditingId(null);
      await loadRows();
    } catch (err) {
      setMessage(err.message);
    }
  }

  function startEdit(r) {
    setEditingId(r.performance_id);
    setForm({
      athlete_id: String(r.athlete_id),
      event_id: String(r.event_id),
      perf_date: r.perf_date,
      time: formatTime(r.time_seconds),
      perf_type: r.perf_type,
      notes: r.notes ?? '',
    });
    setMessage(`Editing result #${r.performance_id}`);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setMessage('');
  }

  async function handleDelete(r) {
    if (!window.confirm(`Delete ${r.athlete}'s ${r.event} on ${r.perf_date}?`)) return;
    try {
      await api(`/api/performances/${r.performance_id}`, { method: 'DELETE' });
      if (editingId === r.performance_id) cancelEdit();
      setMessage(`Result #${r.performance_id} deleted`);
      await loadRows();
    } catch (err) {
      setMessage(err.message);
    }
  }

  return (
    <>
      <div className="card">
        <h2>{editingId ? `Edit result #${editingId}` : 'Add a result'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="grid">
            <label>
              Athlete
              <select value={form.athlete_id} onChange={update('athlete_id')} required>
                <option value="">Select athlete…</option>
                {athletes.map((a) => (
                  <option key={a.athlete_id} value={a.athlete_id}>
                    {a.name} ({a.squad})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Event
              <select value={form.event_id} onChange={update('event_id')} required>
                <option value="">Select event…</option>
                {events.map((ev) => (
                  <option key={ev.event_id} value={ev.event_id}>
                    {ev.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date
              <input type="date" value={form.perf_date} onChange={update('perf_date')} required />
            </label>

            <label>
              Time (m:ss.s)
              <input value={form.time} onChange={update('time')} placeholder="6:17.9" required />
            </label>

            <label>
              Type
              <select value={form.perf_type} onChange={update('perf_type')}>
                <option value="training">Training</option>
                <option value="competition">Competition</option>
              </select>
            </label>

            <label>
              Notes
              <input value={form.notes} onChange={update('notes')} maxLength={255} />
            </label>
          </div>

          <div className="actions">
            <button type="submit" className="primary">
              {editingId ? 'Save changes' : 'Add result'}
            </button>
            {editingId && (
              <button type="button" onClick={cancelEdit}>
                Cancel
              </button>
            )}
          </div>
        </form>
        {message && <p className="message">{message}</p>}
      </div>

      <div className="card">
        <h2>All results ({rows.length})</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Athlete</th>
              <th>Event</th>
              <th>Time</th>
              <th>Type</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.performance_id} className={r.performance_id === editingId ? 'editing' : ''}>
                <td>{r.performance_id}</td>
                <td>{r.perf_date}</td>
                <td>{r.athlete}</td>
                <td>{r.event}</td>
                <td>{formatTime(r.time_seconds)}</td>
                <td>{r.perf_type}</td>
                <td className="row-actions">
                  <button onClick={() => startEdit(r)}>Edit</button>
                  <button className="danger" onClick={() => handleDelete(r)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
