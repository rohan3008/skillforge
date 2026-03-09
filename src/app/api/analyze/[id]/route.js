import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { runAnalysisPipeline } from '@/lib/analyzer';
import { checkRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { log } from '@/lib/logger';

export async function POST(request, { params }) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: { code: 401, message: 'Unauthorized' } }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Rate limit analysis (expensive AI operation)
  const { limit, windowMs } = RATE_LIMITS.analysis;
  const rl = checkRateLimit(`${session.user.id}:analysis`, limit, windowMs);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: { code: 429, message: 'Too many analysis requests. Try again later.' } }), {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': Math.ceil(rl.resetMs / 1000).toString(),
      },
    });
  }

  const { id } = await params;

  const recording = await prisma.recording.findFirst({
    where: { id, userId: session.user.id },
  });

  if (!recording) {
    return new Response(JSON.stringify({ error: { code: 404, message: 'Recording not found' } }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (recording.analysisStatus === 'analyzing' || recording.analysisStatus === 'synthesizing') {
    return new Response(JSON.stringify({ error: { code: 409, message: 'Analysis already in progress' } }), {
      status: 409,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  log.info('Starting analysis pipeline', { recordingId: id, userId: session.user.id });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      function sendEvent(data) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      }

      try {
        await runAnalysisPipeline(id, (progress) => {
          sendEvent(progress);
        });
        log.info('Analysis pipeline complete', { recordingId: id });
      } catch (err) {
        log.error('Analysis pipeline failed', { recordingId: id, error: err.message });
        sendEvent({ stage: 'error', progress: 0, message: err.message || 'Analysis failed' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
