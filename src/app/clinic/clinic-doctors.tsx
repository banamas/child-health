"use client";

import { useActionState, useTransition } from "react";
import { addDoctor, removeDoctor, type DoctorFormState } from "@/app/actions/clinic";
import { type Lang } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";

type Row = { id: string; name: string; specialty: string | null; phone: string; admin: boolean; reports: number };
const field = "h-12 w-full rounded-[12px] border border-line bg-surface px-3 outline-none focus:border-ink";

export function ClinicDoctors({ lang, rows }: { lang: Lang; rows: Row[] }) {
  const m = more(lang);
  const [state, action, pending] = useActionState<DoctorFormState, FormData>(addDoctor, {});
  const [removing, start] = useTransition();
  return (
    <>
      <section className="overflow-hidden rounded-[20px] bg-surface shadow-card">
        <h2 className="border-b border-line px-4 py-3 font-semibold">{m.doctors}</h2>
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.name}{r.admin && <span className="ml-2 text-xs font-normal text-sub">{m.admin}</span>}</span>
                <span className="block text-sm text-sub">{[r.specialty, r.phone].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="whitespace-nowrap rounded-full bg-tile px-3 py-1 text-sm font-medium">{m.reportsShort(r.reports)}</span>
              {!r.admin && (
                <button type="button" disabled={removing} onClick={() => start(() => removeDoctor(r.id))} className="rounded-full px-2 py-2 text-sm text-danger">
                  {m.remove}
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <form key={state.n ?? 0} action={action} className="flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card">
        <h2 className="font-semibold">{m.addDoctor}</h2>
        <input name="name" required maxLength={80} placeholder={m.doctorName} aria-label={m.doctorName} className={field} />
        <div className="grid grid-cols-2 gap-3">
          <input name="specialty" maxLength={60} placeholder={m.specialtyPh} aria-label={m.specialty} className={field} />
          <input name="phone" type="tel" required placeholder="+7 7__ ___ __ __" aria-label={m.phone} className={field} />
        </div>
        {state.error && <p role="alert" className="text-sm text-danger">{state.error === "exists" ? m.doctorExists : m.errDoctor}</p>}
        <button disabled={pending} className="min-h-12 rounded-[14px] bg-primary font-semibold text-on-primary disabled:opacity-50">{m.add}</button>
      </form>
    </>
  );
}
