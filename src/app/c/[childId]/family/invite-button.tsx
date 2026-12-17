"use client";

import { useState, useTransition } from "react";
import { makeInvite } from "@/app/actions/family";
import { Icon } from "@/components/icon";
import { dict, type Lang } from "@/lib/i18n";

export function InviteButton({ lang, childId }: { lang: Lang; childId: string }) {
  const t = dict(lang);
  const [url, setUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const canShare = typeof navigator !== "undefined" && "share" in navigator;

  if (!url) {
    return (
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await makeInvite(childId); if (r.ok) setUrl(r.url); })}
        className="min-h-14 rounded-[14px] bg-primary text-[17px] font-semibold text-on-primary disabled:opacity-50">
        {t.invite}
      </button>
    );
  }
  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card">
      <p className="text-sm text-sub">{t.inviteReady}</p>
      <input readOnly value={url} aria-label={t.invite} onFocus={(e) => e.target.select()} className="h-12 rounded-[12px] bg-tile px-3 text-sm" />
      <div className="flex gap-2">
        <button type="button" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }} className="min-h-12 flex-1 rounded-[14px] bg-tile font-semibold">
          {copied ? t.copied : t.copy}
        </button>
        {canShare && (
          <button type="button" onClick={() => navigator.share({ url }).catch(() => {})} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[14px] bg-primary font-semibold text-on-primary">
            <Icon name="share" size={18} /> {t.share}
          </button>
        )}
      </div>
    </section>
  );
}
