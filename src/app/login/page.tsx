import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LangSwitch } from "@/components/lang-switch";
import { getCurrentUser } from "@/lib/auth";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <Suspense>
        <Login />
      </Suspense>
    </main>
  );
}

async function Login() {
  if (await getCurrentUser()) redirect("/");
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
        <LoginForm lang={lang} />
      </section>
    </>
  );
}
