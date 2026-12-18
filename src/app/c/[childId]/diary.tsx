"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import {
  addEntry,
  deleteEntry,
  endSleep,
  reopenSleep,
  restoreEntry,
  startSleep,
  updateEntry,
  type ActionResult,
} from "@/app/actions/entries";
import { addPhoto, deletePhoto } from "@/app/actions/photos";
import { GLYPH, Icon, type IconName } from "@/components/icon";
import { resizeForUpload } from "@/lib/resize-image";
import { LangSwitch } from "@/components/lang-switch";
import { ViewsNav } from "@/components/views-nav";
import { BottomNav } from "@/components/bottom-nav";
import { DIAPER_KINDS, STOOL_KINDS, SYMPTOMS, TEMP_MAX, TEMP_MIN, entryTitle, formatTemp, type EntryTypeName } from "@/lib/entries";
import { dict, type Dict, type Lang } from "@/lib/i18n";
import { ageOf, dayKey, timeOf } from "@/lib/time";

export type DiaryEntry = {
  id: string;
  type: EntryTypeName;
  at: string;
  endAt: string | null;
  tempTenths: number | null;
  medName: string | null;
  medDose: string | null;
  data: unknown;
  note: string | null;
  author: string | null; // null — запись сделал текущий пользователь
  photoIds: string[];
};

type Props = {
  lang: Lang;
  child: { id: string; name: string; birthDate: string };
  day: string;
  today: string;
  prevDay: string;
  nextDay: string | null;
  entries: DiaryEntry[];
  sleepingSince: string | null;
  lastTemp: { tenths: number; at: string } | null;
  lastMed: { name: string; at: string } | null;
  recentMeds: { name: string; dose: string }[];
  childrenList: { id: string; name: string }[];
  isClinic: boolean;
};

type Sheet = null | "menu" | "more" | "TEMP" | "MED" | "FOOD" | "DIAPER" | "STOOL" | "SYMPTOM" | "OTHER" | { edit: DiaryEntry };
type Toast = { text: string; undo?: () => Promise<ActionResult> } | null;

const btnPrimary = "min-h-14 w-full rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-50";
const field = "h-13 w-full rounded-[14px] border border-line bg-surface px-4 text-base outline-none focus:border-ink";

