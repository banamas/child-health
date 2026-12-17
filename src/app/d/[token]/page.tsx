import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { GLYPH, Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";
import { db } from "@/lib/db";
import { DOCTOR_COOKIE, findAccessById, findAccessByToken, markViewed, readPass } from "@/lib/doctor";
import { entryTitle, formatTemp, type EntryView } from "@/lib/entries";
import { dict, type Dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { REPORT_DAYS, buildReport, chartGeometry, FEVER } from "@/lib/report";
import { addDays, ageOf, dayKey, dayRange, timeOf } from "@/lib/time";

// Отчёт не должен попадать в поиск и передавать ссылку дальше.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function DoctorReportPage(props: PageProps<"/d/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <ReportData {...props} />
    </Suspense>
  );
}

async function ReportData({ params }: PageProps<"/d/[token]">) {
  const { token } = await params;
  const lang = await getLang();
  const t = dict(lang);
  const now = new Date();

  // "view" — врач вошёл по коду, пропуск лежит в cookie.
  const access =
    token === "view"
      ? await (async () => {
          const id = readPass((await cookies()).get(DOCTOR_COOKIE)?.value);
          return id ? findAccessById(id, now) : null;
        })()
      : await findAccessByToken(token, now);

  if (!access) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 text-center">
        <p className="text-lg">{t.expired}</p>
      </main>
    );
  }
  await markViewed(access.id, now);

  const today = dayKey(now);
  const from = dayRange(addDays(today, -(REPORT_DAYS - 1))).start;
  const [child, rows] = await Promise.all([
    db.child.findUniqueOrThrow({ where: { id: access.childId } }),
    db.entry.findMany({
      where: { childId: access.childId, deletedAt: null, at: { gte: from, lte: now } },
      orderBy: { at: "asc" },
    }),
  ]);
  const entries: EntryView[] = rows.map((e) => ({ ...e, type: e.type }));
  const report = buildReport(entries);
  const age = ageOf(child.birthDate, now);
  const ageText = [age.years ? t.years(age.years) : "", age.months || !age.years ? t.months(age.months) : ""].filter(Boolean).join(" ");

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-4 bg-bg pb-10">
      <header className="flex flex-col gap-3 bg-[#16181D] px-5 pb-6 pt-4 text-white sm:rounded-b-[24px]">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-white/70">{t.reportFor(timeOf(access.expiresAt))}</span>
          <LangSwitch lang={lang} />
        </div>
        <h1 className="text-3xl font-bold">
          {child.name}, {ageText}
        </h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className={`rounded-full px-3 py-1.5 ${child.allergies ? "bg-[#E5484D] font-semibold" : "bg-white/10"}`}>
            {t.allergy}: {child.allergies || t.noAllergy}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">{t.birthDate}: {child.birthDate.toISOString().slice(0, 10).split("-").reverse().join(".")}</span>
        </div>
      </header>

      <div className="grid grid-cols-3 gap-3 px-4">
        <Tile label={t.maxTemp} value={report.maxTemp ? formatTemp(report.maxTemp.tenths) : "—"} sub={report.maxTemp ? when(report.maxTemp.at, t) : ""} danger={!!report.maxTemp && report.maxTemp.tenths >= FEVER} />
        <Tile label={t.feverSince} value={report.feverSince ? when(report.feverSince, t) : "—"} sub="" />
        <Tile label={t.meds} value={t.medTimes(report.medCount)} sub={uniqueNames(report.meds.map((m) => m.name)).join(", ")} />
      </div>

      <section className="mx-4 rounded-[20px] bg-surface p-4 shadow-card">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">{t.chartTitle}</h2>
          <span className="text-xs text-sub">{t.chartLegend}</span>
        </div>
        <TempChart report={report} from={from} to={now} t={t} />
      </section>

      <section className="mx-4 flex flex-col gap-3">
        <h2 className="px-1 font-semibold">{t.reportFrom}</h2>
        {report.days.length === 0 && <p className="rounded-[20px] bg-surface p-5 text-sub shadow-card">{t.noData}</p>}
        {report.days.map((d) => (
          <div key={d.key} className="overflow-hidden rounded-[20px] bg-surface shadow-card">
            <div className="border-b border-line bg-tile px-4 py-2 text-sm font-semibold">{dayTitle(d.key, t)}</div>
            <ul>
              {d.entries.map((e) => (
                <li key={e.id} className="flex items-start gap-3 border-b border-line px-4 py-2.5 last:border-0">
                  <span className="w-12 flex-none pt-0.5 text-sm text-sub">{timeOf(e.at)}</span>
                  <span className="pt-0.5"><Icon name={e.type} size={18} color={GLYPH[e.type]} /></span>
                  <span className="min-w-0 flex-1">
                    <span className={`block ${e.type === "TEMP" && (e.tempTenths ?? 0) >= FEVER ? "font-semibold text-danger" : ""}`}>{entryTitle(e, t, now)}</span>
                    {e.note && e.type !== "OTHER" && <span className="block text-sm text-sub">{e.note}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <p className="px-5 text-center text-xs text-sub">{t.reportFoot}</p>
    </div>
  );
}

function when(d: Date, t: Dict) {
  const k = dayKey(d);
  return `${Number(k.slice(8))} ${t.monthsGen[Number(k.slice(5, 7)) - 1].slice(0, 3)}, ${timeOf(d)}`;
}

function dayTitle(key: string, t: Dict) {
  const d = new Date(key + "T00:00:00Z");
  return `${t.weekdays[d.getUTCDay()]}, ${t.dayLabel(d.getUTCDate(), t.monthsGen[d.getUTCMonth()])}`.replace(/^./, (c) => c.toUpperCase());
}

function uniqueNames(list: string[]) {
  return [...new Set(list.map((n) => n.split(" ")[0]))].slice(0, 3);
}

function Tile({ label, value, sub, danger }: { label: string; value: string; sub: string; danger?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] bg-surface p-4 shadow-card">
      <span className="text-xs text-sub">{label}</span>
      <span className={`text-xl font-semibold leading-tight ${danger ? "text-danger" : ""}`}>{value}</span>
      {sub && <span className="line-clamp-2 text-xs text-sub">{sub}</span>}
    </div>
  );
}

function TempChart({ report, from, to, t }: { report: ReturnType<typeof buildReport>; from: Date; to: Date; t: Dict }) {
  const W = 640, H = 220;
  const g = chartGeometry(report.temps, from, to, W, H);
  const days = Array.from({ length: REPORT_DAYS }, (_, i) => dayRange(addDays(dayKey(from), i)).start);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${t.chartTitle}: ${report.temps.map((p) => formatTemp(p.tenths)).join(", ") || t.noData}`}>
      {[360, 380, 400].map((v) => (
        <g key={v}>
          <line x1={28} x2={W - 8} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" strokeDasharray={v === 380 ? "4 4" : undefined} />
          <text x={0} y={g.y(v) + 4} fontSize="11" fill="var(--sub)">{v / 10}°</text>
        </g>
      ))}
      {days.map((d) => (
        <g key={d.toISOString()}>
          <line x1={g.x(d)} x2={g.x(d)} y1={8} y2={H - 20} stroke="var(--line)" />
          <text x={g.x(d) + 4} y={H - 4} fontSize="11" fill="var(--sub)">{Number(dayKey(d).slice(8))} {t.monthsGen[Number(dayKey(d).slice(5, 7)) - 1].slice(0, 3)}</text>
        </g>
      ))}
      {report.meds.map((m, i) => (
        <rect key={i} x={g.x(m.at) - 5} y={H - 34} width={10} height={10} rx={2} fill="var(--g-med)" />
      ))}
      <path d={g.line} fill="none" stroke="var(--g-temp)" strokeWidth={2.5} strokeLinejoin="round" />
      {g.pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={4} fill="var(--surface)" stroke="var(--g-temp)" strokeWidth={2} />
      ))}
    </svg>
  );
}
