import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { dict } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { dayKey } from "@/lib/time";
import { ChildForm } from "./child-form";

export default function NewChildPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-6">
      <Suspense>
        <NewChild />
      </Suspense>
    </main>
  );
}

async function NewChild() {
  if (!(await getCurrentUser())) redirect("/login");
  const lang = await getLang();
  return (
    <>
      <h1 className="mb-6 text-3xl font-bold">{dict(lang).addChildTitle}</h1>
      <ChildForm lang={lang} today={dayKey(new Date())} />
    </>
  );
}
