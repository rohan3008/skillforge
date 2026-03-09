'use client';

import { useState, useEffect, useCallback } from 'react';
import TaskCard from '@/components/TaskCard';
import SimilarityMatcher from '@/components/SimilarityMatcher';

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagInput, setTagInput] = useState('');

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch('/api/tasks');
      if (res.ok) {
        const json = await res.json();
        setTasks(json.data || json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!title.trim() || creating) return;

    setCreating(true);
    try {
      const tags = tagInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, tags: tags.length ? tags : null }),
      });

      if (res.ok) {
        setTitle('');
        setDescription('');
        setTagInput('');
        setShowCreate(false);
        fetchTasks();
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Tasks</h1>
            <p>Create tasks and record your coding sessions</p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setShowCreate(!showCreate)}
          >
            {showCreate ? 'Cancel' : '+ New Task'}
          </button>
        </div>
      </div>

      {/* Create Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="create-task-form glass-card animate-fade-in">
          <div className="form-group">
            <label className="form-label">Task Title</label>
            <input
              type="text"
              className="input"
              placeholder="e.g., Set up authentication with NextAuth"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description (optional)</label>
            <textarea
              className="input"
              placeholder="What are you trying to accomplish?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Tags (comma-separated, optional)</label>
            <input
              type="text"
              className="input"
              placeholder="e.g., auth, nextjs, react"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
            />
          </div>
          {/* Similarity Check */}
          <SimilarityMatcher
            taskDescription={`${title} ${description}`.trim()}
            onAdapt={(result) => {
              setShowCreate(false);
              fetchTasks();
            }}
          />

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={!title.trim() || creating}>
              {creating ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      )}

      {/* Task List */}
      {loading ? (
        <div className="task-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton task-skeleton" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <div className="empty-icon">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.3">
                <rect x="8" y="6" width="32" height="36" rx="3" />
                <path d="M16 16h16M16 24h12M16 32h8" />
              </svg>
            </div>
            <h3>No tasks yet</h3>
            <p>Create your first task to start recording and generating skills.</p>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
              Create First Task
            </button>
          </div>
        </div>
      ) : (
        <div className="task-grid">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}
