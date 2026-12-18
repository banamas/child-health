import Link from "next/link";
import type { Dict } from "@/lib/i18n";

// Переключатель вида дневника: день или месяц.
export function ViewsNav({ childId, current, t }: { childId: string; current: "day" | "month"; t: Dict }) {
  const items = [
    { id: "day", href: `/c/${childId}`, label: t.dayTab },
    { id: "month", href: `/c/${childId}/month`, label: t.monthTab },
  ] as const;
  return (
    <nav className="grid grid-cols-2 rounded-full bg-surface p-1 shadow-card">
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
