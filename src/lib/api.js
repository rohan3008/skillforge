/**
 * API route helpers: auth wrapper, error formatting, rate limiting.
 */
import { NextResponse } from 'next/server';
import { auth } from './auth';
import { checkRateLimit, RATE_LIMITS } from './rate-limit';
import { log } from './logger';

/**
 * Wrap an API handler with authentication and optional rate limiting.
 *
 * Usage:
 *   export const GET = withAuth(async (req, { session, params }) => { ... });
 *   export const POST = withAuth(async (req, { session, params }) => { ... }, { rateLimit: 'mutation' });
 */
export function withAuth(handler, options = {}) {
  return async (request, context) => {
    const session = await auth();
    if (!session?.user?.id) {
      return errorResponse('Unauthorized', 401);
    }

    // Rate limiting
    if (options.rateLimit) {
      const config = typeof options.rateLimit === 'string'
        ? RATE_LIMITS[options.rateLimit]
        : options.rateLimit;

      if (config) {
        const key = `${session.user.id}:${options.rateLimit}`;
        const result = checkRateLimit(key, config.limit, config.windowMs);

        if (!result.allowed) {
          log.warn('Rate limit exceeded', { userId: session.user.id, endpoint: options.rateLimit });
          return errorResponse('Too many requests. Try again later.', 429, {
            'Retry-After': Math.ceil(result.resetMs / 1000).toString(),
            'X-RateLimit-Remaining': '0',
          });
        }
      }
    }

    const params = context?.params ? await context.params : {};

    try {
      return await handler(request, { session, params });
    } catch (err) {
      log.error('Unhandled API error', { error: err.message, stack: err.stack });
      return errorResponse('Internal server error', 500);
    }
  };
}

/**
 * Consistent error response format.
 */
export function errorResponse(message, status = 400, headers = {}) {
  return NextResponse.json(
    { error: { code: status, message } },
    { status, headers }
  );
}

/**
 * Consistent success response.
 */
export function successResponse(data, status = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Paginated response envelope.
 */
export function paginatedResponse(data, { page, pageSize, total }) {
  return NextResponse.json({
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

/**
 * Parse pagination params from URL search params.
 */
export function parsePagination(searchParams) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get('pageSize') || '20', 10)));
  return { page, pageSize, skip: (page - 1) * pageSize };
}
