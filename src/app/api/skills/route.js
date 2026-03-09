import { prisma } from '@/lib/db';
import { withAuth, paginatedResponse, parsePagination } from '@/lib/api';

export const GET = withAuth(async (request, { session }) => {
  const { searchParams } = new URL(request.url);
  const { page, pageSize, skip } = parsePagination(searchParams);

  const type = searchParams.get('type');
  const search = searchParams.get('search');
  const sort = searchParams.get('sort') || 'createdAt';

  const where = { userId: session.user.id };
  if (type) where.artifactType = type;
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  const orderBy = {};
  if (sort === 'used') orderBy.timesUsed = 'desc';
  else if (sort === 'complexity') orderBy.complexityScore = 'desc';
  else orderBy.createdAt = 'desc';

  const [skills, total] = await Promise.all([
    prisma.skill.findMany({
      where,
      orderBy,
      include: { task: { select: { title: true } } },
      skip,
      take: pageSize,
    }),
    prisma.skill.count({ where }),
  ]);

  return paginatedResponse(skills, { page, pageSize, total });
}, { rateLimit: 'read' });
