import { findSimilarSkills } from '@/lib/executor';
import { withAuth, successResponse, errorResponse } from '@/lib/api';
import { validateSimilarSkills, ValidationError } from '@/lib/validation';

export const POST = withAuth(async (request, { session }) => {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  let data;
  try {
    data = validateSimilarSkills(body);
  } catch (err) {
    if (err instanceof ValidationError) return errorResponse(err.message, 400);
    throw err;
  }

  const matches = await findSimilarSkills(data.description, session.user.id);
  return successResponse(matches);
}, { rateLimit: 'similarity' });
