import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { startOfWeek } from "date-fns";
import { Dumbbell } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { MuscleHeatmap } from "@/components/MuscleHeatmap";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCustomDays, useSessions } from "@/hooks/use-gymlog";

const WELCOME_KEY = "gymlog:welcome-seen";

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
  const { data: customDays, ready: daysReady } = useCustomDays();
  const navigate = useNavigate();
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  useEffect(() => {
    if (daysReady && customDays.length === 0 && !localStorage.getItem(WELCOME_KEY)) {
      setWelcomeOpen(true);
    }
  }, [daysReady, customDays.length]);
  if (!now) return null;

  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const weekCount = sessions.filter((s) => s.finishedAt && s.startedAt >= weekStart).length;
  const active = sessions.find((s) => !s.finishedAt);
  const start = () => {
    localStorage.setItem(WELCOME_KEY, "1");
    setWelcomeOpen(false);
    navigate({ to: "/workout" });
  };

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

      {customDays.length === 0 ? (
        <Panel className="border-dashed border-white/15 py-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#a3e635]/15 text-[#a3e635]">
            <Dumbbell className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-4 font-bold">No workout schedule yet</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
            You don't have any workout days yet. Let's create your first one!
          </p>
          <Button
            asChild
            className="mt-5 h-12 w-full bg-[#a3e635] font-bold text-zinc-950 hover:bg-[#a3e635]/90"
          >
            <Link to="/workout">Create Workout Schedule</Link>
          </Button>
        </Panel>
      ) : (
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
                <Link to="/workout">Open workout</Link>
              </Button>
            )}
          </Panel>
          <Panel>
            <p className="eyebrow">This week</p>
            <p className="num mt-1 text-4xl font-bold">{ready ? weekCount : "–"}</p>
            <p className="text-sm text-muted-foreground">sessions</p>
          </Panel>
        </div>
      )}

      <MuscleHeatmap />

      <Dialog open={welcomeOpen} onOpenChange={setWelcomeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Welcome to GYMLOG!</DialogTitle>
            <DialogDescription>
              This app is for logging your workouts. Start by building your own workout schedule —
              pick exercises from a library of 1300+ movements with demo GIFs.
            </DialogDescription>
          </DialogHeader>
          <Button
            className="h-11 w-full bg-[#a3e635] font-bold text-zinc-950 hover:bg-[#a3e635]/90"
            onClick={start}
          >
            Got it, let's start
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
