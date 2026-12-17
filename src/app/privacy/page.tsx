import { Suspense } from "react";
import { getLang } from "@/lib/lang";
import { legal } from "@/lib/legal";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-4 px-5 py-6">
      <Suspense>
        <Privacy />
      </Suspense>
    </main>
  );
}

async function Privacy() {
  const l = legal(await getLang());
  return (
    <>
      <h1 className="text-2xl font-bold">{l.privacyTitle}</h1>
      <p className="rounded-[14px] bg-tile p-3 text-sm text-sub">{l.privacyDraft}</p>
      {l.privacy.map(([h, text]) => (
        <section key={h} className="flex flex-col gap-1">
          <h2 className="font-semibold">{h}</h2>
          <p className="text-[15px] text-sub">{text}</p>
        </section>
      ))}
    </>
  );
}
