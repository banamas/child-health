import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

// Главная: отправляет на вход, к добавлению ребёнка или в дневник.
export default function Home() {
  return (
    <Suspense>
      <Route />
    </Suspense>
  );
}

async function Route(): Promise<null> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const m = await db.membership.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "asc" } });
  redirect(m ? `/c/${m.childId}` : "/children/new");
}
