import Link from "next/link";
import { Icon } from "@/components/icon";
import { more } from "@/lib/i18n-more";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/lang-switch";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { isDemo } from "@/lib/demo";
import { LoginForm } from "./login-form";

export default function LoginPage(props: PageProps<"/login">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <Suspense>
        <Login {...props} />
      </Suspense>
    </main>
  );
}

async function Login({ searchParams }: PageProps<"/login">) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  const lang = await getLang();
  const t = dict(lang);
  return (
    <>
      <header className="flex flex-col gap-3 rounded-b-[24px] bg-surface px-5 pb-6 pt-4 shadow-card">
        <div className="flex justify-end">
          <LangSwitch lang={lang} />
        </div>
        <h1 className="text-3xl font-bold">{t.loginTitle}</h1>
        <p className="text-sub">{t.loginLead}</p>
      </header>
      <section className="px-5 py-6">
        <LoginForm lang={lang} next={next} demo={isDemo()} />
        <Link href="/doctor" className="mt-6 flex min-h-12 items-center justify-center gap-2 font-semibold text-brand">
          <Icon name="qr" size={18} /> {more(lang).doctorByCode}
        </Link>
      </section>
    </>
  );
}
