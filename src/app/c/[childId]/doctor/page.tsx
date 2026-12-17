import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { findChildForUser, getCurrentUser } from "@/lib/auth";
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
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const child = await findChildForUser(user.id, childId);
  if (!child) notFound();
  const now = new Date();
  const [access, lang] = await Promise.all([
    db.doctorAccess.findFirst({ where: { childId, revokedAt: null, expiresAt: { gt: now } }, orderBy: { createdAt: "desc" } }),
    getLang(),
  ]);
  return (
    <ShareDoctor
      lang={lang}
      childId={child.id}
      childName={child.name}
      active={access ? { expiresAt: access.expiresAt.toISOString(), firstViewedAt: access.firstViewedAt?.toISOString() ?? null } : null}
    />
  );
}
