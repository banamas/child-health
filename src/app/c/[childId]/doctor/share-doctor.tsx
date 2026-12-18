"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { closeDoctorAccess, showDoctorQr, type DoctorQr } from "@/app/actions/doctor";
import { BottomNav } from "@/components/bottom-nav";
import { Icon } from "@/components/icon";
import { dict, type Lang } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";
import { timeOf } from "@/lib/time";
import { Questions } from "./questions";

type Props = {
  lang: Lang;
  childId: string;
  childName: string;
  active: { expiresAt: string; firstViewedAt: string | null } | null;
  questions: { id: string; text: string }[];
};

export function ShareDoctor({ lang, childId, childName, active, questions }: Props) {
  const t = dict(lang);
  const [qr, setQr] = useState<Extract<DoctorQr, { ok: true }> | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const create = () =>
    start(async () => {
      const r = await showDoctorQr(childId);
      setFailed(!r.ok);
      setQr(r.ok ? r : null);
    });
  const close = () =>
    start(async () => {
      await closeDoctorAccess(childId);
      setQr(null);
    });

  const isOpen = !!active;
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-bg px-4 pt-3">
      <header className="flex items-center gap-3">
        <Link href={`/c/${childId}`} aria-label={t.back} className="flex size-11 items-center justify-center rounded-full bg-surface shadow-card">
          <Icon name="left" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold">{t.doctorTitle}</h1>
          <div className="text-sm text-sub">{childName}</div>
        </div>
      </header>

      <p className="text-sub">{t.doctorLead}</p>

      <Link href={`/c/${childId}/doctor/preview`} className="flex min-h-14 items-center gap-3 rounded-[20px] bg-surface px-4 py-3 shadow-card">
        <span className="flex size-10 flex-none items-center justify-center rounded-[12px] bg-tile">
          <Icon name="card" />
        </span>
        <span className="flex-1 font-semibold">{more(lang).previewBtn}</span>
        <Icon name="right" color="var(--faint)" />
      </Link>

      {qr && isOpen && (
        <section className="flex flex-col items-center gap-4 rounded-[20px] bg-surface p-6 shadow-card">
          {/* QR всегда на белом фоне, чтобы камера читала его и ночью. */}
          <div className="w-full max-w-64 rounded-[16px] bg-white p-4 [&>svg]:h-auto [&>svg]:w-full" role="img" aria-label="QR" dangerouslySetInnerHTML={{ __html: qr.svg }} />
          <div className="text-center">
            <div className="text-sm text-sub">{t.orCode}</div>
            <div className="text-3xl font-semibold tracking-wider">{qr.code}</div>
            <div className="mt-1 text-sm font-medium">{qr.codePage}</div>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-1 rounded-[20px] bg-surface p-4 shadow-card">
        {isOpen ? (
          <>
            <div className="font-semibold">{t.accessUntil(timeOf(new Date(active.expiresAt)))}</div>
            <div className="text-sm text-sub">
              {active.firstViewedAt ? t.doctorOpened(timeOf(new Date(active.firstViewedAt))) : t.doctorNotOpened}
            </div>
          </>
        ) : (
          <div className="text-sub">{t.accessNone}</div>
        )}
      </section>

      {failed && <p role="alert" className="text-sm text-danger">{t.errGeneric}</p>}

      {!(qr && isOpen) && (
        <button type="button" disabled={pending} onClick={create} className="min-h-14 rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-50">
          {isOpen ? t.newQr : t.showQr}
        </button>
      )}
      {isOpen && (
        <button type="button" disabled={pending} onClick={close} className="min-h-14 rounded-[14px] bg-tile font-semibold text-danger disabled:opacity-50">
          {t.closeAccess}
        </button>
      )}

      <Questions lang={lang} childId={childId} items={questions} />

      <BottomNav childId={childId} current="doctor" lang={lang} />
    </div>
  );
}
