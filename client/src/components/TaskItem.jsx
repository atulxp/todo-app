const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function TaskItem({ task, onToggle, onEdit, onDelete }) {
  const overdue = !task.completed && new Date(task.dueDate) < new Date();

  return (
    <li className={`task ${task.completed ? 'is-done' : ''}`}>
      <input
        type="checkbox"
        className="task-check"
        checked={task.completed}
        onChange={() => onToggle(task)}
        aria-label={task.completed ? `Reopen ${task.title}` : `Mark ${task.title} complete`}
      />
      <div className="task-body">
        <div className="task-head">
          <span className="task-title">{task.title}</span>
          <span className={`badge badge-${task.priority}`}>{task.priority}</span>
          {overdue && <span className="badge badge-overdue">overdue</span>}
        </div>
        {task.description && <p className="task-desc">{task.description}</p>}
        <span className={`task-due ${overdue ? 'text-danger' : ''}`}>Due {fmt.format(new Date(task.dueDate))}</span>
      </div>
      <div className="task-actions">
        <button className="btn btn-ghost btn-sm" onClick={() => onEdit(task)}>Edit</button>
        <button className="btn btn-ghost btn-sm text-danger" onClick={() => onDelete(task)}>Delete</button>
      </div>
    </li>
  );
}
