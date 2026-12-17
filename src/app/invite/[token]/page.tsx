import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { joinFamily } from "@/app/actions/family";
import { db } from "@/lib/db";
import { findInvite, inviteChildId } from "@/lib/family";
import { requireUser } from "@/lib/guard";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";

export const metadata: Metadata = { robots: { index: false }, referrer: "no-referrer" };

export default function InvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-5 px-5 py-6">
      <Suspense>
        <Invite {...props} />
      </Suspense>
    </main>
  );
}

async function Invite({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const user = await requireUser(`/invite/${token}`);
  const t = dict(await getLang());
  const childId = await inviteChildId(token);
  const member = childId && (await db.membership.findUnique({ where: { userId_childId: { userId: user.id, childId } } }));
  if (member) redirect(`/c/${childId}`);
  const invite = await findInvite(token);
  if (!invite) return <p className="text-center text-lg">{t.inviteBad}</p>;
  return (
    <form action={joinFamily} className="flex flex-col gap-5 text-center">
      <input type="hidden" name="token" value={token} />
      <span aria-hidden className="mx-auto flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-[#FFB199] to-[#F2706A] text-3xl font-semibold text-white">
        {invite.child.name.slice(0, 1).toUpperCase()}
      </span>
      <h1 className="text-2xl font-bold">{t.invitedTo(invite.child.name)}</h1>
      {invite.createdBy.name && <p className="text-sub">{t.invitedBy(invite.createdBy.name)}</p>}
      <button className="min-h-14 rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary">{t.join}</button>
    </form>
  );
}