export function Diary(p: Props) {
  const t = dict(p.lang);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [pending, start] = useTransition();
  const night = useSyncExternalStore(subscribeTheme, () => document.documentElement.dataset.theme === "night", () => false);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(id);
  }, [toast]);

  const toggleNight = () => {
    const next = night ? "day" : "night";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  };

  // Сохранить и показать «Записано · Отменить».
  const run = (action: () => Promise<ActionResult>, text: string, undo?: (id: string) => Promise<ActionResult>) =>
    start(async () => {
      const r = await action();
      setSheet(null);
      if (r.ok) {
        const id = r.id;
        setToast({ text, undo: undo && id ? () => undo(id) : undefined });
      } else {
        setToast({ text: t.errGeneric });
      }
    });

  const save = (input: Record<string, unknown>) => run(() => addEntry(p.child.id, input), t.saved, deleteEntry);

  const age = ageOf(new Date(p.child.birthDate), new Date());
  const ageText = [age.years ? t.years(age.years) : "", age.months || !age.years ? t.months(age.months) : ""].filter(Boolean).join(" ");
  const isToday = p.day === p.today;
  // Названия дней и месяцев свои: в браузерах и на сервере казахская локаль есть не везде.
  const d0 = new Date(p.day + "T00:00:00Z");
  const dayName = t.dayLabel(d0.getUTCDate(), t.monthsGen[d0.getUTCMonth()]);
  const dateLine = `${t.weekdays[d0.getUTCDay()]}, ${dayName}`;

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-bg">
      {/* Шапка */}
      <header className="flex items-center gap-2 px-4 pb-2 pt-3">
        <button type="button" onClick={() => setSheet("menu")} aria-label={t.menu} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
          <Avatar name={p.child.name} />
          <div className="min-w-0">
            <div className="flex items-center gap-1 truncate font-semibold">
              {p.child.name} <Icon name="down" size={16} color="var(--sub)" />
            </div>
            <div className="truncate text-xs text-sub">{ageText}</div>
          </div>
        </button>
        <LangSwitch lang={p.lang} />
        <button type="button" onClick={toggleNight} aria-label={night ? t.nightOff : t.nightOn} className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
          <Icon name={night ? "sun" : "SLEEP"} />
        </button>
        <Link href="/memo" aria-label={t.memo} className="flex h-11 items-center gap-1.5 rounded-full bg-danger/12 px-3.5 font-semibold text-danger">
          <Icon name="phone" size={16} /> {t.call103}
        </Link>
      </header>

      <main className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]">
        <ViewsNav childId={p.child.id} current="day" t={t} />

        {/* Дата */}
        <div className="flex items-end justify-between pt-1">
          <div>
            <div className="text-sm text-sub first-letter:uppercase">{dateLine}</div>
            <h1 className="text-[28px] font-bold leading-tight">{isToday ? t.today : dayName}</h1>
          </div>
          <nav className="flex rounded-full bg-surface p-1 shadow-card">
            <Link href={`/c/${p.child.id}?day=${p.prevDay}`} aria-label={t.prevDay} className="flex size-10 items-center justify-center rounded-full">
              <Icon name="left" />
            </Link>
            {p.nextDay ? (
              <Link href={p.nextDay === p.today ? `/c/${p.child.id}` : `/c/${p.child.id}?day=${p.nextDay}`} aria-label={t.nextDay} className="flex size-10 items-center justify-center rounded-full">
                <Icon name="right" />
              </Link>
            ) : (
              <span aria-hidden className="flex size-10 items-center justify-center text-faint"><Icon name="right" /></span>
            )}
          </nav>
        </div>

        {/* Спит сейчас */}
        {p.sleepingSince && (
          <div className="flex items-center gap-3 rounded-[20px] bg-surface p-4 shadow-card">
            <Icon name="SLEEP" color={GLYPH.SLEEP} size={22} />
            <div className="flex-1 font-semibold">{t.sleepingSince(timeOf(new Date(p.sleepingSince)))}</div>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => endSleep(p.child.id), t.saved, reopenSleep)}
              className="min-h-11 rounded-[12px] bg-primary px-4 font-semibold text-on-primary"
            >
              {t.wakeUp}
            </button>
          </div>
        )}

        {/* Последняя температура и лекарство */}
        <div className="grid grid-cols-2 rounded-[20px] bg-surface shadow-card">
          <Link href={`/c/${p.child.id}/illness`} className="block">
          <Status color={GLYPH.TEMP} label={t.types.TEMP} value={p.lastTemp ? formatTemp(p.lastTemp.tenths) : "—"} sub={p.lastTemp ? t.atTime(timeOf(new Date(p.lastTemp.at))) : ""} />
          </Link>
          <div className="border-l border-line">
            <Status color={GLYPH.MED} label={t.types.MED} value={p.lastMed ? timeAgoShort(p.lastMed.at, t) : "—"} sub={p.lastMed ? [minutesAgo(p.lastMed.at) >= 1 ? t.ago : "", p.lastMed.name].filter(Boolean).join(" · ") : ""} />
          </div>
        </div>

        {/* Врачу: QR-код на приёме */}
        <Link href={`/c/${p.child.id}/doctor`} className="flex min-h-14 items-center gap-3 rounded-[20px] bg-surface px-4 py-3 shadow-card">
          <span className="flex size-10 items-center justify-center rounded-[12px] bg-brand text-white">
            <Icon name="qr" />
          </span>
          <span className="flex-1 font-semibold">{t.doctorTitle}</span>
          <Icon name="right" color="var(--faint)" />
        </Link>

        {/* Записи */}
        <div className="flex items-baseline justify-between px-1 pt-2">
          <h2 className="font-semibold">{t.entries}</h2>
          <span className="text-sm text-sub">{t.entriesCount(p.entries.length)}</span>
        </div>
        {p.entries.length === 0 ? (
          <p className="rounded-[20px] bg-surface p-5 text-sub shadow-card">{t.noEntries}</p>
        ) : (
          <ul className="overflow-hidden rounded-[20px] bg-surface shadow-card">
            {p.entries.map((e) => (
              <li key={e.id} className="border-b border-line last:border-0">
                <button type="button" onClick={() => setSheet({ edit: e })} className="flex w-full items-center gap-3 px-3 py-3 text-left">
                  <span className="flex size-10 flex-none items-center justify-center rounded-[12px] bg-tile">
                    <Icon name={e.type} color={GLYPH[e.type]} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{entryTitle(toView(e), t)}</span>
                    {(e.author || e.photoIds.length > 0 || (e.note && e.type !== "OTHER")) && (
                      <span className="flex items-center gap-1 truncate text-xs text-sub">
                        {e.photoIds.length > 0 && (
                          <span className="flex items-center gap-0.5" aria-label={t.hasPhoto}>
                            <Icon name="camera" size={13} />
                            {e.photoIds.length > 1 && e.photoIds.length}
                          </span>
                        )}
                        <span className="truncate">{[e.author, e.type !== "OTHER" ? e.note : null].filter(Boolean).join(" · ")}</span>
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-sub">{timeOf(new Date(e.at))}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!isToday && (
          <Link href={`/c/${p.child.id}`} className="mt-2 flex min-h-14 items-center justify-center rounded-[14px] bg-primary font-semibold text-on-primary">
            {t.backToday}
          </Link>
        )}
      </main>

      {/* Уведомление с «Отменить» */}
      {toast && (
        <div role="status" className="mx-4 mb-2 flex items-center gap-3 rounded-[14px] bg-toast px-4 py-3 text-white">
          <Icon name="check" color="#3DD68C" size={18} stroke={2.4} />
          <span className="flex-1">{toast.text}</span>
          {toast.undo && (
            <button type="button" className="font-semibold" onClick={() => { const u = toast.undo!; setToast(null); start(async () => { await u(); }); }}>
              {t.undo}
            </button>
          )}
        </div>
      )}

      {/* Быстрые кнопки */}
      {isToday && (
        <div className="grid grid-cols-5 gap-2 border-t border-line bg-bg px-3 pb-3 pt-3">
          <Quick icon="TEMP" label={t.quick.TEMP} onClick={() => setSheet("TEMP")} />
          <Quick icon="MED" label={t.quick.MED} onClick={() => setSheet("MED")} />
          {p.sleepingSince ? (
            <Quick icon="sun" color={GLYPH.SLEEP} label={t.wakeUp} disabled={pending} onClick={() => run(() => endSleep(p.child.id), t.saved, reopenSleep)} />
          ) : (
            <Quick icon="SLEEP" label={t.quick.SLEEP} disabled={pending} onClick={() => run(() => startSleep(p.child.id), t.saved, deleteEntry)} />
          )}
          <Quick icon="FOOD" label={t.quick.FOOD} onClick={() => setSheet("FOOD")} />
          <Quick icon="more" label={t.more} primary onClick={() => setSheet("more")} />
        </div>
      )}

      <BottomNav childId={p.child.id} current="diary" lang={p.lang} sticky={false} />

      {sheet && (
        <SheetView menu={{ childId: p.child.id, children: p.childrenList, isClinic: p.isClinic }} t={t} sheet={typeof sheet === "object" ? { edit: p.entries.find((e) => e.id === sheet.edit.id) ?? sheet.edit } : sheet} pending={pending} onClose={() => setSheet(null)} setSheet={setSheet} save={save} run={run} recentMeds={p.recentMeds} day={p.day} />
      )}
    </div>
  );
}

// Тема хранится в атрибуте <html data-theme>, следим за его изменением.
function subscribeTheme(onChange: () => void) {
  const o = new MutationObserver(onChange);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => o.disconnect();
}

function toView(e: DiaryEntry) {
  return { ...e, at: new Date(e.at), endAt: e.endAt ? new Date(e.endAt) : null };
}

function minutesAgo(iso: string) {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
}

function timeAgoShort(iso: string, t: Dict) {
  const m = minutesAgo(iso);
  if (m < 1) return "<1 мин";
  if (m < 60) return `${m} мин`;
  return `${Math.floor(m / 60)} ${t.hoursShort}`;
}

function Status({ color, label, value, sub }: { color: string; label: string; value: string; sub: string }) {
  return (
    <div className="flex flex-col gap-1 p-4">
      <span className="flex items-center gap-1.5 text-xs text-sub">
        <span className="size-1.5 rounded-full" style={{ background: color }} /> {label}
      </span>
      <span className="text-[28px] font-semibold leading-tight">{value}</span>
      <span className="line-clamp-2 text-xs text-sub">{sub}</span>
    </div>
  );
}

function Quick({ icon, label, onClick, primary, disabled, color }: { icon: IconName; label: string; onClick: () => void; primary?: boolean; disabled?: boolean; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-[16px] text-[11px] font-medium shadow-card disabled:opacity-60 ${primary ? "bg-primary text-on-primary" : "bg-surface text-ink"}`}
    >
      <Icon name={icon} size={22} color={primary ? "currentColor" : color ?? GLYPH[icon] ?? "currentColor"} />
      <span className="max-w-full truncate px-1">{label}</span>
    </button>
  );
}

type SheetProps = {
  t: Dict;
  sheet: Exclude<Sheet, null>;
  pending: boolean;
  onClose: () => void;
  setSheet: (s: Sheet) => void;
  save: (input: Record<string, unknown>) => void;
  run: (action: () => Promise<ActionResult>, text: string, undo?: (id: string) => Promise<ActionResult>) => void;
  recentMeds: { name: string; dose: string }[];
  day: string;
  menu: { childId: string; children: { id: string; name: string }[]; isClinic: boolean };
};

function SheetView(s: SheetProps) {
  const { t, sheet } = s;
  const title = typeof sheet === "object" ? t.edit : sheet === "more" ? t.whatElse : sheet === "menu" ? t.switchChild : t.types[sheet];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && s.onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [s]);

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/45" onClick={s.onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-[24px] bg-surface px-5 pb-[max(28px,env(safe-area-inset-bottom))] pt-2"
      >
        <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-line" />
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button type="button" onClick={s.onClose} aria-label={t.close} className="flex size-11 items-center justify-center rounded-full bg-tile">
            <Icon name="close" />
          </button>
        </div>
        {typeof sheet === "object" ? <EditForm {...s} entry={sheet.edit} /> : sheet === "menu" ? <Menu t={t} {...s.menu} /> : <SheetBody {...s} kind={sheet} />}
      </div>
    </div>
  );
}

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <span aria-hidden style={{ width: size, height: size }} className="flex flex-none items-center justify-center rounded-full bg-gradient-to-br from-[#FFB199] to-[#F2706A] font-semibold text-white">
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

function Menu({ t, childId, children, isClinic }: { t: Dict } & SheetProps["menu"]) {
  const row = "flex min-h-14 items-center gap-3 rounded-[14px] px-3 font-medium";
  return (
    <nav className="flex flex-col gap-1">
      {children.map((c) => (
        <Link key={c.id} href={`/c/${c.id}`} aria-current={c.id === childId ? "page" : undefined} className={`${row} ${c.id === childId ? "bg-tile" : ""}`}>
          <Avatar name={c.name} size={32} /> <span className="flex-1">{c.name}</span>
          {c.id === childId && <Icon name="check" size={18} />}
        </Link>
      ))}
      <Link href="/children/new" className={`${row} text-sub`}><Icon name="more" /> {t.addChild}</Link>
      <div className="my-1 h-px bg-line" />
      <Link href={`/c/${childId}/card`} className={row}><Icon name="card" /> {t.card}</Link>
      <Link href={`/c/${childId}/family`} className={row}><Icon name="family" /> {t.family}</Link>
      <Link href="/memo" className={row}><Icon name="phone" /> {t.memo}</Link>
      {isClinic && <Link href="/clinic" className={row}><Icon name="clinic" /> {t.clinicCabinet}</Link>}
      <Link href="/settings" className={row}><Icon name="settings" /> {t.settings}</Link>
    </nav>
  );
}

function SheetBody(s: SheetProps & { kind: Exclude<Sheet, null | "menu" | { edit: DiaryEntry }> }) {
  const { t, kind, save, pending } = s;
  const [temp, setTemp] = useState(375);
  const [medName, setMedName] = useState("");
  const [medDose, setMedDose] = useState("");
  const [foods, setFoods] = useState<string[]>([]);
  const [sym, setSym] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  switch (kind) {
    case "more":
      return (
        <div className="grid grid-cols-2 gap-3">
          {(["DIAPER", "STOOL", "SYMPTOM", "OTHER"] as const).map((k) => (
            <button key={k} type="button" onClick={() => s.setSheet(k)} className="flex min-h-24 flex-col items-start justify-between rounded-[16px] bg-tile p-4 text-left font-semibold">
              <Icon name={k} color={GLYPH[k]} size={22} />
              {t.types[k]}
            </button>
          ))}
        </div>
      );
    case "TEMP":
      return (
        <>
          <div className="flex items-center justify-between py-2">
            <Round label={t.minus} onClick={() => setTemp((v) => Math.max(TEMP_MIN, v - 1))}>−</Round>
            <output aria-live="polite" className="text-6xl font-semibold">{formatTemp(temp)}</output>
            <Round label={t.plus} onClick={() => setTemp((v) => Math.min(TEMP_MAX, v + 1))}>+</Round>
          </div>
          <button type="button" disabled={pending} className={btnPrimary} onClick={() => save({ type: "TEMP", tempTenths: temp })}>
            {t.record} · {formatTemp(temp)}
          </button>
          <p className="text-center text-xs text-sub">{t.timeNote}</p>
        </>
      );
    case "MED":
      return (
        <>
          {s.recentMeds.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm text-sub">{t.medRecent}</span>
              {s.recentMeds.map((m) => (
                <button key={m.name + m.dose} type="button" disabled={pending} onClick={() => save({ type: "MED", medName: m.name, medDose: m.dose || undefined })} className="flex min-h-14 items-center gap-3 rounded-[14px] bg-tile px-4 text-left font-medium">
                  <Icon name="MED" color={GLYPH.MED} /> {m.name} {m.dose}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <input value={medName} onChange={(e) => setMedName(e.target.value)} placeholder={t.medName} maxLength={80} className={field} />
            <input value={medDose} onChange={(e) => setMedDose(e.target.value)} placeholder={t.medDose} maxLength={40} className={`${field} w-32 flex-none`} />
          </div>
          <button type="button" disabled={pending || !medName.trim()} className={btnPrimary} onClick={() => save({ type: "MED", medName, medDose: medDose || undefined })}>
            {t.record}
          </button>
          <p className="text-center text-xs text-sub">{t.doseNote}</p>
        </>
      );
    case "FOOD":
      return (
        <>
          <span className="text-sm text-sub">{t.foodWhat}</span>
          <div className="flex flex-wrap gap-2">
            {t.foods.map((f) => <Chip key={f} on={foods.includes(f)} onClick={() => setFoods(toggle(foods, f))}>{f}</Chip>)}
          </div>
          <span className="text-sm text-sub">{t.foodAmount}</span>
          <div className="grid grid-cols-3 gap-2">
            {(["all", "some", "none"] as const).map((a) => (
              <button key={a} type="button" disabled={pending} onClick={() => save({ type: "FOOD", items: foods, amount: a })} className="min-h-14 rounded-[14px] bg-tile font-semibold first-letter:uppercase">
                {t.amount[a]}
              </button>
            ))}
          </div>
        </>
      );
    case "DIAPER":
      return (
        <div className="grid grid-cols-3 gap-2">
          {DIAPER_KINDS.map((k) => (
            <button key={k} type="button" disabled={pending} onClick={() => save({ type: "DIAPER", kind: k })} className="min-h-16 rounded-[14px] bg-tile font-semibold first-letter:uppercase">
              {t.diaper[k]}
            </button>
          ))}
        </div>
      );
    case "STOOL":
      return (
        <div className="grid grid-cols-2 gap-2">
          {STOOL_KINDS.map((k) => (
            <button key={k} type="button" disabled={pending} onClick={() => save({ type: "STOOL", kind: k })} className="min-h-16 rounded-[14px] bg-tile font-semibold first-letter:uppercase">
              {t.stool[k]}
            </button>
          ))}
        </div>
      );
    case "SYMPTOM":
      return (
        <>
          <div className="flex flex-wrap gap-2">
            {SYMPTOMS.map((k) => <Chip key={k} on={sym.includes(k)} onClick={() => setSym(toggle(sym, k))}>{t.symptoms[k]}</Chip>)}
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.note} maxLength={500} className={field} />
          <button type="button" disabled={pending || (!sym.length && !note.trim())} className={btnPrimary} onClick={() => save({ type: "SYMPTOM", list: sym, note: note || undefined })}>
            {t.record}
          </button>
        </>
      );
    case "OTHER":
      return (
        <>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.otherPlaceholder} maxLength={500} rows={3} autoFocus className="w-full rounded-[14px] border border-line bg-surface p-4 text-base outline-none focus:border-ink" />
          <button type="button" disabled={pending || !note.trim()} className={btnPrimary} onClick={() => save({ type: "OTHER", note })}>
            {t.record}
          </button>
        </>
      );
  }
}

function EditForm(s: SheetProps & { entry: DiaryEntry }) {
  const { t, entry, pending, run } = s;
  const [time, setTime] = useState(timeOf(new Date(entry.at)));
  const [endTime, setEndTime] = useState(entry.endAt ? timeOf(new Date(entry.endAt)) : "");
  const [note, setNote] = useState(entry.note ?? "");
  const entryDay = dayKey(new Date(entry.at));

  return (
    <>
      <div className="flex items-center gap-3 rounded-[14px] bg-tile p-3">
        <Icon name={entry.type} color={GLYPH[entry.type]} />
        <span className="font-medium">{entryTitle(toView(entry), t)}</span>
      </div>
      <div className="flex gap-2">
        <label className="flex flex-1 flex-col gap-1.5">
          <span className="text-sm text-sub">{t.time}</span>
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
        </label>
        {entry.type === "SLEEP" && entry.endAt && (
          <label className="flex flex-1 flex-col gap-1.5">
            <span className="text-sm text-sub">{t.wakeUp}</span>
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={field} />
          </label>
        )}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm text-sub">{t.note}</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={field} />
      </label>
      <Photos t={t} entry={entry} />
      <div className="flex gap-2">
        <button type="button" disabled={pending} onClick={() => run(() => deleteEntry(entry.id), t.deleted, restoreEntry)} className="min-h-14 flex-1 rounded-[14px] bg-tile font-semibold text-danger">
          {t.delete}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => updateEntry(entry.id, { day: entryDay, time, endTime: endTime || undefined, note }), t.saved)}
          className="min-h-14 flex-[2] rounded-[14px] bg-primary font-semibold text-on-primary"
        >
          {t.save}
        </button>
      </div>
    </>
  );
}

function Photos({ t, entry }: { t: Dict; entry: DiaryEntry }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const upload = (file: File) =>
    start(async () => {
      setError(null);
      const fd = new FormData();
      fd.append("photo", await resizeForUpload(file), "photo.jpg");
      const r = await addPhoto(entry.id, fd);
      if (!r.ok) setError(r.error === "too_many" ? t.photoLimit : r.error === "too_big" ? t.photoBig : t.photoBad);
    });
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-sub">{t.photos}</span>
      <div className="grid grid-cols-3 gap-2">
        {entry.photoIds.map((id) => (
          <div key={id} className="relative aspect-square overflow-hidden rounded-[12px] bg-tile">
            <a href={`/api/photos/${id}?size=full`} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- закрытые фото, отдаются с проверкой прав */}
              <img src={`/api/photos/${id}`} alt="" className="size-full object-cover" />
            </a>
            <button
              type="button"
              aria-label={t.removePhoto}
              disabled={busy}
              onClick={() => start(async () => { await deletePhoto(id); })}
              className="absolute right-1 top-1 flex size-8 items-center justify-center rounded-full bg-black/60 text-white"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        ))}
        {entry.photoIds.length < 3 && (
          <label className={`flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-[12px] border border-dashed border-line text-xs font-medium text-sub ${busy ? "opacity-60" : ""}`}>
            <Icon name="camera" size={22} />
            {busy ? t.uploading : t.addPhoto}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) upload(f);
              }}
            />
          </label>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function Round({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex size-16 items-center justify-center rounded-full bg-tile text-3xl font-medium">
      {children}
    </button>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 font-medium first-letter:uppercase ${on ? "border-ink bg-ink text-on-primary" : "border-line text-ink"}`}
    >
      {children}
    </button>
  );
}
