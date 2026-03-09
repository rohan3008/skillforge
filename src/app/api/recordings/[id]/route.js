import { prisma } from '@/lib/db';
import { getRecordingUrl, deleteRecording } from '@/lib/storage';
import { withAuth, successResponse, errorResponse } from '@/lib/api';

export const GET = withAuth(async (request, { session, params }) => {
  const recording = await prisma.recording.findFirst({
    where: { id: params.id, userId: session.user.id },
    include: { task: { select: { title: true } } },
  });

  if (!recording) return errorResponse('Recording not found', 404);

  const url = await getRecordingUrl(recording.storageKey);
  return successResponse({ ...recording, url });
}, { rateLimit: 'read' });

export const DELETE = withAuth(async (request, { session, params }) => {
  const recording = await prisma.recording.findFirst({
    where: { id: params.id, userId: session.user.id },
  });

  if (!recording) return errorResponse('Recording not found', 404);

  await deleteRecording(recording.storageKey);
  await prisma.recording.delete({ where: { id: params.id } });
  return successResponse({ success: true });
}, { rateLimit: 'mutation' });
