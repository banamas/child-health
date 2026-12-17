import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { findChildForUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { InviteButton } from "./invite-button";

export default function FamilyPage(props: PageProps<"/c/[childId]/family">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-8 pt-3">
      <Suspense>
        <Family {...props} />
      </Suspense>
    </main>
  );
}

// Номер другого члена семьи показываем не полностью.
const maskPhone = (p: string) => `+7 ${p.slice(2, 5)} ••• •• ${p.slice(-2)}`;

async function Family({ params }: PageProps<"/c/[childId]/family">) {
  const { childId } = await params;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();
  const [members, lang] = await Promise.all([
    db.membership.findMany({ where: { childId }, orderBy: { createdAt: "asc" }, include: { user: { select: { id: true, name: true, phone: true } } } }),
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
          <h1 className="text-xl font-semibold">{t.family}</h1>
          <div className="text-sm text-sub">{child.name}</div>
        </div>
      </header>
      <p className="text-sub">{t.familyLead}</p>
      <ul className="overflow-hidden rounded-[20px] bg-surface shadow-card">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
            <span className="flex size-10 items-center justify-center rounded-full bg-tile font-semibold">{(m.user.name ?? "?").slice(0, 1).toUpperCase()}</span>
            <span className="flex-1">
              <span className="block font-medium">{m.user.name ?? (m.user.id === user.id ? t.you : maskPhone(m.user.phone))}</span>
              <span className="block text-xs text-sub">{m.user.id === user.id ? t.you : maskPhone(m.user.phone)}</span>
            </span>
          </li>
        ))}
      </ul>
      <InviteButton lang={lang} childId={childId} />
    </>
  );
}
