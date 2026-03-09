import { adaptSkill } from '@/lib/executor';
import { withAuth, successResponse, errorResponse } from '@/lib/api';
import { validateAdaptSkill, ValidationError } from '@/lib/validation';

export const POST = withAuth(async (request, { session }) => {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  let data;
  try {
    data = validateAdaptSkill(body);
  } catch (err) {
    if (err instanceof ValidationError) return errorResponse(err.message, 400);
    throw err;
  }

  const result = await adaptSkill(data.skillId, data.description, session.user.id);
  return successResponse(result);
}, { rateLimit: 'adapt' });
