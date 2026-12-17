import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { giveConsent } from "@/app/actions/consent";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { getLang } from "@/lib/lang";
import { legal } from "@/lib/legal";

export default function ConsentPage(props: PageProps<"/consent">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 py-6">
      <Suspense>
        <Consent {...props} />
      </Suspense>
    </main>
  );
}

async function Consent({ searchParams }: PageProps<"/consent">) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const next = safeNext((await searchParams).next);
  if (user.consentAt) redirect(next);
  const l = legal(await getLang());
  return (
    <form action={giveConsent} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <h1 className="text-2xl font-bold">{l.consentTitle}</h1>
      <p className="text-sub">{l.consentLead}</p>
      <ul className="flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card">
        {l.consentPoints.map((p) => (
          <li key={p} className="flex gap-2 text-[15px]">
            <span aria-hidden className="mt-2 size-1.5 flex-none rounded-full bg-brand" />
            {p}
          </li>
        ))}
      </ul>
      <Link href="/privacy" target="_blank" className="text-sm font-medium text-brand underline">{l.privacyLink}</Link>
      <label className="flex items-start gap-3 rounded-[14px] bg-tile p-4 text-[15px]">
        <input type="checkbox" name="agree" required className="mt-1 size-5 flex-none accent-[var(--ink)]" />
        {l.consentCheck}
      </label>
      <button className="min-h-14 rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary">{l.consentAgree}</button>
    </form>
  );
}
