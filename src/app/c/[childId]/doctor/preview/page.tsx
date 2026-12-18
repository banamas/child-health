import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DoctorReport } from "@/components/doctor-report";
import { Icon } from "@/components/icon";
import { findChildForUser } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { dict } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";
import { getLang } from "@/lib/lang";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// «Что увидит врач»: тот же отчёт, но для родителя и без доступа для врача.
export default function PreviewPage(props: PageProps<"/c/[childId]/doctor/preview">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <Preview {...props} />
    </Suspense>
  );
}

async function Preview({ params }: PageProps<"/c/[childId]/doctor/preview">) {
  const { childId } = await params;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();
  const lang = await getLang();
  const t = dict(lang);
  const m = more(lang);
  return (
    <DoctorReport
      childId={child.id}
      lang={lang}
      now={new Date()}
      topLine={m.previewTop}
      photoBase="/api/photos"
      banner={
        <div className="sticky top-0 z-10 flex items-center gap-3 bg-brand px-4 py-3 text-white">
          <Link href={`/c/${child.id}/doctor`} aria-label={t.back} className="flex size-10 flex-none items-center justify-center rounded-full bg-white/15">
            <Icon name="left" />
          </Link>
          <span className="text-sm font-medium">{m.previewBanner}</span>
        </div>
      }
    />
  );
}
