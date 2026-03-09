'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import ComplexityBadge from '@/components/ComplexityBadge';

export default function SkillDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [skill, setSkill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchSkill = useCallback(async () => {
    try {
      const res = await fetch(`/api/skills/${id}`);
      if (res.ok) {
        const data = await res.json();
        setSkill(data);
        setEditContent(data.content);
      } else if (res.status === 404) {
        router.push('/library');
      }
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchSkill();
  }, [fetchSkill]);

  async function handleSave() {
    setSaving(true);
    const res = await fetch(`/api/skills/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: editContent }),
    });
    if (res.ok) {
      const updated = await res.json();
      setSkill((prev) => ({ ...prev, ...updated }));
      setEditing(false);
    }
    setSaving(false);
  }

  async function handleDelete() {
    if (!confirm('Delete this skill permanently?')) return;
    setDeleting(true);
    const res = await fetch(`/api/skills/${id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/library');
    }
    setDeleting(false);
  }

  function handleExport() {
    window.open(`/api/skills/${id}/export`, '_blank');
  }

  if (loading) {
    return (
      <div>
        <div className="skeleton" style={{ height: 32, width: 300, marginBottom: 16 }} />
        <div className="skeleton" style={{ height: 18, width: 500, marginBottom: 32 }} />
        <div className="skeleton" style={{ height: 400 }} />
      </div>
    );
  }

  if (!skill) return null;

  return (
    <div>
      {/* Breadcrumb */}
      <div className="breadcrumb">
        <Link href="/library" className="breadcrumb-link">Library</Link>
        <span className="breadcrumb-sep">/</span>
        <span>{skill.name}</span>
      </div>

      {/* Header */}
      <div className="skill-detail-header">
        <div className="page-header-row">
          <div>
            <div className="skill-detail-meta">
              <span className={`badge badge-${skill.artifactType}`}>{skill.artifactType}</span>
              <ComplexityBadge score={skill.complexityScore} />
              {skill.timesUsed > 0 && (
                <span className="skill-usage-count">{skill.timesUsed}x exported</span>
              )}
            </div>
            <h1>{skill.name}</h1>
            {skill.description && <p className="task-detail-desc">{skill.description}</p>}
          </div>
          <div className="task-detail-actions">
            <button className="btn btn-primary btn-sm" onClick={handleExport}>
              Export
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setEditing(!editing)}
            >
              {editing ? 'Cancel' : 'Edit'}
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

        {/* Source info */}
        <div className="skill-source-info">
          {skill.task && (
            <Link href={`/tasks/${skill.task.id}`} className="skill-source-link">
              Task: {skill.task.title}
            </Link>
          )}
          {skill.recording && (
            <span className="skill-source-recording">
              From: {skill.recording.filename}
              {skill.recording.durationSeconds && (
                <> ({Math.floor(skill.recording.durationSeconds / 60)}:{String(skill.recording.durationSeconds % 60).padStart(2, '0')})</>
              )}
            </span>
          )}
        </div>

        {skill.tags && skill.tags.length > 0 && (
          <div className="task-card-tags" style={{ marginTop: 12 }}>
            {skill.tags.map((tag) => (
              <span key={tag} className="task-tag">{tag}</span>
            ))}
          </div>
        )}
      </div>

      {/* Validation Score */}
      {skill.validationScore != null && (
        <div className="task-section">
          <div className="section-header">
            <h2>Validation</h2>
            <span className={`validation-score-lg ${skill.validationScore >= 80 ? 'score-pass' : skill.validationScore >= 50 ? 'score-warn' : 'score-fail'}`}>
              {skill.validationScore}/100
            </span>
          </div>
          <div className="validation-panel glass-card">
            <div className="validation-verdict">
              {skill.validationScore >= 80 ? 'PASS' : skill.validationScore >= 50 ? 'NEEDS IMPROVEMENT' : 'FAIL'}
            </div>
            {skill.validationReasoning && (
              <div className="validation-reasoning">
                {skill.validationReasoning.split('\n').map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            )}
            {skill.validationDetails && (
              <div className="validation-details">
                {skill.validationDetails.coverage && (
                  <div className="validation-detail-group">
                    <h4>Coverage</h4>
                    <div className="validation-metrics">
                      <span>Code blocks: {skill.validationDetails.coverage.codeBlocks.covered}/{skill.validationDetails.coverage.codeBlocks.total}</span>
                      <span>Commands: {skill.validationDetails.coverage.commands.covered}/{skill.validationDetails.coverage.commands.total}</span>
                      <span>File refs: {skill.validationDetails.coverage.files.covered}/{skill.validationDetails.coverage.files.total}</span>
                    </div>
                  </div>
                )}
                <div className="validation-detail-group">
                  <h4>Structure</h4>
                  <div className="validation-metrics">
                    <span>Headings: {skill.validationDetails.structure.headings}</span>
                    <span>Steps: {skill.validationDetails.structure.steps}</span>
                    <span>Words: {skill.validationDetails.structure.wordCount}</span>
                    <span>Code snippets: {skill.validationDetails.structure.codeSnippets}</span>
                  </div>
                </div>
                {skill.validationDetails.deductions?.length > 0 && (
                  <div className="validation-detail-group">
                    <h4>Deductions</h4>
                    <ul className="validation-deductions">
                      {skill.validationDetails.deductions.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {skill.validationDetails.refinementHistory?.length > 1 && (
                  <div className="validation-detail-group">
                    <h4>Refinement History</h4>
                    <div className="refinement-history">
                      {skill.validationDetails.refinementHistory.map((round, i) => (
                        <div key={i} className="refinement-round">
                          <span className={`refinement-score ${round.score >= 80 ? 'score-pass' : round.score >= 50 ? 'score-warn' : 'score-fail'}`}>
                            {round.score}
                          </span>
                          <span className="refinement-label">
                            {round.iteration === 0 ? 'Initial' : `Round ${round.iteration}`}
                          </span>
                          {i < skill.validationDetails.refinementHistory.length - 1 && (
                            <span className="refinement-arrow">→</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <div className="task-section">
        <div className="section-header">
          <h2>Content</h2>
        </div>
        {editing ? (
          <div className="skill-editor">
            <textarea
              className="input skill-editor-textarea"
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={20}
            />
            <div className="form-actions">
              <button
                className="btn btn-primary btn-sm"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        ) : (
          <div className="skill-content glass-card">
            <pre className="skill-content-pre">{skill.content}</pre>
          </div>
        )}
      </div>

      {/* File Manifest */}
      {skill.fileManifest && skill.fileManifest.length > 0 && (
        <div className="task-section">
          <div className="section-header">
            <h2>Files ({skill.fileManifest.length})</h2>
          </div>
          <div className="file-manifest">
            {skill.fileManifest.map((file, i) => (
              <div key={i} className="file-manifest-item glass-card">
                <div className="file-manifest-name">{file.filename}</div>
                <pre className="file-manifest-content">{file.content}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
