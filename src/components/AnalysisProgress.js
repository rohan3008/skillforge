'use client';

import { useState, useCallback, useMemo } from 'react';

const STAGE_LABELS = {
  extracting: 'Extracting Frames',
  filtering: 'Filtering Scenes',
  analyzing: 'Analyzing Content',
  synthesizing: 'Synthesizing Steps',
  generating: 'Generating Artifact',
  refining: 'Refining Skill',
  complete: 'Complete',
  error: 'Failed',
};

const STAGE_ORDERS = {
  video: ['extracting', 'filtering', 'analyzing', 'synthesizing', 'generating', 'refining', 'complete'],
  image: ['analyzing', 'synthesizing', 'generating', 'refining', 'complete'],
  pdf: ['extracting', 'analyzing', 'synthesizing', 'generating', 'refining', 'complete'],
  code: ['analyzing', 'synthesizing', 'generating', 'refining', 'complete'],
  chat: ['analyzing', 'synthesizing', 'generating', 'refining', 'complete'],
};

const ANALYZE_LABELS = {
  video: 'Analyze Recording',
  image: 'Analyze Screenshot',
  pdf: 'Analyze PDF',
  code: 'Analyze Code',
  chat: 'Analyze Chat',
};

export default function AnalysisProgress({ recordingId, inputType = 'video', onComplete }) {
  const [running, setRunning] = useState(false);
  const [currentStage, setCurrentStage] = useState(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  const [completedStages, setCompletedStages] = useState([]);

  const stageOrder = useMemo(() => STAGE_ORDERS[inputType] || STAGE_ORDERS.video, [inputType]);

  const startAnalysis = useCallback(async () => {
    setRunning(true);
    setError(null);
    setCompletedStages([]);
    setCurrentStage(null);

    try {
      const res = await fetch(`/api/analyze/${recordingId}`, { method: 'POST' });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message || data.error || 'Failed to start analysis');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let lastStage = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));

            if (data.stage !== lastStage && lastStage && data.stage !== 'error') {
              setCompletedStages((prev) => [...prev, lastStage]);
            }
            lastStage = data.stage;

            setCurrentStage(data.stage);
            setProgress(data.progress);
            setMessage(data.message);

            if (data.stage === 'complete') {
              setCompletedStages((prev) => [...prev, 'generating', 'refining']);
              onComplete?.(data.detail);
            }

            if (data.stage === 'error') {
              setError(data.message);
            }
          } catch {
            // Skip malformed events
          }
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  }, [recordingId, onComplete]);

  if (!running && !currentStage) {
    return (
      <button className="btn btn-primary" onClick={startAnalysis}>
        <AnalyzeIcon />
        {ANALYZE_LABELS[inputType] || 'Analyze'}
      </button>
    );
  }

  return (
    <div className="analysis-progress glass-card">
      <div className="analysis-stages">
        {stageOrder.map((stage) => {
          const isCompleted = completedStages.includes(stage);
          const isCurrent = currentStage === stage;
          const isPending = !isCompleted && !isCurrent;

          return (
            <div
              key={stage}
              className={`analysis-stage ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''} ${isPending ? 'pending' : ''}`}
            >
              <div className="stage-indicator">
                {isCompleted ? <CheckIcon /> : isCurrent ? <SpinnerIcon /> : <DotIcon />}
              </div>
              <span className="stage-label">{STAGE_LABELS[stage]}</span>
            </div>
          );
        })}
      </div>

      {currentStage && currentStage !== 'complete' && currentStage !== 'error' && (
        <div className="analysis-current">
          <div className="analysis-message">{message}</div>
          <div className="usage-bar-track">
            <div className="usage-bar-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {currentStage === 'complete' && (
        <div className="analysis-complete">
          <CheckIcon />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="analysis-error">
          <span>{error}</span>
          <button className="btn btn-secondary btn-sm" onClick={startAnalysis}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}

function AnalyzeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 8h2l2-4 3 8 2-4h3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--accent-green)" strokeWidth="2">
      <path d="M3 7l3 3 5-5" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--accent-purple)" strokeWidth="2" className="analysis-spinner">
      <path d="M7 1a6 6 0 1 0 6 6" />
    </svg>
  );
}

function DotIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="3" fill="var(--text-tertiary)" />
    </svg>
  );
}
