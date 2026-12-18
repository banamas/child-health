import Link from "next/link";
import { Icon } from "@/components/icon";
import type { Lang } from "@/lib/i18n";
import { more } from "@/lib/i18n-more";

export type Section = "diary" | "illness" | "doctor";

// Нижнее меню: Дневник · Болезнь · Врачу.
export function BottomNav({ childId, current, lang, sticky = true }: { childId: string; current: Section; lang: Lang; sticky?: boolean }) {
  const m = more(lang);
  const items = [
    { id: "diary", href: `/c/${childId}`, label: m.navDiary, icon: "calendar" },
    { id: "illness", href: `/c/${childId}/illness`, label: m.navIllness, icon: "chart" },
    { id: "doctor", href: `/c/${childId}/doctor`, label: m.navDoctor, icon: "qr" },
  ] as const;
  return (
    <nav
      aria-label={m.navDiary}
      className={`grid grid-cols-3 border-t border-line bg-surface pb-[max(6px,env(safe-area-inset-bottom))] pt-1.5 ${sticky ? "sticky bottom-0 z-10 -mx-4 mt-auto" : ""}`}
    >
      {items.map((i) => {
        const on = i.id === current;
        return (
          <Link
            key={i.id}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${on ? "text-brand" : "text-sub"}`}
          >
            <Icon name={i.icon} size={22} stroke={on ? 2.2 : 1.8} />
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
