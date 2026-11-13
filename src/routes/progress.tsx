import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { PageHeader, Panel } from "@/components/BottomNav";
import { useSessions } from "@/hooks/use-gymlog";
import { setVolume } from "@/lib/db";

import { Button } from "@/components/ui/button";
import { weeklyVolumes } from "@/lib/workout";

export const Route = createFileRoute("/progress")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Progress" },
      { name: "description", content: "Weekly volume, exercise progression and personal records." },
      { property: "og:title", content: "GYMLOG — Progress" },
      {
        property: "og:description",
        content: "Weekly volume, exercise progression and personal records.",
      },
    ],
  }),
  component: ProgressPage,
});

function ProgressPage() {
  const { data, ready } = useSessions();
  const done = useMemo(
    () => data.filter((s) => s.finishedAt).sort((a, b) => a.startedAt - b.startedAt),
    [data],
  );

  const weeks = useMemo(() => weeklyVolumes(done), [done]);
  const maxW = Math.max(1, ...weeks.map((w) => w[1]));

  const perExercise = useMemo(() => {
    const m = new Map<string, { date: number; top: number; reps: number; vol: number }[]>();
    for (const s of done)
      for (const e of s.exercises) {
        const sets = e.sets.filter((x) => x.done && x.weight != null && x.reps);
        if (!sets.length) continue;
        const top = sets.reduce((a, b) =>
          (b.weight ?? 0) > (a.weight ?? 0) ||
          (b.weight === a.weight && (b.reps ?? 0) > (a.reps ?? 0))
            ? b
            : a,
        );
        const arr = m.get(e.name) ?? [];
        arr.push({
          date: s.startedAt,
          top: top.weight ?? 0,
          reps: top.reps ?? 0,
          vol: sets.reduce((a, x) => a + setVolume(x), 0),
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
        <p className="eyebrow">Total volume per week (kg)</p>
        <div className="mt-4 flex h-36 items-end gap-2">
          {weeks.map(([w, v]) => (
            <div key={w} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1">
              <span className="num text-[10px] text-muted-foreground">
                {v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}
              </span>
              <div className="flex min-h-0 w-full flex-1 items-end">
                <div
                  aria-label={`${format(w, "d/M")}: ${v} kg`}
                  className="w-full rounded-t bg-primary"
                  style={{ height: `${(v / maxW) * 100}%`, minHeight: v > 0 ? 2 : 0 }}
                />
              </div>
              <span className="num text-[10px] text-muted-foreground">{format(w, "d/M")}</span>
            </div>
          ))}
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
                <span className="text-muted-foreground">{r.vol} kg</span>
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
