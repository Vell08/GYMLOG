import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { startOfWeek } from "date-fns";
import { PageHeader, Panel } from "@/components/BottomNav";
import { MuscleHeatmap } from "@/components/MuscleHeatmap";
import { Button } from "@/components/ui/button";
import { useCustomDays, useSessions } from "@/hooks/use-gymlog";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Dashboard" },
      { name: "description", content: "Your routines, active workout and weekly count." },
      { property: "og:title", content: "GYMLOG — Dashboard" },
      { property: "og:description", content: "Your routines, active workout and weekly count." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const { data: sessions, ready } = useSessions();
  const { data: customDays } = useCustomDays();
  if (!now) return null;

  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const weekCount = sessions.filter((s) => s.finishedAt && s.startedAt >= weekStart).length;
  const active = sessions.find((s) => !s.finishedAt);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={now.toLocaleDateString(undefined, {
          weekday: "long",
          day: "numeric",
          month: "short",
        })}
        title="GYMLOG"
      />

      {active && (
        <Panel className="border-primary/60">
          <p className="eyebrow text-primary">Unfinished workout</p>
          <p className="mt-1 text-lg font-bold">{active.title}</p>
          <Button asChild size="lg" className="mt-3 h-12 w-full text-base">
            <Link to="/workout">Resume</Link>
          </Button>
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-4">
        <Panel>
          <p className="eyebrow">Routines</p>
          <p className="mt-1 text-xl font-bold">
            {customDays.length}
            <span className="text-sm font-normal text-muted-foreground">
              {" "}
              custom day{customDays.length === 1 ? "" : "s"}
            </span>
          </p>
          {!active && (
            <Button asChild variant="secondary" className="mt-3 h-10 w-full">
              <Link to="/workout">{customDays.length ? "Open workout" : "Create a day"}</Link>
            </Button>
          )}
        </Panel>
        <Panel>
          <p className="eyebrow">This week</p>
          <p className="num mt-1 text-4xl font-bold">{ready ? weekCount : "–"}</p>
          <p className="text-sm text-muted-foreground">sessions</p>
        </Panel>
      </div>

      <MuscleHeatmap />
    </div>
  );
}
