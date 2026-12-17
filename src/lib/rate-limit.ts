import "server-only";
import { db } from "./db";

// Пропускает не больше `limit` попыток за окно `windowMs` по ключу.
export async function rateLimit(key: string, limit: number, windowMs: number, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - windowMs);
  const used = await db.rateHit.count({ where: { key, createdAt: { gt: since } } });
  if (used >= limit) return false;
  await db.rateHit.create({ data: { key, createdAt: now } });
  // Изредка чистим старые записи.
  if (Math.random() < 0.01) await db.rateHit.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 60 * 60_000) } } });
  return true;
}
