import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { Icon } from "@/components/icon";
import { LangSwitch } from "@/components/lang-switch";
import { requireUser } from "@/lib/guard";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { legal } from "@/lib/legal";
import { formatKzPhone } from "@/lib/phone";
import { NameForm } from "./name-form";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-8 pt-3">
      <Suspense>
        <Settings />
      </Suspense>
    </main>
  );
}

async function Settings() {
  const user = await requireUser();
  const lang = await getLang();
  const t = dict(lang);
  return (
    <>
      <header className="flex items-center gap-3">
        <Link href="/" aria-label={t.back} className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
          <Icon name="left" />
        </Link>
        <h1 className="text-xl font-semibold">{t.settings}</h1>
      </header>
      <section className="flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card">
        <div className="text-sm text-sub">{formatKzPhone(user.phone)}</div>
        <NameForm lang={lang} name={user.name ?? ""} />
      </section>
      <section className="flex items-center justify-between rounded-[20px] bg-surface p-4 shadow-card">
        <span className="font-medium">{t.language}</span>
        <LangSwitch lang={lang} />
      </section>
      <Link href="/privacy" className="px-1 text-sm text-sub underline">{legal(lang).privacyLink}</Link>
      <form action={signOut}>
        <button className="min-h-14 w-full rounded-[14px] bg-tile font-semibold text-danger">{t.signOut}</button>
      </form>
    </>
  );
}
