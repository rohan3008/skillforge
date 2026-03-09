'use client';

import { useState, useRef } from 'react';

function detectInputType(file) {
  const ext = file.name.split('.').pop().toLowerCase();

  // Images
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)) return 'image';
  if (file.type?.startsWith('image/')) return 'image';

  // PDF
  if (ext === 'pdf' || file.type === 'application/pdf') return 'pdf';

  // Chat logs / markdown
  if (['md', 'log', 'chat'].includes(ext)) return 'chat';

  // Default: treat as code
  return 'code';
}

const INPUT_TYPE_LABELS = {
  image: 'Screenshot',
  pdf: 'PDF Document',
  code: 'Code File',
  chat: 'Chat / Log',
};

const ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.bmp,.svg,.pdf,.txt,.md,.log,.chat,.py,.js,.ts,.jsx,.tsx,.go,.rs,.java,.rb,.sh,.json,.yaml,.yml,.toml,.csv,.c,.cpp,.h,.hpp,.cs,.swift,.kt,.sql,.html,.css,.xml,.env,.cfg,.ini,.conf,.dockerfile,.makefile';

export default function FileUploader({ taskId, onUploadComplete }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteType, setPasteType] = useState('code');
  const fileRef = useRef(null);

  function handleDragOver(e) {
    e.preventDefault();
    setDragging(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    setDragging(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) uploadFile(file);
  }

  function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) uploadFile(file);
  }

  async function uploadFile(file) {
    setError(null);
    setUploading(true);
    setProgress(0);
    setSelectedFile(file);

    const inputType = detectInputType(file);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('taskId', taskId);
    formData.append('inputType', inputType);

    try {
      const res = await fetch('/api/recordings', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message || data.error || 'Upload failed');
      }

      setProgress(100);
      onUploadComplete?.();
      setSelectedFile(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function handlePasteSubmit() {
    if (!pasteText.trim()) return;

    setError(null);
    setUploading(true);
    setProgress(0);

    const filename = pasteType === 'code' ? 'pasted-code.txt' : 'pasted-chat.md';
    const blob = new Blob([pasteText], { type: 'text/plain' });
    const file = new File([blob], filename, { type: 'text/plain' });

    const formData = new FormData();
    formData.append('file', file);
    formData.append('taskId', taskId);
    formData.append('inputType', pasteType);

    try {
      const res = await fetch('/api/recordings', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message || data.error || 'Upload failed');
      }

      setProgress(100);
      setPasteText('');
      setPasteMode(false);
      onUploadComplete?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="file-uploader">
      <div className="file-uploader-tabs">
        <button
          className={`btn btn-sm ${!pasteMode ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setPasteMode(false)}
        >
          Upload File
        </button>
        <button
          className={`btn btn-sm ${pasteMode ? 'btn-primary' : 'btn-ghost'}`}
          onClick={() => setPasteMode(true)}
        >
          Paste Text
        </button>
      </div>

      {!pasteMode ? (
        <div
          className={`file-drop-zone ${dragging ? 'dragging' : ''} ${uploading ? 'uploading' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => !uploading && fileRef.current?.click()}
        >
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            onChange={handleFileSelect}
            hidden
          />

          {uploading ? (
            <div className="file-upload-progress">
              <div className="file-upload-filename">{selectedFile?.name}</div>
              <div className="file-upload-type">
                {INPUT_TYPE_LABELS[detectInputType(selectedFile)] || 'File'}
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progress}%` }} />
              </div>
              <span className="file-upload-status">Uploading...</span>
            </div>
          ) : (
            <div className="file-drop-content">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4">
                <path d="M20 6v20M12 14l8-8 8 8" />
                <path d="M6 24v8a2 2 0 002 2h24a2 2 0 002-2v-8" />
              </svg>
              <p className="file-drop-text">
                Drop a file here or <span className="file-drop-browse">browse</span>
              </p>
              <p className="file-drop-hint">
                Screenshots, PDFs, code files, or chat logs
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="file-paste-zone">
          <div className="file-paste-type-select">
            <label className="form-label">Content type:</label>
            <div className="file-paste-type-buttons">
              <button
                className={`btn btn-sm ${pasteType === 'code' ? 'btn-secondary' : 'btn-ghost'}`}
                onClick={() => setPasteType('code')}
              >
                Code
              </button>
              <button
                className={`btn btn-sm ${pasteType === 'chat' ? 'btn-secondary' : 'btn-ghost'}`}
                onClick={() => setPasteType('chat')}
              >
                Chat / Conversation
              </button>
            </div>
          </div>
          <textarea
            className="input file-paste-textarea"
            placeholder={pasteType === 'code'
              ? 'Paste your code here...'
              : 'Paste your chat conversation here...'}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={10}
          />
          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={handlePasteSubmit}
              disabled={!pasteText.trim() || uploading}
            >
              {uploading ? 'Uploading...' : 'Submit'}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="file-upload-error">
          {error}
        </div>
      )}
    </div>
  );
}
