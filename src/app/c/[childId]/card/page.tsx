import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { findChildForUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { dayKey } from "@/lib/time";
import { CardForms } from "./card-forms";

export default function CardPage(props: PageProps<"/c/[childId]/card">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-10 pt-3">
      <Suspense>
        <Card {...props} />
      </Suspense>
    </main>
  );
}

async function Card({ params }: PageProps<"/c/[childId]/card">) {
  const { childId } = await params;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();
  const [measurements, vaccinations, lang] = await Promise.all([
    db.measurement.findMany({ where: { childId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    db.vaccination.findMany({ where: { childId }, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
    getLang(),
  ]);
  const t = dict(lang);
  return (
    <>
      <header className="flex items-center gap-3">
        <Link href={`/c/${childId}`} aria-label={t.back} className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
          <Icon name="left" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold">{t.card}</h1>
          <div className="text-sm text-sub">{child.name}</div>
        </div>
      </header>
      <CardForms
        lang={lang}
        childId={childId}
        today={dayKey(new Date())}
        birth={child.birthDate.toISOString().slice(0, 10)}
        card={{ allergies: child.allergies ?? "", bloodType: child.bloodType ?? "", chronic: child.chronic ?? "", birthWeightG: child.birthWeightG?.toString() ?? "", birthHeightCm: child.birthHeightCm?.toString() ?? "" }}
        measurements={measurements.map((m) => ({ id: m.id, date: m.date.toISOString(), weightG: m.weightG, heightCm: m.heightCm === null ? null : Number(m.heightCm) }))}
        vaccinations={vaccinations.map((v) => ({ id: v.id, date: v.date.toISOString(), name: v.name }))}
      />
    </>
  );
}
