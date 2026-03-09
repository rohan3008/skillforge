import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify, SignJWT } from 'jose';

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET);
const PROTECTED_PATHS = ['/api/tasks', '/api/recordings', '/api/skills', '/api/analyze'];
const PUBLIC_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh'];

interface TokenPayload {
  userId: string;
  email: string;
  plan: 'free' | 'pro' | 'team';
  iat: number;
  exp: number;
}

export async function verifyToken(token: string): Promise<TokenPayload> {
  const { payload } = await jwtVerify(token, JWT_SECRET);
  return payload as unknown as TokenPayload;
}

export async function generateTokens(user: { id: string; email: string; plan: string }) {
  const accessToken = await new SignJWT({ userId: user.id, email: user.email, plan: user.plan })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(JWT_SECRET);

  const refreshToken = await new SignJWT({ userId: user.id })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(JWT_SECRET);

  return { accessToken, refreshToken };
}

export function withAuth(handler: (req: NextRequest, user: TokenPayload) => Promise<NextResponse>) {
  return async (req: NextRequest) => {
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Missing authorization header' }, { status: 401 });
    }

    try {
      const token = authHeader.slice(7);
      const payload = await verifyToken(token);
      return handler(req, payload);
    } catch (err) {
      if (err instanceof Error && err.message.includes('expired')) {
        return NextResponse.json({ error: 'Token expired' }, { status: 401 });
      }
      return NextResponse.json({ error: 'Invalid token' }, { status: 403 });
    }
  };
}

// Rate limiting per user
const rateLimits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (userId: string): boolean => {
    const now = Date.now();
    const entry = rateLimits.get(userId);

    if (!entry || now > entry.resetAt) {
      rateLimits.set(userId, { count: 1, resetAt: now + windowMs });
      return true;
    }

    if (entry.count >= maxRequests) {
      return false;
    }

    entry.count++;
    return true;
  };
}

export const apiRateLimit = rateLimit(100, 60 * 1000); // 100 req/min
export const uploadRateLimit = rateLimit(10, 60 * 1000); // 10 uploads/min
