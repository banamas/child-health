import { Suspense } from "react";
import { LangSwitch } from "@/components/lang-switch";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { CodeForm } from "./code-form";

// Вход врача по коду (для компьютера в кабинете, без камеры).
export default function DoctorLoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 py-6">
      <Suspense>
        <Body />
      </Suspense>
    </main>
  );
}

async function Body() {
  const lang = await getLang();
  const t = dict(lang);
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-sub">{t.appName}</span>
        <LangSwitch lang={lang} />
      </div>
      <h1 className="text-3xl font-bold">{t.doctorLogin}</h1>
      <p className="text-sub">{t.doctorLoginLead}</p>
      <CodeForm lang={lang} />
    </>
  );
}
