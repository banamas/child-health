import "server-only";
import { db } from "./db";
import { dayKey } from "./time";
import { monthRange } from "./month";

export function findClinicMembership(phone: string) {
  return db.clinicMember.findFirst({ where: { phone, removedAt: null }, include: { clinic: true }, orderBy: { createdAt: "asc" } });
}

// Отчёт открыл вошедший врач клиники — засчитываем первому открывшему.
export async function creditClinicOpen(accessId: string, phone: string) {
  const member = await db.clinicMember.findFirst({ where: { phone, removedAt: null }, select: { id: true } });
  if (!member) return;
  await db.doctorAccess.updateMany({ where: { id: accessId, openedById: null }, data: { openedById: member.id } });
}

export async function clinicStats(clinicId: string, now = new Date()) {
  const { start, end } = monthRange(dayKey(now).slice(0, 7));
  const [doctors, counts] = await Promise.all([
    db.clinicMember.findMany({ where: { clinicId, removedAt: null }, orderBy: [{ role: "asc" }, { createdAt: "asc" }] }),
    db.doctorAccess.groupBy({ by: ["openedById"], where: { openedBy: { clinicId }, firstViewedAt: { gte: start, lt: end } }, _count: { _all: true } }),
  ]);
  const byId = new Map(counts.map((c) => [c.openedById, c._count._all]));
  const rows = doctors.map((d) => ({ ...d, reports: byId.get(d.id) ?? 0 }));
  return { rows, total: rows.reduce((s, r) => s + r.reports, 0) };
}
