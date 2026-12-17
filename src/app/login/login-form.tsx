"use client";

import { useActionState } from "react";
import { checkCode, sendCode, type AuthState } from "@/app/actions/auth";
import { dict, type Lang } from "@/lib/i18n";
import { formatKzPhone } from "@/lib/phone";

const input = "h-14 w-full rounded-[14px] border border-line bg-surface px-4 text-lg outline-none focus:border-ink";
const primary = "h-14 w-full rounded-[14px] bg-primary text-base font-semibold text-on-primary disabled:opacity-60";

export function LoginForm({ lang }: { lang: Lang }) {
  const t = dict(lang);
  const [sent, send, sending] = useActionState(sendCode, { step: "phone" } as AuthState);
  const [checked, check, checking] = useActionState(checkCode, { step: "code" } as AuthState);

  const errorText = (e?: AuthState["error"]) =>
    e === "phone" ? t.errPhone : e === "too_many" ? t.errTooMany : e === "code" ? t.errCode : e ? t.errGeneric : null;

  if (sent.step === "code" && sent.phone) {
    const err = errorText(checked.error);
    return (
      <form action={check} className="flex flex-col gap-4">
        <input type="hidden" name="phone" value={sent.phone} />
        <p className="text-sub">
          {t.codeSentTo} <span className="font-medium text-ink">{formatKzPhone(sent.phone)}</span>
        </p>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">{t.codeLabel}</span>
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus className={`${input} tracking-[0.3em]`} />
        </label>
        {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        <button disabled={checking} className={primary}>{t.signIn}</button>
        <a href="/login" className="text-center text-sm text-sub underline">{t.changePhone}</a>
      </form>
    );
  }

  const err = errorText(sent.error);
  return (
    <form action={send} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium">{t.phoneLabel}</span>
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 7__ ___ __ __" defaultValue={sent.phone ? formatKzPhone(sent.phone) : "+7 "} required className={input} />
      </label>
      <p className="text-sm text-sub">{t.phoneHint}</p>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <button disabled={sending} className={primary}>{t.getCode}</button>
    </form>
  );
}
