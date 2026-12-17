"use client";

import { useActionState } from "react";
import { saveName } from "@/app/actions/profile";
import { dict, type Lang } from "@/lib/i18n";

export function NameForm({ lang, name }: { lang: Lang; name: string }) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(saveName, {});
  return (
    <form action={action} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">{t.yourName}</span>
        <input name="name" defaultValue={name} maxLength={40} className="h-13 rounded-[14px] border border-line bg-surface px-4 outline-none focus:border-ink" />
      </label>
      <span className="text-xs text-sub">{t.yourNameHint}</span>
      <button disabled={pending} className="min-h-12 rounded-[14px] bg-primary font-semibold text-on-primary">{state.ok ? t.savedOk : t.save}</button>
    </form>
  );
}
