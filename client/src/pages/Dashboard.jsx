import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import TaskForm from '../components/TaskForm.jsx';
import TaskItem from '../components/TaskItem.jsx';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
];

const EMPTY_TEXT = {
  all: 'No tasks yet. Add your first task to get started.',
  pending: 'Nothing pending. You are all caught up.',
  upcoming: 'No upcoming tasks.',
  overdue: 'No overdue tasks.',
  completed: 'No completed tasks yet.',
};

export default function Dashboard() {
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('');
  const [sort, setSort] = useState('due');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [tasks, setTasks] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null = closed, {} = new task, task = edit

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ status, sort });
      if (priority) params.set('priority', priority);
      if (search) params.set('search', search);
      const [list, summary] = await Promise.all([api(`/tasks?${params}`), api('/tasks/summary')]);
      setTasks(list);
      setCounts(summary);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [status, priority, search, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn) => {
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggle = (task) => act(() => api(`/tasks/${task._id}/toggle`, { method: 'PATCH' }));
  const remove = (task) => {
    if (window.confirm(`Delete "${task.title}"? This cannot be undone.`)) act(() => api(`/tasks/${task._id}`, { method: 'DELETE' }));
  };

  const filtered = priority || search;

  return (
    <main className="container">
      <div className="page-head">
        <h1>My tasks</h1>
        <button className="btn btn-primary" onClick={() => setEditing({})}>+ New task</button>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={status === t.key}
            className={`tab ${status === t.key ? 'active' : ''}`}
            onClick={() => setStatus(t.key)}
          >
            {t.label} <span className="count">{counts[t.key] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search tasks"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          aria-label="Search tasks"
        />
        <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort tasks">
          <option value="due">Sort by due date</option>
          <option value="newest">Sort by newest</option>
        </select>
      </div>

      {error && <div className="alert alert-error" role="alert">{error}</div>}

      {loading ? (
        <p className="center-note">Loading tasks…</p>
      ) : tasks.length === 0 ? (
        <div className="card empty">{filtered ? 'No tasks match your search or filters.' : EMPTY_TEXT[status]}</div>
      ) : (
        <ul className="task-list">
          {tasks.map((t) => (
            <TaskItem key={t._id} task={t} onToggle={toggle} onEdit={setEditing} onDelete={remove} />
          ))}
        </ul>
      )}

      {editing && (
        <TaskForm
          task={editing._id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
    </main>
  );
}
