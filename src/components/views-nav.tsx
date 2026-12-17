import Link from "next/link";
import type { Dict } from "@/lib/i18n";

// Переключатель вида: день, месяц, график.
export function ViewsNav({ childId, current, t }: { childId: string; current: "day" | "month" | "chart"; t: Dict }) {
  const items = [
    { id: "day", href: `/c/${childId}`, label: t.dayTab },
    { id: "month", href: `/c/${childId}/month`, label: t.monthTab },
    { id: "chart", href: `/c/${childId}/chart`, label: t.chartTab },
  ] as const;
  return (
    <nav className="grid grid-cols-3 rounded-full bg-surface p-1 shadow-card">
      {items.map((i) => (
        <Link
          key={i.id}
          href={i.href}
          aria-current={i.id === current ? "page" : undefined}
          className={`flex min-h-10 items-center justify-center rounded-full text-sm font-semibold ${i.id === current ? "bg-primary text-on-primary" : "text-sub"}`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
