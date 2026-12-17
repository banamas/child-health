import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findChildForUser } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { db } from "@/lib/db";
import { getLang } from "@/lib/lang";
import { addDays, dayKey, dayRange, isDayKey } from "@/lib/time";
import { Diary, type DiaryEntry } from "./diary";

export default function DiaryPage(props: PageProps<"/c/[childId]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <DiaryData {...props} />
    </Suspense>
  );
}

async function DiaryData({ params, searchParams }: PageProps<"/c/[childId]">) {
  const { childId } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();

  const now = new Date();
  const today = dayKey(now);
  const dayParam = typeof sp.day === "string" ? sp.day : undefined;
  const day = isDayKey(dayParam) && dayParam <= today ? dayParam : today;
  const { start, end } = dayRange(day);

  const [children, clinicMember] = await Promise.all([
    db.child.findMany({ where: { members: { some: { userId: user.id } } }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.clinicMember.findFirst({ where: { phone: user.phone, removedAt: null }, select: { id: true } }),
  ]);
  const [entries, openSleep, lastTemp, lastMed, recentMeds, lang] = await Promise.all([
    db.entry.findMany({
      where: {
        childId,
        deletedAt: null,
        // Сон, начатый вчера и закончившийся сегодня, тоже показываем.
        OR: [{ at: { gte: start, lt: end } }, { type: "SLEEP", at: { lt: start }, OR: [{ endAt: null }, { endAt: { gt: start } }] }],
      },
      orderBy: { at: "desc" },
      include: {
        author: { select: { name: true, phone: true } },
        photos: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true } },
      },
    }),
    db.entry.findFirst({ where: { childId, type: "SLEEP", endAt: null, deletedAt: null }, orderBy: { at: "desc" } }),
    db.entry.findFirst({ where: { childId, type: "TEMP", deletedAt: null, at: { lt: end } }, orderBy: { at: "desc" } }),
    db.entry.findFirst({ where: { childId, type: "MED", deletedAt: null, at: { lt: end } }, orderBy: { at: "desc" } }),
    db.entry.findMany({
      where: { childId, type: "MED", deletedAt: null },
      orderBy: { at: "desc" },
      take: 30,
      select: { medName: true, medDose: true },
    }),
    getLang(),
  ]);

  // Уникальные лекарства «как раньше», последние сверху.
  const seen = new Set<string>();
  const meds = recentMeds
    .filter((m) => m.medName)
    .filter((m) => {
      const k = `${m.medName}|${m.medDose ?? ""}`.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 4)
    .map((m) => ({ name: m.medName!, dose: m.medDose ?? "" }));

  const view = (e: (typeof entries)[number]): DiaryEntry => ({
    id: e.id,
    type: e.type,
    at: e.at.toISOString(),
    endAt: e.endAt?.toISOString() ?? null,
    tempTenths: e.tempTenths,
    medName: e.medName,
    medDose: e.medDose,
    data: e.data,
    note: e.note,
    author: e.authorId === user.id ? null : e.author.name ?? e.author.phone.slice(-4),
    photoIds: e.photos.map((ph) => ph.id),
  });

  return (
    <Diary
      lang={lang}
      child={{ id: child.id, name: child.name, birthDate: child.birthDate.toISOString() }}
      day={day}
      today={today}
      prevDay={addDays(day, -1)}
      nextDay={day < today ? addDays(day, 1) : null}
      entries={entries.map(view)}
      sleepingSince={openSleep?.at.toISOString() ?? null}
      lastTemp={lastTemp ? { tenths: lastTemp.tempTenths ?? 0, at: lastTemp.at.toISOString() } : null}
      lastMed={lastMed ? { name: [lastMed.medName, lastMed.medDose].filter(Boolean).join(" "), at: lastMed.at.toISOString() } : null}
      recentMeds={meds}
      childrenList={children}
      isClinic={!!clinicMember}
    />
  );
}
