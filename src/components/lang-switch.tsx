"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLang } from "@/app/actions/auth";
import { dict, type Lang } from "@/lib/i18n";

export function LangSwitch({ lang }: { lang: Lang }) {
  const t = dict(lang);
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={t.langSwitchAria}
      onClick={() =>
        start(async () => {
          const next = lang === "kk" ? "ru" : "kk";
          await setLang(next);
          document.documentElement.lang = next;
          router.refresh();
        })
      }
      className="h-11 min-w-11 rounded-full bg-surface px-3 text-sm font-semibold text-ink shadow-card"
    >
      {t.langSwitch}
    </button>
  );
}
