"use client";

import { useActionState } from "react";
import { createChild, type ChildState } from "@/app/actions/child";
import { dict, type Lang } from "@/lib/i18n";

const input = "h-14 w-full rounded-[14px] border border-line bg-surface px-4 text-lg outline-none focus:border-ink";

export function ChildForm({ lang, today }: { lang: Lang; today: string }) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(createChild, {} as ChildState);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.childName}</span>
        <input name="name" required maxLength={40} autoComplete="off" className={input} />
      </label>
      {state.error === "name" && <p role="alert" className="text-sm text-danger">{t.errName}</p>}
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.birthDate}</span>
        <input name="birthDate" type="date" required max={today} className={input} />
      </label>
      {state.error === "birth" && <p role="alert" className="text-sm text-danger">{t.errBirth}</p>}
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.allergies}</span>
        <input name="allergies" maxLength={200} className={input} />
      </label>
      <button disabled={pending} className="mt-2 h-14 w-full rounded-[14px] bg-primary text-base font-semibold text-on-primary disabled:opacity-60">
        {t.save}
      </button>
    </form>
  );
}
