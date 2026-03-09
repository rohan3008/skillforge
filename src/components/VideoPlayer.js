'use client';

import { useState, useRef, useEffect } from 'react';

export default function VideoPlayer({ recordingId }) {
  const [url, setUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const videoRef = useRef(null);

  useEffect(() => {
    async function fetchUrl() {
      try {
        const res = await fetch(`/api/recordings/${recordingId}`);
        if (res.ok) {
          const data = await res.json();
          setUrl(data.url);
        } else {
          setError('Failed to load recording');
        }
      } catch {
        setError('Failed to load recording');
      } finally {
        setLoading(false);
      }
    }

    if (recordingId) {
      fetchUrl();
    }
  }, [recordingId]);

  if (loading) {
    return <div className="video-player-skeleton skeleton" />;
  }

  if (error) {
    return (
      <div className="video-player-error glass-card">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="video-player-container">
      <video
        ref={videoRef}
        src={url}
        controls
        className="video-player"
        playsInline
      />
    </div>
  );
}
