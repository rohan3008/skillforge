import { prisma } from '@/lib/db';
import { withAuth, successResponse, errorResponse, paginatedResponse, parsePagination } from '@/lib/api';
import { validateCreateTask, ValidationError } from '@/lib/validation';

export const GET = withAuth(async (request, { session }) => {
  const { searchParams } = new URL(request.url);
  const { page, pageSize, skip } = parsePagination(searchParams);

  const where = { userId: session.user.id };

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: {
        recordings: { select: { id: true, analysisStatus: true } },
        skills: { select: { id: true, artifactType: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: pageSize,
    }),
    prisma.task.count({ where }),
  ]);

  return paginatedResponse(tasks, { page, pageSize, total });
}, { rateLimit: 'read' });

export const POST = withAuth(async (request, { session }) => {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  let data;
  try {
    data = validateCreateTask(body);
  } catch (err) {
    if (err instanceof ValidationError) return errorResponse(err.message, 400);
    throw err;
  }

  const task = await prisma.task.create({
    data: {
      title: data.title,
      description: data.description,
      tags: data.tags,
      userId: session.user.id,
    },
  });

  return successResponse(task, 201);
}, { rateLimit: 'mutation' });
