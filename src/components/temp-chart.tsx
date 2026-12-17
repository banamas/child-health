import { formatTemp } from "@/lib/entries";
import type { Dict } from "@/lib/i18n";
import { chartGeometry, type Report } from "@/lib/report";
import { addDays, dayKey, dayRange } from "@/lib/time";

// График температуры: ось 35–41°, пунктир на 38°, квадратики — лекарства.
// width: 640 для широкого экрана врача, 360 для телефона (подписи остаются читаемыми).
export function TempChart({ report, from, to, days, t, width = 640 }: { report: Pick<Report, "temps" | "meds">; from: Date; to: Date; days: number; t: Dict; width?: number }) {
  const W = width, H = width < 500 ? 200 : 220;
  const g = chartGeometry(report.temps, from, to, W, H);
  const starts = Array.from({ length: days }, (_, i) => dayRange(addDays(dayKey(from), i)).start);
  const label = (d: Date) => `${Number(dayKey(d).slice(8))} ${t.monthsGen[Number(dayKey(d).slice(5, 7)) - 1].slice(0, 3)}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${t.chartTitle}: ${report.temps.map((p) => formatTemp(p.tenths)).join(", ") || t.noData}`}>
      {[360, 380, 400].map((v) => (
        <g key={v}>
          <line x1={28} x2={W - 8} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" strokeDasharray={v === 380 ? "4 4" : undefined} />
          <text x={0} y={g.y(v) + 4} fontSize="11" fill="var(--sub)">{v / 10}°</text>
        </g>
      ))}
      {starts.map((d, i) => (
        <g key={d.toISOString()}>
          <line x1={g.x(d)} x2={g.x(d)} y1={8} y2={H - 20} stroke="var(--line)" />
          {(days * 90 <= W || i % 2 === 0) && <text x={g.x(d) + 4} y={H - 4} fontSize="11" fill="var(--sub)">{label(d)}</text>}
        </g>
      ))}
      {report.meds.map((m, i) => (
        <rect key={i} x={g.x(m.at) - 5} y={H - 34} width={10} height={10} rx={2} fill="var(--g-med)" />
      ))}
      <path d={g.line} fill="none" stroke="var(--g-temp)" strokeWidth={2.5} strokeLinejoin="round" />
      {g.pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={4} fill="var(--surface)" stroke="var(--g-temp)" strokeWidth={2} />
      ))}
    </svg>
  );
}
