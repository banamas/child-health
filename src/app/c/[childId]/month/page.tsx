import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { BottomNav } from "@/components/bottom-nav";
import { ViewsNav } from "@/components/views-nav";
import { findChildForUser } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { db } from "@/lib/db";
import { formatTemp } from "@/lib/entries";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { addMonths, buildMonth, isMonthKey, monthRange } from "@/lib/month";
import { dayKey } from "@/lib/time";

export default function MonthPage(props: PageProps<"/c/[childId]/month">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <Month {...props} />
    </Suspense>
  );
}

async function Month({ params, searchParams }: PageProps<"/c/[childId]/month">) {
  const { childId } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();

  const now = new Date();
  const thisMonth = dayKey(now).slice(0, 7);
  const m = typeof sp.m === "string" && isMonthKey(sp.m) && sp.m <= thisMonth ? sp.m : thisMonth;
  const { start, end } = monthRange(m);
  const [rows, lang] = await Promise.all([
    db.entry.findMany({
      where: {
        childId,
        deletedAt: null,
        // Сон, начатый в прошлом месяце, тоже считаем.
        OR: [{ at: { gte: start, lt: end } }, { type: "SLEEP", at: { lt: start }, OR: [{ endAt: null }, { endAt: { gt: start } }] }],
      },
      select: { type: true, at: true, endAt: true, tempTenths: true },
    }),
    getLang(),
  ]);
  const t = dict(lang);
  const view = buildMonth(m, rows, now);
  const monthIdx = Number(m.slice(5)) - 1;
  const sleep = view.avgSleepMin != null ? t.sleepFor(Math.floor(view.avgSleepMin / 60), view.avgSleepMin % 60) : "—";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-bg px-4 pt-3">
      <ViewsNav childId={childId} current="month" t={t} />

      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold">
          {t.monthNames[monthIdx]} {m.slice(0, 4)}
        </h1>
        <nav className="flex rounded-full bg-surface p-1 shadow-card">
          <Link href={`/c/${childId}/month?m=${addMonths(m, -1)}`} aria-label={t.prevMonth} className="flex size-10 items-center justify-center rounded-full">
            <Icon name="left" />
          </Link>
          {m < thisMonth ? (
            <Link href={`/c/${childId}/month?m=${addMonths(m, 1)}`} aria-label={t.nextMonth} className="flex size-10 items-center justify-center rounded-full">
              <Icon name="right" />
            </Link>
          ) : (
            <span aria-hidden className="flex size-10 items-center justify-center text-faint"><Icon name="right" /></span>
          )}
        </nav>
      </div>

      <section className="rounded-[20px] bg-surface p-3 shadow-card">
        <div className="mb-1 grid grid-cols-7 text-center text-xs text-sub">
          {t.weekShort.map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {view.weeks.flat().map((c) => {
            const fever = (c.maxTemp ?? 0) >= 380;
            const base = "flex aspect-square flex-col items-center justify-center rounded-[12px] text-[15px]";
            if (!c.inMonth || c.future) {
              return <div key={c.key} className={`${base} ${c.inMonth ? "text-faint" : "text-transparent"}`} aria-hidden={!c.inMonth}>{c.day}</div>;
            }
            const tone = c.isToday ? "bg-primary text-on-primary" : fever ? "bg-danger/12" : c.count ? "bg-tile" : "";
            return (
              <Link key={c.key} href={c.isToday ? `/c/${childId}` : `/c/${childId}?day=${c.key}`} className={`${base} font-semibold ${tone}`}
                aria-label={`${c.day} ${t.monthsGen[monthIdx]}${c.maxTemp ? `, ${formatTemp(c.maxTemp)}` : ""}`}>
                {c.day}
                {c.maxTemp != null && (
                  <span className={`text-[10px] font-semibold ${c.isToday ? "" : fever ? "text-danger" : "text-sub"}`}>{formatTemp(c.maxTemp)}</span>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2">
        <Stat dot="var(--g-sleep)" label={t.sleepPerDay} value={sleep} />
        <Stat dot="var(--g-temp)" label={t.sickDays} value={String(view.sickDays)} danger={view.sickDays > 0} />
        <Stat dot="var(--g-med)" label={t.medsInMonth} value={String(view.medCount)} />
      </div>

      <BottomNav childId={childId} current="diary" lang={lang} />
    </div>
  );
}

function Stat({ dot, label, value, danger }: { dot: string; label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] bg-surface p-3 shadow-card">
      <span className="flex items-start gap-1.5 text-xs leading-tight text-sub">
        <span className="mt-1 size-1.5 flex-none rounded-full" style={{ background: dot }} /> {label}
      </span>
      <span className={`whitespace-nowrap text-[15px] font-semibold ${danger ? "text-danger" : ""}`}>{value}</span>
    </div>
  );
}
