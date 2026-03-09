/**
 * Scene change detector using pixel-difference hashing.
 * Compares consecutive base64 PNG frames and drops near-identical ones.
 *
 * Since we're working with base64 strings (no Canvas API on the server),
 * we use a simple byte-sampling approach to estimate visual difference.
 */

const SIMILARITY_THRESHOLD = 0.05; // Drop frames with < 5% change
const SAMPLE_SIZE = 256; // Number of bytes to sample for comparison

export function filterSceneChanges(frames, threshold = SIMILARITY_THRESHOLD) {
  if (frames.length === 0) return [];
  if (frames.length === 1) return [{ index: 0, frame: frames[0] }];

  const result = [{ index: 0, frame: frames[0] }];

  for (let i = 1; i < frames.length; i++) {
    const diff = estimateDifference(frames[i - 1], frames[i]);
    if (diff >= threshold) {
      result.push({ index: i, frame: frames[i] });
    }
  }

  return result;
}

function estimateDifference(base64A, base64B) {
  // Quick length check — significant size difference implies visual change
  const lenDiff = Math.abs(base64A.length - base64B.length) / Math.max(base64A.length, base64B.length);
  if (lenDiff > 0.1) return lenDiff;

  // Sample bytes at regular intervals and compare
  const step = Math.max(1, Math.floor(Math.min(base64A.length, base64B.length) / SAMPLE_SIZE));
  let diffs = 0;
  let samples = 0;

  for (let i = 0; i < Math.min(base64A.length, base64B.length); i += step) {
    samples++;
    if (base64A[i] !== base64B[i]) {
      diffs++;
    }
  }

  return samples > 0 ? diffs / samples : 1;
}
