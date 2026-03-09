import { prisma } from '@/lib/db';
import { withAuth, successResponse, errorResponse } from '@/lib/api';
import { validateUpdateTask, ValidationError } from '@/lib/validation';

export const GET = withAuth(async (request, { session, params }) => {
  const task = await prisma.task.findFirst({
    where: { id: params.id, userId: session.user.id },
    include: {
      recordings: { orderBy: { createdAt: 'desc' } },
      skills: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!task) return errorResponse('Task not found', 404);
  return successResponse(task);
}, { rateLimit: 'read' });

export const PUT = withAuth(async (request, { session, params }) => {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  const existing = await prisma.task.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!existing) return errorResponse('Task not found', 404);

  let data;
  try {
    data = validateUpdateTask(body);
  } catch (err) {
    if (err instanceof ValidationError) return errorResponse(err.message, 400);
    throw err;
  }

  const task = await prisma.task.update({
    where: { id: params.id },
    data,
  });

  return successResponse(task);
}, { rateLimit: 'mutation' });

export const DELETE = withAuth(async (request, { session, params }) => {
  const existing = await prisma.task.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!existing) return errorResponse('Task not found', 404);

  await prisma.task.delete({ where: { id: params.id } });
  return successResponse({ success: true });
}, { rateLimit: 'mutation' });
