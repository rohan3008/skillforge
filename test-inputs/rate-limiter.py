"""
Redis-backed rate limiter with sliding window algorithm.
Supports per-user and per-endpoint rate limiting.
"""

import time
import redis
from functools import wraps
from flask import request, jsonify, g

redis_client = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)

class RateLimiter:
    def __init__(self, redis_client, default_limit=100, default_window=60):
        self.redis = redis_client
        self.default_limit = default_limit
        self.default_window = default_window

    def is_allowed(self, key, limit=None, window=None):
        """Sliding window rate limit check."""
        limit = limit or self.default_limit
        window = window or self.default_window

        now = time.time()
        pipeline = self.redis.pipeline()

        # Remove old entries outside the window
        pipeline.zremrangebyscore(key, 0, now - window)
        # Add current request
        pipeline.zadd(key, {str(now): now})
        # Count requests in window
        pipeline.zcard(key)
        # Set expiry on the key
        pipeline.expire(key, window)

        results = pipeline.execute()
        request_count = results[2]

        return request_count <= limit, {
            'limit': limit,
            'remaining': max(0, limit - request_count),
            'reset': int(now + window),
            'retry_after': window if request_count > limit else None,
        }

    def get_key(self, identifier, endpoint=None):
        """Generate a rate limit key."""
        parts = ['ratelimit', identifier]
        if endpoint:
            parts.append(endpoint)
        return ':'.join(parts)


limiter = RateLimiter(redis_client)


def rate_limit(limit=100, window=60, per_endpoint=True, key_func=None):
    """Decorator for rate limiting Flask routes."""
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            # Determine the identifier
            if key_func:
                identifier = key_func()
            elif hasattr(g, 'user_id'):
                identifier = f'user:{g.user_id}'
            else:
                identifier = f'ip:{request.remote_addr}'

            endpoint = request.endpoint if per_endpoint else None
            key = limiter.get_key(identifier, endpoint)

            allowed, info = limiter.is_allowed(key, limit, window)

            # Set rate limit headers
            g.rate_limit_headers = {
                'X-RateLimit-Limit': str(info['limit']),
                'X-RateLimit-Remaining': str(info['remaining']),
                'X-RateLimit-Reset': str(info['reset']),
            }

            if not allowed:
                response = jsonify({
                    'error': 'Rate limit exceeded',
                    'retry_after': info['retry_after'],
                })
                response.status_code = 429
                response.headers['Retry-After'] = str(info['retry_after'])
                return response

            return f(*args, **kwargs)
        return wrapper
    return decorator


@rate_limit(limit=10, window=60)
def create_user():
    """POST /api/users - rate limited to 10 per minute."""
    pass


@rate_limit(limit=1000, window=3600)
def list_items():
    """GET /api/items - rate limited to 1000 per hour."""
    pass


# Middleware to attach rate limit headers to all responses
def after_request(response):
    headers = getattr(g, 'rate_limit_headers', {})
    for key, value in headers.items():
        response.headers[key] = value
    return response
