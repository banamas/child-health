import { Suspense } from "react";
import { notFound } from "next/navigation";
import { findChildForUser } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { db } from "@/lib/db";
import { getLang } from "@/lib/lang";
import { ShareDoctor } from "./share-doctor";

export default function DoctorSharePage(props: PageProps<"/c/[childId]/doctor">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <Share {...props} />
    </Suspense>
  );
}

async function Share({ params }: PageProps<"/c/[childId]/doctor">) {
  const { childId } = await params;
  const user = await requireUser();
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();
  const now = new Date();
  const [access, questions, lang] = await Promise.all([
    db.doctorAccess.findFirst({ where: { childId, revokedAt: null, expiresAt: { gt: now } }, orderBy: { createdAt: "desc" } }),
    db.question.findMany({ where: { childId, doneAt: null }, orderBy: { createdAt: "asc" }, select: { id: true, text: true } }),
    getLang(),
  ]);
  return (
    <ShareDoctor
      lang={lang}
      childId={child.id}
      childName={child.name}
      questions={questions}
      active={access ? { expiresAt: access.expiresAt.toISOString(), firstViewedAt: access.firstViewedAt?.toISOString() ?? null } : null}
    />
  );
}
