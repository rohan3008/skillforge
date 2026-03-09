import { prisma } from '@/lib/db';
import { withAuth, successResponse, errorResponse } from '@/lib/api';
import { validateUpdateSkill, ValidationError } from '@/lib/validation';

export const GET = withAuth(async (request, { session, params }) => {
  const skill = await prisma.skill.findFirst({
    where: { id: params.id, userId: session.user.id },
    include: {
      task: { select: { id: true, title: true } },
      recording: { select: { id: true, filename: true, durationSeconds: true } },
    },
  });

  if (!skill) return errorResponse('Skill not found', 404);
  return successResponse(skill);
}, { rateLimit: 'read' });

export const PUT = withAuth(async (request, { session, params }) => {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  const existing = await prisma.skill.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!existing) return errorResponse('Skill not found', 404);

  let data;
  try {
    data = validateUpdateSkill(body);
  } catch (err) {
    if (err instanceof ValidationError) return errorResponse(err.message, 400);
    throw err;
  }

  const skill = await prisma.skill.update({
    where: { id: params.id },
    data,
  });

  return successResponse(skill);
}, { rateLimit: 'mutation' });

export const DELETE = withAuth(async (request, { session, params }) => {
  const existing = await prisma.skill.findFirst({
    where: { id: params.id, userId: session.user.id },
  });
  if (!existing) return errorResponse('Skill not found', 404);

  await prisma.skill.delete({ where: { id: params.id } });
  return successResponse({ success: true });
}, { rateLimit: 'mutation' });
