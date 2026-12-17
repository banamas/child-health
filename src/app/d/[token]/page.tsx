import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { GLYPH, Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";
import { getCurrentUser } from "@/lib/auth";
import { formatCm, formatDay, formatKg } from "@/lib/card";
import { creditClinicOpen } from "@/lib/clinic";
import { db } from "@/lib/db";
import { DOCTOR_COOKIE, findAccessById, findAccessByToken, markViewed, readPass } from "@/lib/doctor";
import { entryTitle, formatTemp, type EntryView } from "@/lib/entries";
import { dict, type Dict } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";
import { getLang } from "@/lib/lang";
import { REPORT_DAYS, buildReport, FEVER } from "@/lib/report";
import { TempChart } from "@/components/temp-chart";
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
  // Врач клиники, вошедший со своего телефона, получает отчёт в счёт клиники.
  const viewer = await getCurrentUser();
  if (viewer) await creditClinicOpen(access.id, viewer.phone);
  const m = more(lang);

  const today = dayKey(now);
  const from = dayRange(addDays(today, -(REPORT_DAYS - 1))).start;
  const [child, rows, lastGrowth, vaccines, questions] = await Promise.all([
    db.child.findUniqueOrThrow({ where: { id: access.childId } }),
    db.entry.findMany({
      where: { childId: access.childId, deletedAt: null, at: { gte: from, lte: now } },
      orderBy: { at: "asc" },
      include: { photos: { where: { deletedAt: null }, orderBy: { createdAt: "asc" }, select: { id: true } } },
    }),
    db.measurement.findFirst({ where: { childId: access.childId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    db.vaccination.findMany({ where: { childId: access.childId }, orderBy: { date: "asc" } }),
    db.question.findMany({ where: { childId: access.childId, doneAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, text: true } }),
  ]);
  const growth = (w: number | null, h: number | null) =>
    [w !== null ? `${formatKg(w)} ${m.kg}` : "", h !== null ? `${formatCm(h)} ${m.cm}` : ""].filter(Boolean).join(", ");
  const entries: EntryView[] = rows.map((e) => ({ ...e, type: e.type }));
  const photosOf = new Map(rows.map((e) => [e.id, e.photos.map((p) => p.id)]));
  const photoUrl = (id: string, full = false) => `/d/${token}/photos/${id}${full ? "?size=full" : ""}`;
  const gallery = [...rows].reverse().flatMap((e) => e.photos.map((p) => ({ id: p.id, entry: e })));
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

      {questions.length > 0 && (
        <section className="mx-4 rounded-[20px] border-2 border-[#F5A524] bg-surface p-4 shadow-card">
          <h2 className="mb-2 font-semibold">{m.questionsFromParents}</h2>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            {questions.map((q) => <li key={q.id}>{q.text}</li>)}
          </ol>
        </section>
      )}

      <section className="mx-4 rounded-[20px] bg-surface p-4 shadow-card">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">{t.chartTitle}</h2>
          <span className="text-xs text-sub">{t.chartLegend}</span>
        </div>
        <TempChart report={report} from={from} to={now} days={REPORT_DAYS} t={t} />
      </section>

      {gallery.length > 0 && (
        <section className="mx-4 rounded-[20px] bg-surface p-4 shadow-card">
          <h2 className="mb-3 font-semibold">{t.photosFromParents}</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {gallery.map((g) => (
              <a key={g.id} href={photoUrl(g.id, true)} target="_blank" rel="noreferrer" className="flex flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- закрытые фото, отдаются с проверкой доступа */}
                <img src={photoUrl(g.id)} alt={entryTitle(g.entry, t, now)} className="aspect-square w-full rounded-[12px] object-cover" />
                <span className="truncate text-xs font-medium">{entryTitle(g.entry, t, now)}</span>
                <span className="text-xs text-sub">{when(g.entry.at, t)}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="mx-4 rounded-[20px] bg-surface p-4 shadow-card">
        <h2 className="mb-2 font-semibold">{t.card}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-sub">{m.bloodType}</dt>
          <dd>{child.bloodType ?? "—"}</dd>
          <dt className="text-sub">{m.chronic}</dt>
          <dd>{child.chronic ?? "—"}</dd>
          <dt className="text-sub">{m.born}</dt>
          <dd>{growth(child.birthWeightG, child.birthHeightCm) || "—"}</dd>
          <dt className="text-sub">{m.lastGrowth}</dt>
          <dd>{lastGrowth ? `${growth(lastGrowth.weightG, lastGrowth.heightCm === null ? null : Number(lastGrowth.heightCm))} (${formatDay(lastGrowth.date)})` : "—"}</dd>
          <dt className="text-sub">{m.vaccines}</dt>
          <dd>{vaccines.length ? vaccines.map((v) => `${v.name} ${formatDay(v.date)}`).join("; ") : "—"}</dd>
        </dl>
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
                    {(photosOf.get(e.id)?.length ?? 0) > 0 && (
                      <span className="mt-1.5 flex gap-1.5">
                        {photosOf.get(e.id)!.map((id) => (
                          <a key={id} href={photoUrl(id, true)} target="_blank" rel="noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element -- закрытые фото */}
                            <img src={photoUrl(id)} alt="" className="size-14 rounded-[8px] object-cover" />
                          </a>
                        ))}
                      </span>
                    )}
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
