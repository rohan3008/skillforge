export { auth as proxy } from '@/lib/auth';

export const config = {
  matcher: [
    '/tasks/:path*',
    '/library/:path*',
    '/settings/:path*',
    '/api/tasks/:path*',
    '/api/recordings/:path*',
    '/api/analyze/:path*',
    '/api/skills/:path*',
    '/api/usage/:path*',
  ],
};
