import { useState } from 'react';
import { api } from '../api.js';

// Convert an ISO date to the value format used by <input type="datetime-local">.
const toLocalInput = (iso) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

const defaultDue = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return toLocalInput(d);
};

export default function TaskForm({ task, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    priority: task?.priority || 'medium',
    dueDate: task ? toLocalInput(task.dueDate) : defaultDue(),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = { ...form, dueDate: new Date(form.dueDate).toISOString() };
      if (task) await api(`/tasks/${task._id}`, { method: 'PUT', body });
      else await api('/tasks', { method: 'POST', body });
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="card modal" onSubmit={submit} role="dialog" aria-modal="true" aria-label={task ? 'Edit task' : 'New task'}>
        <h2>{task ? 'Edit task' : 'New task'}</h2>
        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <label>Title
          <input value={form.title} onChange={set('title')} required maxLength={120} autoFocus />
        </label>
        <label>Description
          <textarea value={form.description} onChange={set('description')} rows={3} maxLength={1000} />
        </label>
        <div className="row">
          <label>Priority
            <select value={form.priority} onChange={set('priority')}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>Due date and time
            <input type="datetime-local" value={form.dueDate} onChange={set('dueDate')} required />
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : task ? 'Save changes' : 'Add task'}</button>
        </div>
      </form>
    </div>
  );
}
