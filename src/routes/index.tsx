import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { startOfWeek } from "date-fns";
import { PageHeader, Panel } from "@/components/BottomNav";
import { useSessions } from "@/hooks/use-gymlog";
import { nextWorkout, todaysWorkout } from "@/lib/program";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Dashboard" },
      { name: "description", content: "Today's workout, next session and weekly count." },
      { property: "og:title", content: "GYMLOG — Dashboard" },
      { property: "og:description", content: "Today's workout, next session and weekly count." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  const { data: sessions, ready } = useSessions();
  if (!now) return null;

  const today = todaysWorkout(now);
  const next = nextWorkout(now);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const weekCount = sessions.filter((s) => s.finishedAt && s.startedAt >= weekStart).length;
  const active = sessions.find((s) => !s.finishedAt);
  const doneToday =
    today &&
    sessions.some(
      (s) =>
        s.finishedAt &&
        s.day === today.key &&
        new Date(s.startedAt).toDateString() === now.toDateString(),
    );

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

      <Panel>
        <p className="eyebrow">Today</p>
        {today ? (
          <>
            <p className="mt-1 text-xl font-bold">{today.title}</p>
            <p className="text-sm text-muted-foreground">{today.exercises.length} exercises</p>
            {doneToday ? (
              <p className="mt-3 text-sm font-semibold text-primary">✓ Completed</p>
            ) : (
              !active && (
                <Button asChild size="lg" className="mt-3 h-12 w-full text-base">
                  <Link to="/workout">Start workout</Link>
                </Button>
              )
            )}
          </>
        ) : (
          <p className="mt-1 text-xl font-bold">Rest day</p>
        )}
      </Panel>

      <div className="grid grid-cols-2 gap-4">
        <Panel>
          <p className="eyebrow">Next</p>
          <p className="mt-1 font-bold">{next.day.label}</p>
          <p className="text-sm text-muted-foreground">{next.day.title}</p>
          <p className="num mt-2 text-xs text-muted-foreground">
            in {next.inDays} day{next.inDays > 1 ? "s" : ""}
          </p>
        </Panel>
        <Panel>
          <p className="eyebrow">This week</p>
          <p className="num mt-1 text-4xl font-bold">
            {ready ? weekCount : "–"}
            <span className="text-lg text-muted-foreground">/3</span>
          </p>
          <p className="text-sm text-muted-foreground">sessions</p>
        </Panel>
      </div>
    </div>
  );
}
