import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { PageHeader, Panel } from "@/components/BottomNav";
import { useSessions } from "@/hooks/use-gymlog";
import { setVolume, setWeightKg } from "@/lib/db";

import { Button } from "@/components/ui/button";
import { periodVolumes, type VolumePeriod } from "@/lib/workout";

export const Route = createFileRoute("/progress")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Progress" },
      { name: "description", content: "Volume, exercise progression and personal records." },
      { property: "og:title", content: "GYMLOG — Progress" },
      {
        property: "og:description",
        content: "Volume, exercise progression and personal records.",
      },
    ],
  }),
  component: ProgressPage,
});

const PERIODS: { id: VolumePeriod; label: string }[] = [
  { id: "session", label: "Session" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
  { id: "all", label: "All Time" },
];

const periodLabel = (t: number, period: VolumePeriod) =>
  period === "monthly"
    ? format(t, "MMM yyyy")
    : period === "yearly"
      ? format(t, "yyyy")
      : period === "all"
        ? "All Time"
        : format(t, "d MMM");

const formatVol = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toFixed(1)}M kg`
    : v >= 1000
      ? `${(v / 1000).toFixed(1)}k kg`
      : `${Math.round(v)} kg`;

const round1 = (n: number) => Math.round(n * 10) / 10;

function ProgressPage() {
  const { data, ready } = useSessions();
  const [period, setPeriod] = useState<VolumePeriod>("weekly");
  const done = useMemo(
    () => data.filter((s) => s.finishedAt).sort((a, b) => a.startedAt - b.startedAt),
    [data],
  );

  const buckets = useMemo(() => periodVolumes(done, period), [done, period]);
  const maxV = Math.max(1, ...buckets.map((b) => b.v));

  const perExercise = useMemo(() => {
    const m = new Map<string, { date: number; top: number; reps: number; vol: number }[]>();
    for (const s of done)
      for (const e of s.exercises) {
        const doneSets = e.sets.filter((x) => x.done);
        // top set by normalized kg — text entries ("Lvl 12") and incomplete rows are skipped
        const scored = doneSets
          .map((x) => ({ x, kg: setWeightKg(x) }))
          .filter((r) => r.kg != null && r.x.reps != null && r.x.reps > 0);
        if (!scored.length) continue;
        const best = scored.reduce((a, b) =>
          (b.kg ?? 0) > (a.kg ?? 0) || (b.kg === a.kg && (b.x.reps ?? 0) > (a.x.reps ?? 0)) ? b : a,
        );
        const arr = m.get(e.name) ?? [];
        arr.push({
          date: s.startedAt,
          top: round1(best.kg ?? 0),
          reps: best.x.reps ?? 0,
          vol: doneSets.reduce((a, x) => a + setVolume(x), 0),
        });
        m.set(e.name, arr);
      }
    return m;
  }, [done]);
  const names = [...perExercise.keys()].sort();
  const [sel, setSel] = useState<string>("");
  const current = sel || names[0] || "";

  if (!ready) return null;
  if (done.length === 0)
    return (
      <div>
        <PageHeader eyebrow="Progress" title="Progress" />
        <Button asChild variant="outline" className="mb-4 h-12 w-full">
          <Link to="/journal">Body & Health · Journal</Link>
        </Button>
        <p className="text-muted-foreground">Finish a workout to start seeing progress.</p>
      </div>
    );

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Progress" title="Progress" />
      <Button asChild variant="outline" className="mb-4 h-12 w-full">
        <Link to="/journal">Body & Health · Journal</Link>
      </Button>

      <Panel>
        <p className="eyebrow">Total volume ({period === "all" ? "all time" : period})</p>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition ${
                period === p.id
                  ? "border-[#a3e635] bg-[#a3e635]/15 text-[#a3e635]"
                  : "border-white/10 bg-white/5 text-zinc-400 hover:border-white/25"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex h-36 items-end gap-2">
          {buckets.map((b) => {
            const label = periodLabel(b.t, period);
            return (
              <div
                key={b.t}
                className="flex h-full min-w-0 flex-1 flex-col items-center gap-1"
                title={`${label}: ${b.v.toLocaleString()} kg`}
              >
                <span className="num text-[10px] text-muted-foreground">{formatVol(b.v)}</span>
                <div className="flex min-h-0 w-full flex-1 items-end">
                  <div
                    aria-label={`${label}: ${b.v} kg`}
                    className="w-full rounded-t bg-primary"
                    style={{
                      height: `${(b.v / maxV) * 100}%`,
                      minHeight: b.v > 0 ? 2 : 0,
                    }}
                  />
                </div>
                <span className="num max-w-full truncate text-[10px] text-muted-foreground">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </Panel>

      {names.length > 0 && (
        <Panel>
          <p className="eyebrow">Exercise progression</p>
          <select value={current} onChange={(e) => setSel(e.target.value)} className="field mt-2">
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <ul className="mt-3 divide-y text-sm">
            {[...(perExercise.get(current) ?? [])].reverse().map((r, i) => (
              <li key={i} className="num flex justify-between py-2">
                <span className="text-muted-foreground">{format(r.date, "d MMM")}</span>
                <span>
                  top {r.top}kg × {r.reps}
                </span>
                <span className="text-muted-foreground">{Math.round(r.vol)} kg</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel>
        <p className="eyebrow">Personal records</p>
        <ul className="mt-2 divide-y text-sm">
          {names.map((n) => {
            const rows = perExercise.get(n);
            if (!rows?.length) return null;
            const best = rows.reduce((a, b) =>
              b.top > a.top || (b.top === a.top && b.reps > a.reps) ? b : a,
            );
            return (
              <li key={n} className="flex justify-between gap-2 py-2">
                <span>{n}</span>
                <span className="num whitespace-nowrap text-primary">
                  {best.top}kg × {best.reps}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
