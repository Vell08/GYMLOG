import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { useSessions } from "@/hooks/use-gymlog";
import { Button } from "@/components/ui/button";
import { db, formatWeight, sessionVolume, setWeightKg, type SetLog } from "@/lib/db";
import { epley1RM } from "@/lib/workout";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — History" },
      { name: "description", content: "Your saved workout sessions." },
      { property: "og:title", content: "GYMLOG — History" },
      { property: "og:description", content: "Your saved workout sessions." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { data, ready } = useSessions();
  const done = data.filter((s) => s.finishedAt);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      <PageHeader eyebrow="History" title="Sessions" />
      {ready && done.length === 0 && (
        <p className="text-muted-foreground">No finished workouts yet.</p>
      )}
      <div className="space-y-3">
        {done.map((s) => {
          const isOpen = open === s.id;
          const mins = Math.round(((s.finishedAt ?? s.startedAt) - s.startedAt) / 60000);
          return (
            <Panel key={s.id}>
              <Button
                variant="ghost"
                className="flex h-auto w-full whitespace-normal px-0 items-center justify-between text-left"
                onClick={() => setOpen(isOpen ? null : s.id)}
              >
                <div>
                  <p className="eyebrow">
                    {new Date(s.startedAt).toLocaleDateString(undefined, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  <p className="font-bold">{s.title}</p>
                  <p className="num text-xs text-muted-foreground">
                    Total volume {sessionVolume(s).toLocaleString()} kg · {mins} min
                  </p>
                </div>
                <ChevronDown className={`h-5 w-5 transition ${isOpen ? "rotate-180" : ""}`} />
              </Button>
              {isOpen && (
                <div className="mt-3 space-y-2 border-t pt-3">
                  {s.exercises.map((e, i) => {
                    const doneSets = e.sets.filter((x) => x.done);
                    const best1RM = doneSets.reduce<number | null>((best, x) => {
                      const est = epley1RM(setWeightKg(x), x.reps);
                      return est != null && (best == null || est > best) ? est : best;
                    }, null);
                    return (
                      <div key={i} className="text-sm">
                        <div className="flex items-center justify-between">
                          <p className="font-medium">{e.name}</p>
                          {best1RM != null && (
                            <span className="num text-xs font-semibold text-primary">
                              est. 1RM {best1RM} kg
                            </span>
                          )}
                        </div>
                        <p className="num text-xs text-muted-foreground">
                          {doneSets
                            .map(
                              (x: SetLog) =>
                                `${formatWeight(x)}×${x.reps ?? "–"}${x.rir != null ? ` @${x.rir}` : ""}`,
                            )
                            .join("  ") || "not performed"}
                        </p>
                      </div>
                    );
                  })}
                  <Button
                    variant="ghost"
                    onClick={() => confirm("Delete this session?") && db.deleteSession(s.id)}
                    className="mt-2 flex h-10 items-center gap-2 text-sm text-destructive"
                  >
                    <Trash2 className="h-4 w-4" /> Delete session
                  </Button>
                </div>
              )}
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
