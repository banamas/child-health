import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";
import { dict } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";
import { getLang } from "@/lib/lang";

export const metadata: Metadata = { title: "103" };

// Памятка открыта без входа: она нужна и бабушке, и няне.
export default function MemoPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-10 pt-3">
      <Suspense>
        <Memo />
      </Suspense>
    </main>
  );
}

async function Memo() {
  const lang = await getLang();
  const t = dict(lang);
  const m = more(lang);
  return (
    <>
      <header className="flex items-center gap-3">
        <Link href="/" aria-label={t.back} className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
          <Icon name="left" />
        </Link>
        <h1 className="flex-1 text-xl font-semibold">{m.memoTitle}</h1>
        <LangSwitch lang={lang} />
      </header>
      <p className="text-lg font-medium">{m.memoLead}</p>
      <a href="tel:103" className="flex min-h-16 items-center justify-center gap-3 rounded-[16px] bg-danger text-xl font-bold text-white shadow-card">
        <Icon name="phone" /> {m.memoCall}
      </a>
      <ul className="flex flex-col overflow-hidden rounded-[20px] bg-surface shadow-card">
        {m.memoFlags.map((f) => (
          <li key={f} className="flex gap-3 border-b border-line px-4 py-3 last:border-0">
            <span className="pt-0.5 text-danger"><Icon name="alert" size={20} /></span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-sub">{m.memoAlso}</p>
      <section className="flex flex-col gap-2 rounded-[20px] bg-surface p-4 shadow-card">
        <h2 className="font-semibold">{m.memoWait}</h2>
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          {m.memoWaitList.map((w) => <li key={w}>{w}</li>)}
        </ul>
      </section>
      <p className="text-center text-sm text-sub">{m.memoDisclaimer}</p>
    </>
  );
}
