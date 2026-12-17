"use client";

import { useActionState, useTransition } from "react";
import { addMeasurement, addVaccination, deleteMeasurement, deleteVaccination, saveCard, type FormState } from "@/app/actions/card";
import { Icon } from "@/components/icon";
import { BLOOD_TYPES, formatCm, formatDay, formatKg } from "@/lib/card";
import { type Lang } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";

type Props = {
  lang: Lang;
  childId: string;
  today: string;
  birth: string;
  card: Record<"allergies" | "bloodType" | "chronic" | "birthWeightG" | "birthHeightCm", string>;
  measurements: { id: string; date: string; weightG: number | null; heightCm: number | null }[];
  vaccinations: { id: string; date: string; name: string }[];
};

const field = "h-12 w-full rounded-[12px] border border-line bg-surface px-3 text-base outline-none focus:border-ink";
const label = "flex flex-col gap-1.5 text-sm font-medium";
const btn = "min-h-12 rounded-[14px] bg-primary px-5 font-semibold text-on-primary disabled:opacity-50";
const box = "flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card";

export function CardForms({ lang, childId, today, birth, card, measurements, vaccinations }: Props) {
  const m = more(lang);
  const [cardState, cardAction, cardPending] = useActionState<FormState, FormData>(saveCard.bind(null, childId), {});
  const [gState, gAction, gPending] = useActionState<FormState, FormData>(addMeasurement.bind(null, childId), {});
  const [vState, vAction, vPending] = useActionState<FormState, FormData>(addVaccination.bind(null, childId), {});
  const [delPending, startDel] = useTransition();

  return (
    <>
      <p className="text-sub">{m.cardLead}</p>

      <form action={cardAction} className={box}>
        <h2 className="font-semibold">{m.basics}</h2>
        <label className={label}>
          {m.allergies}
          <input name="allergies" defaultValue={card.allergies} maxLength={200} placeholder={m.allergiesHint} className={field} />
        </label>
        <label className={label}>
          {m.bloodType}
          <select name="bloodType" defaultValue={card.bloodType} className={field}>
            <option value="">{m.unknown}</option>
            {BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
        <label className={label}>
          {m.chronic}
          <textarea name="chronic" defaultValue={card.chronic} maxLength={300} rows={2} className={`${field} h-auto py-2`} />
        </label>
        <div className="grid grid-cols-2 items-end gap-3">
          <label className={label}>
            {m.birthWeight}
            <input name="birthWeightG" defaultValue={card.birthWeightG} inputMode="numeric" placeholder="3400" className={field} />
          </label>
          <label className={label}>
            {m.birthHeight}
            <input name="birthHeightCm" defaultValue={card.birthHeightCm} inputMode="numeric" placeholder="52" className={field} />
          </label>
        </div>
        {cardState.error && <p role="alert" className="text-sm text-danger">{m.errCard}</p>}
        <div className="flex items-center gap-3">
          <button disabled={cardPending} className={btn}>{m.save}</button>
          {cardState.ok && !cardPending && <span role="status" className="flex items-center gap-1 text-sm text-sub"><Icon name="check" size={16} /> {m.saved}</span>}
        </div>
      </form>

      <section className={box}>
        <h2 className="font-semibold">{m.growth}</h2>
        <form key={`g${gState.n ?? 0}`} action={gAction} className="grid grid-cols-[1fr_1fr] gap-3">
          <label className={label}>
            {m.weightKg}
            <input name="weight" inputMode="decimal" placeholder="9,4" className={field} />
          </label>
          <label className={label}>
            {m.heightCm}
            <input name="height" inputMode="decimal" placeholder="76" className={field} />
          </label>
          <label className={label}>
            {m.date}
            <input name="date" type="date" defaultValue={today} min={birth} max={today} required className={field} />
          </label>
          <div className="flex items-end"><button disabled={gPending} className={`${btn} w-full`}>{m.add}</button></div>
          {gState.error && <p role="alert" className="col-span-2 text-sm text-danger">{m.errGrowth}</p>}
        </form>
        {measurements.length === 0 ? (
          <p className="text-sm text-sub">{m.noGrowth}</p>
        ) : (
          <ul className="flex flex-col">
            {measurements.map((r) => (
              <li key={r.id} className="flex items-center gap-3 border-t border-line py-2">
                <span className="w-24 text-sm text-sub">{formatDay(new Date(r.date))}</span>
                <span className="flex-1">
                  {[r.weightG !== null ? `${formatKg(r.weightG)} ${m.kg}` : "", r.heightCm !== null ? `${formatCm(r.heightCm)} ${m.cm}` : ""].filter(Boolean).join(" · ")}
                </span>
                <button type="button" disabled={delPending} aria-label={m.delete} onClick={() => startDel(() => deleteMeasurement(childId, r.id))} className="flex size-10 items-center justify-center rounded-full text-sub">
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={box}>
        <h2 className="font-semibold">{m.vaccines}</h2>
        <form key={`v${vState.n ?? 0}`} action={vAction} className="grid grid-cols-[1fr_auto] gap-3">
          <label className={`${label} col-span-2`}>
            {m.vaccineName}
            <input name="name" list="vaccine-names" maxLength={80} required className={field} />
            <datalist id="vaccine-names">{m.vaccineList.map((v) => <option key={v} value={v} />)}</datalist>
          </label>
          <label className={label}>
            {m.date}
            <input name="date" type="date" defaultValue={today} min={birth} max={today} required className={field} />
          </label>
          <div className="flex items-end"><button disabled={vPending} className={btn}>{m.add}</button></div>
          {vState.error && <p role="alert" className="col-span-2 text-sm text-danger">{m.errVaccine}</p>}
        </form>
        {vaccinations.length === 0 ? (
          <p className="text-sm text-sub">{m.noVaccines}</p>
        ) : (
          <ul className="flex flex-col">
            {vaccinations.map((v) => (
              <li key={v.id} className="flex items-center gap-3 border-t border-line py-2">
                <span className="w-24 text-sm text-sub">{formatDay(new Date(v.date))}</span>
                <span className="flex-1">{v.name}</span>
                <button type="button" disabled={delPending} aria-label={m.delete} onClick={() => startDel(() => deleteVaccination(childId, v.id))} className="flex size-10 items-center justify-center rounded-full text-sub">
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
