import { eq } from 'drizzle-orm';
import type { AppDb } from '../db';
import { rateLimits } from '../db/schema';

export class RateLimitRepository {
  constructor(private readonly db: AppDb) {}

  async checkAndIncrement(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const now = Date.now();
    const rows = await this.db
      .select()
      .from(rateLimits)
      .where(eq(rateLimits.key, key))
      .limit(1);

    const existing = rows[0];
    if (!existing || existing.resetAt <= now) {
      const resetAt = now + windowMs;
      await this.db
        .insert(rateLimits)
        .values({ key, count: 1, resetAt })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: { count: 1, resetAt },
        });
      return { allowed: true, remaining: maxRequests - 1, resetAt };
    }

    if (existing.count >= maxRequests) {
      return { allowed: false, remaining: 0, resetAt: existing.resetAt };
    }

    const nextCount = existing.count + 1;
    await this.db
      .update(rateLimits)
      .set({ count: nextCount })
      .where(eq(rateLimits.key, key));

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - nextCount),
      resetAt: existing.resetAt,
    };
  }
}
