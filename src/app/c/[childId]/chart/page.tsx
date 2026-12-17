import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GLYPH, Icon } from "@/components/icon";
import { TempChart } from "@/components/temp-chart";
import { ViewsNav } from "@/components/views-nav";
import { findChildForUser, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatTemp } from "@/lib/entries";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { FEVER, buildReport } from "@/lib/report";
import { addDays, dayKey, dayRange, timeOf } from "@/lib/time";

const RANGES = [3, 7] as const;

export default function ChartPage(props: PageProps<"/c/[childId]/chart">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <Chart {...props} />
    </Suspense>
  );
}

async function Chart({ params, searchParams }: PageProps<"/c/[childId]/chart">) {
  const { childId } = await params;
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();

  const days = sp.days === "7" ? 7 : 3;
  const now = new Date();
  const from = dayRange(addDays(dayKey(now), -(days - 1))).start;
  const [rows, lang] = await Promise.all([
    db.entry.findMany({
      where: { childId, deletedAt: null, type: { in: ["TEMP", "MED"] }, at: { gte: from, lte: now } },
      orderBy: { at: "asc" },
    }),
    getLang(),
  ]);
  const t = dict(lang);
  const report = buildReport(rows);
  const last = report.temps.at(-1);

  // Таблица: температура и лекарства вместе, новые сверху.
  const list = [
    ...report.temps.map((p) => ({ at: p.at, type: "TEMP" as const, text: formatTemp(p.tenths), fever: p.tenths >= FEVER })),
    ...report.meds.map((m) => ({ at: m.at, type: "MED" as const, text: m.name, fever: false })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-bg px-4 pb-8 pt-3">
      <ViewsNav childId={childId} current="chart" t={t} />

      <div className="flex items-center justify-between">
        <h1 className="text-[28px] font-bold">{t.types.TEMP}</h1>
        <nav className="flex rounded-full bg-surface p-1 shadow-card">
          {RANGES.map((r) => (
            <Link key={r} href={`/c/${childId}/chart?days=${r}`} aria-current={r === days ? "page" : undefined}
              className={`flex min-h-10 items-center rounded-full px-3 text-sm font-semibold ${r === days ? "bg-primary text-on-primary" : "text-sub"}`}>
              {t.range(r)}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Tile label={t.maxTemp} value={report.maxTemp ? formatTemp(report.maxTemp.tenths) : "—"} danger={!!report.maxTemp && report.maxTemp.tenths >= FEVER} />
        <Tile label={t.meds} value={t.medTimes(report.medCount)} />
        <Tile label={t.latest} value={last ? formatTemp(last.tenths) : "—"} sub={last ? timeOf(last.at) : undefined} />
      </div>

      <section className="rounded-[20px] bg-surface p-4 shadow-card">
        <div className="mb-2 text-right text-xs text-sub">{t.chartLegend}</div>
        <TempChart report={report} from={from} to={now} days={days} t={t} width={360} />
      </section>

      {list.length === 0 ? (
        <p className="rounded-[20px] bg-surface p-5 text-sub shadow-card">{t.noData}</p>
      ) : (
        <ul className="overflow-hidden rounded-[20px] bg-surface shadow-card">
          {list.map((r, i) => (
            <li key={i} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
              <Icon name={r.type} size={18} color={GLYPH[r.type]} />
              <span className={`flex-1 ${r.fever ? "font-semibold text-danger" : ""}`}>{r.text}</span>
              <span className="text-sm text-sub">
                {Number(dayKey(r.at).slice(8))} {t.monthsGen[Number(dayKey(r.at).slice(5, 7)) - 1].slice(0, 3)}, {timeOf(r.at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Tile({ label, value, sub, danger }: { label: string; value: string; sub?: string; danger?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-[20px] bg-surface p-3 shadow-card">
      <span className="text-xs text-sub">{label}</span>
      <span className={`text-xl font-semibold ${danger ? "text-danger" : ""}`}>{value}</span>
      {sub && <span className="text-xs text-sub">{sub}</span>}
    </div>
  );
}
