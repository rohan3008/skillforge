import { promises as fs } from 'fs';
import path from 'path';

const USE_LOCAL = !process.env.S3_ENDPOINT;
const LOCAL_DIR = path.join(process.cwd(), '.storage');

/**
 * Validate storage key to prevent path traversal attacks.
 * Keys must not contain ".." or start with "/".
 */
function sanitizeKey(key) {
  if (typeof key !== 'string' || key.includes('..') || path.isAbsolute(key)) {
    throw new Error('Invalid storage key');
  }
  // Resolve and verify the path stays within LOCAL_DIR
  const resolved = path.resolve(LOCAL_DIR, key);
  if (!resolved.startsWith(path.resolve(LOCAL_DIR))) {
    throw new Error('Invalid storage key');
  }
  return key;
}

// ── Local filesystem storage (dev fallback) ──

async function localPut(key, buffer) {
  sanitizeKey(key);
  const filePath = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, buffer);
  return key;
}

async function localGet(key) {
  sanitizeKey(key);
  const filePath = path.join(LOCAL_DIR, key);
  return fs.readFile(filePath);
}

async function localDelete(key) {
  sanitizeKey(key);
  const filePath = path.join(LOCAL_DIR, key);
  await fs.unlink(filePath).catch(() => {});
}

function localUrl(key) {
  sanitizeKey(key);
  return `file://${path.join(LOCAL_DIR, key)}`;
}

// ── S3 storage ──

let s3, BUCKET;

if (!USE_LOCAL) {
  const { S3Client, PutObjectCommand: _P, GetObjectCommand: _G, DeleteObjectCommand: _D } = await import('@aws-sdk/client-s3');

  s3 = new S3Client({
    region: process.env.S3_REGION || 'auto',
    endpoint: process.env.S3_ENDPOINT,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    },
    forcePathStyle: true,
  });

  BUCKET = process.env.S3_BUCKET || 'skillforge-recordings';
}

// ── Public API ──

export async function uploadRecording(buffer, userId, filename) {
  const key = `recordings/${userId}/${Date.now()}-${filename}`;
  if (USE_LOCAL) return localPut(key, buffer);

  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: 'video/webm' }));
  return key;
}

export async function uploadDocument(buffer, userId, filename, contentType) {
  const key = `documents/${userId}/${Date.now()}-${filename}`;
  if (USE_LOCAL) return localPut(key, buffer);

  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: contentType }));
  return key;
}

export async function getRecordingUrl(storageKey) {
  if (USE_LOCAL) return localUrl(storageKey);

  const { GetObjectCommand } = await import('@aws-sdk/client-s3');
  const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: storageKey });
  return getSignedUrl(s3, command, { expiresIn: 900 });
}

export async function getRecordingBuffer(storageKey) {
  if (USE_LOCAL) return localGet(storageKey);

  const { GetObjectCommand } = await import('@aws-sdk/client-s3');
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: storageKey }));
  return Buffer.from(await res.Body.transformToByteArray());
}

export async function deleteRecording(storageKey) {
  if (USE_LOCAL) return localDelete(storageKey);

  const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: storageKey }));
}

export async function uploadSkillArtifact(buffer, userId, skillId, filename) {
  const key = `skills/${userId}/${skillId}/${filename}`;
  if (USE_LOCAL) return localPut(key, buffer);

  const { PutObjectCommand } = await import('@aws-sdk/client-s3');
  await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: 'application/octet-stream' }));
  return key;
}
