'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import ScreenRecorder from '@/components/ScreenRecorder';
import FileUploader from '@/components/FileUploader';
import VideoPlayer from '@/components/VideoPlayer';
import AnalysisProgress from '@/components/AnalysisProgress';

const INPUT_TYPE_LABELS = {
  video: 'Recording',
  image: 'Screenshot',
  pdf: 'PDF',
  code: 'Code',
  chat: 'Chat',
};

export default function TaskDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [selectedRecording, setSelectedRecording] = useState(null);
  const [inputTab, setInputTab] = useState('record');

  const fetchTask = useCallback(async () => {
    try {
      const res = await fetch(`/api/tasks/${id}`);
      if (res.ok) {
        const data = await res.json();
        setTask(data);
        setEditTitle(data.title);
        setEditDescription(data.description || '');
      } else if (res.status === 404) {
        router.push('/tasks');
      }
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  async function handleUpdate(e) {
    e.preventDefault();
    const res = await fetch(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: editTitle, description: editDescription }),
    });
    if (res.ok) {
      const updated = await res.json();
      setTask((prev) => ({ ...prev, ...updated }));
      setEditing(false);
    }
  }

  async function handleDelete() {
    if (!confirm('Delete this task and all its recordings?')) return;
    setDeleting(true);
    const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/tasks');
    }
    setDeleting(false);
  }

  if (loading) {
    return (
      <div>
        <div className="skeleton" style={{ height: 32, width: 200, marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 18, width: 400, marginBottom: 32 }} />
        <div className="skeleton" style={{ height: 200, marginBottom: 16 }} />
      </div>
    );
  }

  if (!task) return null;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="breadcrumb">
        <Link href="/tasks" className="breadcrumb-link">Tasks</Link>
        <span className="breadcrumb-sep">/</span>
        <span>{task.title}</span>
      </div>

      {/* Task Header */}
      <div className="task-detail-header">
        {editing ? (
          <form onSubmit={handleUpdate} className="task-edit-form">
            <input
              type="text"
              className="input"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              autoFocus
            />
            <textarea
              className="input"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              rows={2}
              placeholder="Description"
            />
            <div className="form-actions">
              <button type="submit" className="btn btn-primary btn-sm">Save</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="page-header-row">
              <div>
                <h1>{task.title}</h1>
                {task.description && <p className="task-detail-desc">{task.description}</p>}
              </div>
              <div className="task-detail-actions">
                <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
                  Edit
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
            {task.tags && task.tags.length > 0 && (
              <div className="task-card-tags" style={{ marginTop: 12 }}>
                {task.tags.map((tag) => (
                  <span key={tag} className="task-tag">{tag}</span>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Input Section - Record or Upload */}
      <div className="task-section">
        <div className="section-header">
          <h2>Add Input</h2>
          <div className="input-mode-tabs">
            <button
              className={`btn btn-sm ${inputTab === 'record' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setInputTab('record')}
            >
              Record Screen
            </button>
            <button
              className={`btn btn-sm ${inputTab === 'upload' ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setInputTab('upload')}
            >
              Upload File
            </button>
          </div>
        </div>
        {inputTab === 'record' ? (
          <ScreenRecorder taskId={id} onRecordingComplete={() => fetchTask()} />
        ) : (
          <FileUploader taskId={id} onUploadComplete={() => fetchTask()} />
        )}
      </div>

      {/* Video Player */}
      {selectedRecording && (
        <div className="task-section">
          <div className="section-header">
            <h2>Playback</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => setSelectedRecording(null)}>
              Close
            </button>
          </div>
          <VideoPlayer recordingId={selectedRecording} />
        </div>
      )}

      {/* Recordings / Inputs Section */}
      <div className="task-section">
        <div className="section-header">
          <h2>Inputs ({task.recordings?.length || 0})</h2>
        </div>
        {task.recordings?.length > 0 ? (
          <div className="recordings-list">
            {task.recordings.map((rec) => {
              const recType = rec.inputType || 'video';
              const isVideo = recType === 'video';
              return (
                <div
                  key={rec.id}
                  className={`recording-item glass-card ${selectedRecording === rec.id ? 'recording-selected' : ''}`}
                  onClick={() => isVideo && setSelectedRecording(rec.id)}
                  style={{ cursor: isVideo ? 'pointer' : 'default' }}
                >
                  <div className="recording-info">
                    <span className={`badge badge-${recType}`}>
                      {INPUT_TYPE_LABELS[recType] || recType}
                    </span>
                    <span className="recording-name">{rec.filename}</span>
                    <span className={`badge badge-${rec.analysisStatus === 'complete' ? 'skill' : 'workflow'}`}>
                      {rec.analysisStatus}
                    </span>
                  </div>
                  <div className="recording-actions">
                    {isVideo && rec.durationSeconds && (
                      <span className="recording-duration">
                        {Math.floor(rec.durationSeconds / 60)}:{String(rec.durationSeconds % 60).padStart(2, '0')}
                      </span>
                    )}
                    {(rec.analysisStatus === 'pending' || rec.analysisStatus === 'failed') && (
                      <AnalysisProgress
                        recordingId={rec.id}
                        inputType={recType}
                        onComplete={() => fetchTask()}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="glass-card">
            <div className="empty-state">
              <h3>No inputs yet</h3>
              <p>Record a session or upload a file to get started.</p>
            </div>
          </div>
        )}
      </div>

      {/* Skills Section */}
      <div className="task-section">
        <div className="section-header">
          <h2>Generated Skills</h2>
        </div>
        {task.skills?.length > 0 ? (
          <div className="task-grid">
            {task.skills.map((skill) => (
              <Link key={skill.id} href={`/library/${skill.id}`} className="skill-item glass-card">
                <span className={`badge badge-${skill.artifactType}`}>{skill.artifactType}</span>
                <h4>{skill.name}</h4>
                {skill.description && <p>{skill.description}</p>}
              </Link>
            ))}
          </div>
        ) : (
          <div className="glass-card">
            <div className="empty-state">
              <h3>No skills generated</h3>
              <p>Skills will appear here after analyzing an input.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
