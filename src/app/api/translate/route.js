import { errorResponse, successResponse } from '@/lib/api';
import { adaptCommunication, normalizeOptions } from '@/lib/collabizil';
import { log } from '@/lib/logger';

/**
 * POST /api/translate
 *
 * Stateless adaptation endpoint — the public face of the Collabizil engine.
 * No auth/DB required so the Studio works out of the box (set MOCK_AI=true to
 * run without a Gemini key).
 */
export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  let opts;
  try {
    opts = normalizeOptions(body);
  } catch (err) {
    return errorResponse(err.message, 400);
  }

  try {
    const result = await adaptCommunication(opts);
    return successResponse({ ...result, options: opts });
  } catch (err) {
    log.error('Collabizil adaptation failed', { error: err.message });
    return errorResponse('Adaptation failed. Please try again.', 502);
  }
}
