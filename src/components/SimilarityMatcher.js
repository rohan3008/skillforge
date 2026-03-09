'use client';

import { useState } from 'react';
import Link from 'next/link';
import ComplexityBadge from './ComplexityBadge';

export default function SimilarityMatcher({ taskDescription, onAdapt }) {
  const [matches, setMatches] = useState(null);
  const [loading, setLoading] = useState(false);
  const [adapting, setAdapting] = useState(null);

  async function findMatches() {
    if (!taskDescription?.trim()) return;
    setLoading(true);
    try {
      const res = await fetch('/api/skills/similar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: taskDescription }),
      });
      if (res.ok) {
        const data = await res.json();
        setMatches(data);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleAdapt(skillId) {
    setAdapting(skillId);
    try {
      const res = await fetch('/api/skills/adapt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skillId, description: taskDescription }),
      });
      if (res.ok) {
        const data = await res.json();
        onAdapt?.(data);
      }
    } finally {
      setAdapting(null);
    }
  }

  if (!taskDescription?.trim()) return null;

  return (
    <div className="similarity-matcher">
      {matches === null ? (
        <button
          className="btn btn-ghost btn-sm similarity-check-btn"
          onClick={findMatches}
          disabled={loading}
        >
          {loading ? 'Checking...' : 'Check for similar skills'}
        </button>
      ) : matches.length === 0 ? (
        <div className="similarity-empty">
          No similar skills found. This will be a fresh recording.
        </div>
      ) : (
        <div className="similarity-results">
          <div className="similarity-label">Similar skills found:</div>
          {matches.map((match) => (
            <div key={match.id} className="similarity-match glass-card">
              <div className="similarity-match-header">
                <div className="similarity-match-info">
                  <span className={`badge badge-${match.artifactType}`}>
                    {match.artifactType}
                  </span>
                  <span className="similarity-match-name">{match.name}</span>
                </div>
                <div className="similarity-score-container">
                  <ScoreBadge score={match.similarityScore} />
                </div>
              </div>

              {match.description && (
                <p className="similarity-match-desc">{match.description}</p>
              )}

              <div className="similarity-match-footer">
                <ComplexityBadge score={match.complexityScore} />
                <div className="similarity-match-actions">
                  <Link
                    href={`/library/${match.id}`}
                    className="btn btn-ghost btn-sm"
                  >
                    View
                  </Link>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleAdapt(match.id)}
                    disabled={adapting === match.id}
                  >
                    {adapting === match.id ? 'Adapting...' : 'Adapt for this task'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ScoreBadge({ score }) {
  let className = 'similarity-score';
  if (score >= 80) className += ' high';
  else if (score >= 50) className += ' medium';
  else className += ' low';

  return <span className={className}>{score}% match</span>;
}
