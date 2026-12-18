import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { markRecovered, reopenIllness } from "@/app/actions/illness";
import { BottomNav } from "@/components/bottom-nav";
import { Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";
import { TempChart } from "@/components/temp-chart";
import { findChildForUser } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { db } from "@/lib/db";
import { formatTemp } from "@/lib/entries";
import { dict, type Dict } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";
import { LOOKBACK_MS, findIllness, perDay } from "@/lib/illness";
import { getLang } from "@/lib/lang";
import { FEVER, buildReport } from "@/lib/report";
import { addDays, ageOf, dayKey, dayRange, timeOf } from "@/lib/time";
import { Questions } from "../doctor/questions";

export default function IllnessPage(props: PageProps<"/c/[childId]/illness">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <Illness {...props} />
    </Suspense>
  );
}

const when = (d: Date, t: Dict) => `${Number(dayKey(d).slice(8))} ${t.monthsGen[Number(dayKey(d).slice(5, 7)) - 1].slice(0, 3)}, ${timeOf(d)}`;

async function Illness({ params }: PageProps<"/c/[childId]/illness">) {
  const { childId } = await params;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();

  const now = new Date();
  const [rows, questions, lang] = await Promise.all([
    db.entry.findMany({
      where: { childId, deletedAt: null, at: { gte: new Date(now.getTime() - LOOKBACK_MS), lte: now } },
      orderBy: { at: "asc" },
    }),
    db.question.findMany({ where: { childId, doneAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, text: true } }),
    getLang(),
  ]);
  const t = dict(lang);
  const m = more(lang);
  const illness = findIllness(rows, now, child.recoveredAt);
  const age = ageOf(child.birthDate, now);
  const ageText = [age.years ? t.years(age.years) : "", age.months || !age.years ? t.months(age.months) : ""].filter(Boolean).join(" ");

  // Период: с первого дня болезни до сегодня (или до выздоровления), от 3 до 7 дней.
  const end = illness.state === "recovered" ? illness.end : now;
  const span = illness.state === "none" ? 3 : Math.round((Date.parse(dayKey(end)) - Date.parse(dayKey(illness.start))) / 86_400_000) + 1;
  const days = Math.min(7, Math.max(3, span));
  const from = dayRange(addDays(dayKey(end), -(days - 1))).start;
  const inRange = rows.filter((r) => r.at >= from && r.at <= end);
  const report = buildReport(inRange.filter((r) => r.type === "TEMP" || r.type === "MED"));
  const last = report.temps.at(-1);
  const tableKeys = [-2, -1, 0].map((d) => addDays(dayKey(end), d));
  const table = perDay(inRange, tableKeys);
  const todayKey = dayKey(now);
  const head = (k: string) => (k === todayKey ? m.todayShort : `${Number(k.slice(8))} ${t.monthsGen[Number(k.slice(5, 7)) - 1].slice(0, 3)}`);

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-bg px-4 pt-3">
      <header className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-sub">{child.name} · {ageText}</div>
          <h1 className="text-[28px] font-bold leading-tight">{m.illness}</h1>
        </div>
        <LangSwitch lang={lang} />
        <Link href="/memo" aria-label={t.memo} className="flex h-11 items-center gap-1.5 rounded-full bg-danger/12 px-3.5 font-semibold text-danger">
          <Icon name="phone" size={16} /> {t.call103}
        </Link>
      </header>

      {illness.state === "none" ? (
        <section className="flex flex-col gap-2 rounded-[20px] bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2 font-semibold">
            <Icon name="check" color="var(--g-med)" /> {m.noIllness}
          </div>
          <p className="text-sm text-sub">{m.noIllnessLead}</p>
        </section>
      ) : (
        <section className="flex items-center gap-3 rounded-[20px] bg-surface p-4 shadow-card">
          <div className="min-w-0 flex-1">
            <div className="font-semibold">{m.sickSince(when(illness.start, t))}</div>
            {illness.state === "recovered" && <div className="text-sm text-sub">{m.recoveredOn(when(illness.end, t))}</div>}
          </div>
          {illness.state === "sick" ? (
            <span className="rounded-full bg-danger/12 px-3 py-1.5 text-sm font-semibold text-danger">{m.illnessDay(illness.day)}</span>
          ) : (
            <span className="rounded-full bg-tile px-3 py-1.5 text-sm font-semibold text-sub">{m.recovered}</span>
          )}
        </section>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Tile label={t.maxTemp} value={report.maxTemp ? formatTemp(report.maxTemp.tenths) : "—"} danger={!!report.maxTemp && report.maxTemp.tenths >= FEVER} />
        <Tile label={m.meds} value={t.medTimes(report.medCount)} />
        <Tile label={m.now} value={last ? formatTemp(last.tenths) : "—"} sub={last ? timeOf(last.at) : undefined} danger={!!last && last.tenths >= FEVER} />
      </div>

      <section className="rounded-[20px] bg-surface p-4 shadow-card">
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="font-semibold">{m.temperature}</h2>
          <span className="text-xs text-sub">{t.chartLegend}</span>
        </div>
        <TempChart report={report} from={from} to={end} days={days} t={t} width={360} />
      </section>

      <section className="rounded-[20px] bg-surface p-4 shadow-card">
        <h2 className="mb-2 font-semibold">{m.perDay}</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-sub">
              <th className="py-1.5 text-left font-normal" />
              {table.map((r) => (
                <th key={r.key} className="py-1.5 text-right font-medium">{head(r.key)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Row label={m.rowMaxTemp} cells={table.map((r) => ({ v: r.maxTemp != null ? formatTemp(r.maxTemp) : "—", danger: (r.maxTemp ?? 0) >= FEVER }))} />
            <Row label={m.rowWet} cells={table.map((r) => ({ v: String(r.wet) }))} />
            <Row label={m.rowMeds} cells={table.map((r) => ({ v: String(r.meds) }))} />
            <Row label={m.rowAppetite} cells={table.map((r) => ({ v: r.appetite === "good" ? m.appetiteGood : r.appetite === "little" ? m.appetiteLittle : "—", warn: r.appetite === "little" }))} />
          </tbody>
        </table>
      </section>

      <Questions lang={lang} childId={childId} items={questions} lead={m.questionsIllness} />

      <Link href="/memo" className="flex min-h-14 items-center gap-3 rounded-[20px] bg-surface px-4 py-3 shadow-card">
        <span className="flex size-10 flex-none items-center justify-center rounded-[12px] bg-danger/12 text-danger">
          <Icon name="alert" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{m.memoCard}</span>
          <span className="block text-sm text-sub">{m.memoCardSub}</span>
        </span>
        <Icon name="right" color="var(--faint)" />
      </Link>

      {illness.state === "sick" && (
        <form action={markRecovered.bind(null, childId)}>
          <button className="flex min-h-14 w-full items-center justify-center gap-2 rounded-[14px] bg-primary font-semibold text-on-primary">
            <Icon name="check" /> {m.markRecovered}
          </button>
        </form>
      )}
      {illness.state === "recovered" && (
        <form action={reopenIllness.bind(null, childId)} className="flex min-h-14 items-center justify-between gap-2 rounded-[14px] bg-surface px-4 shadow-card">
          <span className="text-sub">{m.illnessClosed}</span>
          <button className="min-h-11 rounded-[12px] bg-tile px-4 font-semibold">{m.reopen}</button>
        </form>
      )}

      <BottomNav childId={childId} current="illness" lang={lang} />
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

function Row({ label, cells }: { label: string; cells: { v: string; danger?: boolean; warn?: boolean }[] }) {
  return (
    <tr className="border-t border-line">
      <td className="py-2 text-sub">{label}</td>
      {cells.map((c, i) => (
        <td key={i} className={`py-2 text-right font-medium ${c.danger ? "text-danger" : c.warn ? "text-[var(--g-food)]" : ""}`}>{c.v}</td>
      ))}
    </tr>
  );
}
