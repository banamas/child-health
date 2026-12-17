import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { clinicStats, findClinicMembership } from "@/lib/clinic";
import { requireUser } from "@/lib/guard";
import { dict } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";
import { getLang } from "@/lib/lang";
import { formatKzPhone } from "@/lib/phone";
import { ClinicDoctors } from "./clinic-doctors";

export default function ClinicPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-4 px-4 pb-10 pt-3">
      <Suspense>
        <Clinic />
      </Suspense>
    </main>
  );
}

async function Clinic() {
  const user = await requireUser("/clinic");
  const [membership, lang] = await Promise.all([findClinicMembership(user.phone), getLang()]);
  const t = dict(lang);
  const m = more(lang);
  const head = (title: string, sub?: string) => (
    <header className="flex items-center gap-3">
      <Link href="/" aria-label={t.back} className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
        <Icon name="left" />
      </Link>
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {sub && <div className="text-sm text-sub">{sub}</div>}
      </div>
    </header>
  );
  if (!membership) return <>{head(t.clinicCabinet)}<p className="text-sub">{m.notClinic}</p></>;

  const { clinic } = membership;
  const stats = await clinicStats(clinic.id);
  const mine = stats.rows.find((r) => r.id === membership.id)?.reports ?? 0;

  if (membership.role !== "ADMIN") {
    return (
      <>
        {head(t.clinicCabinet, `${clinic.name}, ${clinic.city}`)}
        <section className="flex flex-col gap-2 rounded-[20px] bg-surface p-5 shadow-card">
          <p className="font-medium">{m.youAreDoctor(clinic.name)}</p>
          <p className="text-sm text-sub">{m.doctorHow}</p>
          <p className="text-sm text-sub">{m.reportsThisMonth}</p>
          <p className="text-3xl font-semibold">{mine}</p>
        </section>
        <Link href="/doctor" className="flex min-h-14 items-center justify-center rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary">{m.openByCode}</Link>
      </>
    );
  }

  return (
    <>
      {head(t.clinicCabinet, `${clinic.name}, ${clinic.city}`)}
      <p className="text-sub">{m.clinicLead}</p>
      <section className="flex items-baseline justify-between rounded-[20px] bg-surface p-5 shadow-card">
        <span className="text-sub">{m.reportsThisMonth}</span>
        <span className="text-3xl font-semibold">{stats.total}</span>
      </section>
      <ClinicDoctors
        lang={lang}
        rows={stats.rows.map((r) => ({ id: r.id, name: r.name, specialty: r.specialty, phone: formatKzPhone(r.phone), admin: r.role === "ADMIN", reports: r.reports }))}
      />
    </>
  );
}
