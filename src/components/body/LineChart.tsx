import { fmtDate } from "@/lib/body";

/** Plots only actual recorded points; a connecting line is drawn only with 2+ points. */
export function LineChart({ points, unit, goal }: { points: { date: string; value: number }[]; unit: string; goal?: number | undefined }) {
  if (points.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">No data in this range.</p>;
  const W = 320, H = 140, P = 8;
  const t = points.map((p) => new Date(`${p.date}T00:00:00`).getTime());
  const vals = points.map((p) => p.value).concat(goal != null ? [goal] : []);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const t0 = t[0]!, t1 = t.at(-1)!;
  const x = (i: number) => (t1 === t0 ? W / 2 : P + ((t[i]! - t0) / (t1 - t0)) * (W - 2 * P));
  const y = (v: number) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = points.at(-1)!;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full text-primary" role="img" aria-label="chart">
        {goal != null && <line x1={0} x2={W} y1={y(goal)} y2={y(goal)} stroke="currentColor" strokeOpacity={0.35} strokeDasharray="4 4" />}
        {points.length > 1 && <path d={path} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinejoin="round" />}
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r={3.5} fill="currentColor" />)}
      </svg>
      <div className="num mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{fmtDate(points[0]!.date)}</span>
        <span>min {Math.min(...points.map((p) => p.value))} · max {Math.max(...points.map((p) => p.value))} {unit}</span>
        <span>{fmtDate(last.date)}</span>
      </div>
      {points.length === 1 && <p className="mt-1 text-center text-xs text-muted-foreground">Only one entry — add more to see a trend.</p>}
    </div>
  );
}
