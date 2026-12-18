"use client";

import { useRef, useTransition } from "react";
import { addQuestion, deleteQuestion, markQuestionDone } from "@/app/actions/questions";
import { Icon } from "@/components/icon";
import { type Lang } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";

export function Questions({ lang, childId, items, lead }: { lang: Lang; childId: string; items: { id: string; text: string }[]; lead?: string }) {
  const m = more(lang);
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-surface p-4 shadow-card">
      <h2 className="font-semibold">{m.questions}</h2>
      <p className="text-sm text-sub">{lead ?? m.questionsLead}</p>
      {items.length === 0 ? (
        <p className="text-sm text-sub">{m.noQuestions}</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((q) => (
            <li key={q.id} className="flex items-center gap-2 border-t border-line py-2">
              <span className="flex-1">{q.text}</span>
              <button type="button" disabled={pending} onClick={() => start(() => markQuestionDone(childId, q.id))} className="rounded-full bg-tile px-3 py-2 text-sm font-medium">
                {m.markDone}
              </button>
              <button type="button" disabled={pending} aria-label={m.delete} onClick={() => start(() => deleteQuestion(childId, q.id))} className="flex size-10 items-center justify-center rounded-full text-sub">
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        ref={form}
        action={(fd) => start(async () => { await addQuestion(childId, fd); form.current?.reset(); })}
        className="flex gap-2"
      >
        <input name="text" required maxLength={300} placeholder={m.questionPh} aria-label={m.questions} className="h-12 min-w-0 flex-1 rounded-[12px] border border-line bg-surface px-3 outline-none focus:border-ink" />
        <button disabled={pending} aria-label={m.add} className="flex size-12 flex-none items-center justify-center rounded-[12px] bg-primary text-on-primary disabled:opacity-50">
          <Icon name="plus" />
        </button>
      </form>
    </section>
  );
}
