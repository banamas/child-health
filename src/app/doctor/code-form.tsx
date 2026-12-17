"use client";

import { useActionState } from "react";
import { enterDoctorCode, type CodeState } from "@/app/actions/doctor";
import { dict, type Lang } from "@/lib/i18n";

export function CodeForm({ lang }: { lang: Lang }) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(enterDoctorCode, {} as CodeState);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input
        name="code"
        inputMode="numeric"
        autoComplete="off"
        placeholder="000 000 000"
        required
        autoFocus
        aria-label={t.doctorLogin}
        className="h-16 w-full rounded-[14px] border border-line bg-surface px-4 text-center text-3xl tracking-widest outline-none focus:border-ink"
      />
      {state.error && <p role="alert" className="text-sm text-danger">{state.error === "too_many" ? t.errTooMany : t.errDoctorCode}</p>}
      <button disabled={pending} className="min-h-14 rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-50">
        {t.open}
      </button>
    </form>
  );
}
