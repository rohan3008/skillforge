/**
 * Input validation schemas.
 * Lightweight — no Zod dependency needed for these simple shapes.
 */

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

function string(value, name, { min = 1, max = 10000, optional = false } = {}) {
  if (value === undefined || value === null) {
    if (optional) return null;
    throw new ValidationError(`${name} is required`);
  }
  if (typeof value !== 'string') throw new ValidationError(`${name} must be a string`);
  const trimmed = value.trim();
  if (!optional && trimmed.length < min) throw new ValidationError(`${name} must be at least ${min} characters`);
  if (trimmed.length > max) throw new ValidationError(`${name} must be at most ${max} characters`);
  return trimmed;
}

function enumValue(value, name, allowed, { optional = false } = {}) {
  if (value === undefined || value === null) {
    if (optional) return null;
    throw new ValidationError(`${name} is required`);
  }
  if (!allowed.includes(value)) {
    throw new ValidationError(`${name} must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

function array(value, name, { optional = false, maxLength = 50 } = {}) {
  if (value === undefined || value === null) {
    if (optional) return null;
    throw new ValidationError(`${name} is required`);
  }
  if (!Array.isArray(value)) throw new ValidationError(`${name} must be an array`);
  if (value.length > maxLength) throw new ValidationError(`${name} must have at most ${maxLength} items`);
  return value;
}

// ── Route-specific validators ──

export function validateCreateTask(body) {
  return {
    title: string(body.title, 'title', { max: 200 }),
    description: string(body.description, 'description', { optional: true, max: 2000 }),
    tags: array(body.tags, 'tags', { optional: true, maxLength: 20 }),
  };
}

export function validateUpdateTask(body) {
  const data = {};
  if (body.title !== undefined) data.title = string(body.title, 'title', { max: 200 });
  if (body.description !== undefined) data.description = string(body.description, 'description', { optional: true, max: 2000 });
  if (body.tags !== undefined) data.tags = array(body.tags, 'tags', { optional: true, maxLength: 20 });
  if (body.status !== undefined) data.status = enumValue(body.status, 'status', ['pending', 'recorded', 'complete']);
  return data;
}

export function validateUpdateSkill(body) {
  const data = {};
  if (body.name !== undefined) data.name = string(body.name, 'name', { max: 200 });
  if (body.description !== undefined) data.description = string(body.description, 'description', { optional: true, max: 2000 });
  if (body.content !== undefined) data.content = string(body.content, 'content', { max: 100000 });
  if (body.tags !== undefined) data.tags = array(body.tags, 'tags', { optional: true, maxLength: 20 });
  return data;
}

export function validateSimilarSkills(body) {
  return {
    description: string(body.description, 'description', { max: 5000 }),
  };
}

export function validateAdaptSkill(body) {
  return {
    skillId: string(body.skillId, 'skillId', { max: 100 }),
    description: string(body.description, 'description', { max: 5000 }),
  };
}

export function validateUpload(formData) {
  const file = formData.get('file');
  const taskId = formData.get('taskId');
  const inputType = formData.get('inputType') || 'video';
  const durationSeconds = parseInt(formData.get('durationSeconds') || '0', 10);

  if (!file) throw new ValidationError('file is required');
  if (!taskId) throw new ValidationError('taskId is required');

  const ALLOWED_INPUT_TYPES = ['video', 'image', 'pdf', 'code', 'chat'];
  enumValue(inputType, 'inputType', ALLOWED_INPUT_TYPES);

  // Max file size: 500MB
  const MAX_FILE_SIZE = 500 * 1024 * 1024;
  if (file.size > MAX_FILE_SIZE) {
    throw new ValidationError(`File too large. Maximum size is 500MB.`);
  }

  return { file, taskId, inputType, durationSeconds };
}
