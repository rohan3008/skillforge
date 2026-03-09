'use client';

import { useState, useRef, useCallback } from 'react';

export default function ScreenRecorder({ taskId, onRecordingComplete }) {
  const [state, setState] = useState('idle'); // idle | requesting | recording | paused | uploading
  const [elapsed, setElapsed] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState(null);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const pausedTimeRef = useRef(0);

  const startTimer = useCallback(() => {
    timerRef.current = setInterval(() => {
      const now = Date.now();
      const total = Math.floor((now - startTimeRef.current) / 1000) + pausedTimeRef.current;
      setElapsed(total);
    }, 1000);
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  async function startRecording() {
    setError(null);
    setState('requesting');

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: 1920, height: 1080, frameRate: 30 },
        audio: false,
      });

      streamRef.current = stream;
      chunksRef.current = [];

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
      });

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        stopTimer();
        handleUpload();
      };

      // Handle user clicking "Stop sharing" in browser UI
      stream.getVideoTracks()[0].onended = () => {
        if (mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start(1000); // Collect chunks every second

      startTimeRef.current = Date.now();
      pausedTimeRef.current = 0;
      setElapsed(0);
      startTimer();
      setState('recording');
    } catch (err) {
      setState('idle');
      if (err.name !== 'NotAllowedError') {
        setError('Failed to start screen recording. Please try again.');
      }
    }
  }

  function pauseRecording() {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.pause();
      stopTimer();
      pausedTimeRef.current = elapsed;
      setState('paused');
    }
  }

  function resumeRecording() {
    if (mediaRecorderRef.current?.state === 'paused') {
      mediaRecorderRef.current.resume();
      startTimeRef.current = Date.now();
      startTimer();
      setState('recording');
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
  }

  async function handleUpload() {
    setState('uploading');
    setUploadProgress(0);

    try {
      const blob = new Blob(chunksRef.current, { type: 'video/webm' });
      const filename = `recording-${Date.now()}.webm`;

      const formData = new FormData();
      formData.append('file', blob, filename);
      formData.append('taskId', taskId);
      formData.append('durationSeconds', String(elapsed));

      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/recordings');

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          setUploadProgress(Math.round((e.loaded / e.total) * 100));
        }
      };

      await new Promise((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            const recording = JSON.parse(xhr.responseText);
            onRecordingComplete?.(recording);
            resolve();
          } else {
            const err = JSON.parse(xhr.responseText);
            reject(new Error(err.error || 'Upload failed'));
          }
        };
        xhr.onerror = () => reject(new Error('Upload failed'));
        xhr.send(formData);
      });

      setState('idle');
      setElapsed(0);
    } catch (err) {
      setError(err.message);
      setState('idle');
    }
  }

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="recorder-container glass-card">
      {error && (
        <div className="recorder-error">
          {error}
          <button className="btn btn-ghost btn-sm" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {state === 'idle' && (
        <div className="recorder-idle">
          <button className="btn btn-primary btn-lg recorder-start-btn" onClick={startRecording}>
            <RecordIcon />
            Start Recording
          </button>
          <p className="recorder-hint">Share your screen to capture a coding session</p>
        </div>
      )}

      {(state === 'recording' || state === 'paused') && (
        <div className="recorder-active">
          <div className="recorder-status">
            <span className={`recorder-dot ${state === 'recording' ? 'animate-pulse-recording' : ''}`} />
            <span className="recorder-time">{formatTime(elapsed)}</span>
            <span className="recorder-state-label">
              {state === 'recording' ? 'Recording' : 'Paused'}
            </span>
          </div>
          <div className="recorder-controls">
            {state === 'recording' ? (
              <button className="btn btn-secondary btn-sm" onClick={pauseRecording}>
                Pause
              </button>
            ) : (
              <button className="btn btn-primary btn-sm" onClick={resumeRecording}>
                Resume
              </button>
            )}
            <button className="btn btn-danger btn-sm" onClick={stopRecording}>
              Stop & Upload
            </button>
          </div>
        </div>
      )}

      {state === 'uploading' && (
        <div className="recorder-uploading">
          <div className="recorder-upload-label">
            Uploading recording... {uploadProgress}%
          </div>
          <div className="usage-bar-track">
            <div
              className="usage-bar-fill"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {state === 'requesting' && (
        <div className="recorder-idle">
          <p className="recorder-hint">Select a screen or window to share...</p>
        </div>
      )}
    </div>
  );
}

function RecordIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
      <circle cx="10" cy="10" r="6" />
    </svg>
  );
}
