import { prisma } from './db';
import { PLANS } from './constants';

export async function checkQuota(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true, recordingsThisMonth: true, monthResetAt: true },
  });

  if (!user) {
    return { allowed: false, remaining: 0, limit: 0 };
  }

  // Reset monthly count if past the reset date
  const now = new Date();
  const resetAt = new Date(user.monthResetAt);
  if (now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear()) {
    await prisma.user.update({
      where: { id: userId },
      data: { recordingsThisMonth: 0, monthResetAt: now },
    });
    user.recordingsThisMonth = 0;
  }

  const plan = PLANS[user.plan] || PLANS.free;
  const limit = plan.maxRecordingsPerMonth;
  const used = user.recordingsThisMonth;
  const remaining = Math.max(0, limit - used);

  return {
    allowed: remaining > 0 || limit === Infinity,
    remaining: limit === Infinity ? Infinity : remaining,
    limit: limit === Infinity ? -1 : limit,
    used,
    plan: user.plan,
    maxMinutes: plan.maxRecordingMinutes,
  };
}

export async function incrementUsage(userId) {
  await prisma.user.update({
    where: { id: userId },
    data: { recordingsThisMonth: { increment: 1 } },
  });
}
