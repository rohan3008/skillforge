import { prisma } from '@/lib/db';
import { uploadRecording, uploadDocument } from '@/lib/storage';
import { checkQuota, incrementUsage } from '@/lib/usage';
import { withAuth, successResponse, errorResponse } from '@/lib/api';
import { validateUpload, ValidationError } from '@/lib/validation';
import { log } from '@/lib/logger';

const CONTENT_TYPES = {
  video: 'video/webm',
  image: 'image/png',
  pdf: 'application/pdf',
  code: 'text/plain',
  chat: 'text/plain',
};

export const POST = withAuth(async (request, { session }) => {
  const quota = await checkQuota(session.user.id);
  if (!quota.allowed) {
    return errorResponse('Upload limit reached. Upgrade your plan for more.', 403);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse('Invalid form data', 400);
  }

  let data;
  try {
    data = validateUpload(formData);
  } catch (err) {
    if (err instanceof ValidationError) return errorResponse(err.message, 400);
    throw err;
  }

  const { file, taskId, inputType, durationSeconds } = data;

  if (inputType === 'video' && quota.maxMinutes && durationSeconds > quota.maxMinutes * 60) {
    return errorResponse(`Recording exceeds ${quota.maxMinutes} minute limit for your plan.`, 400);
  }

  const task = await prisma.task.findFirst({
    where: { id: taskId, userId: session.user.id },
  });
  if (!task) return errorResponse('Task not found', 404);

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = file.type || CONTENT_TYPES[inputType] || 'application/octet-stream';
    const storageKey = inputType === 'video'
      ? await uploadRecording(buffer, session.user.id, file.name)
      : await uploadDocument(buffer, session.user.id, file.name, contentType);

    const recording = await prisma.recording.create({
      data: {
        taskId,
        userId: session.user.id,
        storageKey,
        filename: file.name,
        inputType,
        durationSeconds: inputType === 'video' ? (durationSeconds || null) : null,
      },
    });

    await incrementUsage(session.user.id);

    await prisma.task.update({
      where: { id: taskId },
      data: { status: 'recorded' },
    });

    return successResponse(recording, 201);
  } catch (err) {
    log.error('Upload failed', { error: err.message, userId: session.user.id });
    return errorResponse('Upload failed', 500);
  }
}, { rateLimit: 'upload' });
