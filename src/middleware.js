export { auth as middleware } from '@/lib/auth';

export const runtime = 'nodejs';

export const config = {
  matcher: [
    /*
     * Protect all routes except:
     * - /login (auth page)
     * - /api/auth (NextAuth endpoints)
     * - /_next (Next.js internals)
     * - /favicon.ico, /public assets
     */
    '/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)',
  ],
};
