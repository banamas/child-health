import { Suspense } from "react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DoctorReport } from "@/components/doctor-report";
import { getCurrentUser } from "@/lib/auth";
import { creditClinicOpen } from "@/lib/clinic";
import { DOCTOR_COOKIE, findAccessById, findAccessByToken, markViewed, readPass } from "@/lib/doctor";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { timeOf } from "@/lib/time";

// Отчёт не должен попадать в поиск и передавать ссылку дальше.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function DoctorReportPage(props: PageProps<"/d/[token]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <ReportData {...props} />
    </Suspense>
  );
}

async function ReportData({ params }: PageProps<"/d/[token]">) {
  const { token } = await params;
  const lang = await getLang();
  const t = dict(lang);
  const now = new Date();

  // "view" — врач вошёл по коду, пропуск лежит в cookie.
  const access =
    token === "view"
      ? await (async () => {
          const id = readPass((await cookies()).get(DOCTOR_COOKIE)?.value);
          return id ? findAccessById(id, now) : null;
        })()
      : await findAccessByToken(token, now);

  if (!access) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6 text-center">
        <p className="text-lg">{t.expired}</p>
      </main>
    );
  }
  await markViewed(access.id, now);
  // Врач клиники, вошедший со своего телефона, получает отчёт в счёт клиники.
  const viewer = await getCurrentUser();
  if (viewer) await creditClinicOpen(access.id, viewer.phone);
  return (
    <DoctorReport childId={access.childId} lang={lang} now={now} topLine={t.reportFor(timeOf(access.expiresAt))} photoBase={`/d/${token}/photos`} />
  );
}
