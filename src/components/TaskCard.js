import Link from 'next/link';

export default function TaskCard({ task }) {
  const recordingCount = task.recordings?.length || 0;
  const skillCount = task.skills?.length || 0;
  const tags = task.tags || [];

  return (
    <Link href={`/tasks/${task.id}`} className="task-card glass-card">
      <div className="task-card-header">
        <h3 className="task-card-title">{task.title}</h3>
        <span className={`task-status-dot status-${task.status}`} />
      </div>

      {task.description && (
        <p className="task-card-desc">{task.description}</p>
      )}

      <div className="task-card-meta">
        <span className="task-meta-item">
          <RecordingIcon />
          {recordingCount} recording{recordingCount !== 1 ? 's' : ''}
        </span>
        <span className="task-meta-item">
          <SkillIcon />
          {skillCount} skill{skillCount !== 1 ? 's' : ''}
        </span>
      </div>

      {tags.length > 0 && (
        <div className="task-card-tags">
          {tags.map((tag) => (
            <span key={tag} className="task-tag">{tag}</span>
          ))}
        </div>
      )}

      <div className="task-card-date">
        {new Date(task.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}
      </div>
    </Link>
  );
}

function RecordingIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="2.5" fill="currentColor" />
    </svg>
  );
}

function SkillIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4 2l8 6-8 6V2z" fill="currentColor" opacity="0.3" />
    </svg>
  );
}
