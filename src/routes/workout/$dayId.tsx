import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, MousePointerClick, Plus, Trash2, X } from "lucide-react";
import { ActiveWorkout, ExerciseIcon } from "@/components/ActiveWorkout";
import { ExercisePicker } from "@/components/ExercisePicker";
import { PageHeader, Panel } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { useCustomDays, useSessions } from "@/hooks/use-gymlog";
import { db } from "@/lib/db";
import { useExerciseGif } from "@/lib/exercises";
import { saveCustomDays, type CustomDay } from "@/lib/routines";
import { newCustomSession } from "@/lib/workout";

export const Route = createFileRoute("/workout/$dayId")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Workout Day" },
      { name: "description", content: "Build a custom routine and start your session." },
      { property: "og:title", content: "GYMLOG — Workout Day" },
      { property: "og:description", content: "Build a custom routine and start your session." },
    ],
  }),
  component: DayDetailPage,
});

function DayDetailPage() {
  const { dayId } = Route.useParams();
  const { data: sessions, ready } = useSessions();
  const { data: customDays } = useCustomDays();
  const gifFor = useExerciseGif();
  const navigate = useNavigate();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [flashIndex, setFlashIndex] = useState<number | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tipDismissed, setTipDismissed] = useState(false);
  const day = customDays.find((d) => d.id === dayId);
  const showTip =
    !tipDismissed && (day?.exercises.length ?? 0) > 0 && !localStorage.getItem("gymlog:tip-start");
  useEffect(() => {
    if (showTip) localStorage.setItem("gymlog:tip-start", "1");
  }, [showTip]);
  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  if (!ready) return null;
  const active = sessions.find((s) => !s.finishedAt);
  if (active)
    return <ActiveWorkout session={active} history={sessions.filter((s) => s.finishedAt)} />;

  if (!day)
    return (
      <div>
        <PageHeader eyebrow="Workout" title="Day not found" />
        <Panel>
          <p className="text-sm text-muted-foreground">
            This day may have been deleted on another device.
          </p>
          <Button asChild variant="secondary" className="mt-4 h-11 w-full">
            <Link to="/workout">Back to days</Link>
          </Button>
        </Panel>
      </div>
    );

  const patchDay = (fn: (d: CustomDay) => CustomDay) =>
    void saveCustomDays(customDays.map((d) => (d.id === day.id ? fn(d) : d)));
  const setExercise = (i: number, patch: Partial<CustomDay["exercises"][number]>) =>
    patchDay((d) => ({
      ...d,
      exercises: d.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)),
    }));

  return (
    <div>
      <PageHeader eyebrow="Custom day" title={day.title} />
      <Link
        to="/workout"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> All days
      </Link>

      <Panel>
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Routine</p>
          <Button
            variant="outline"
            onClick={() => {
              if (confirm(`Delete "${day.title}" and its routine?`)) {
                void saveCustomDays(customDays.filter((d) => d.id !== day.id));
                navigate({ to: "/workout" });
              }
            }}
            className="flex h-9 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete day
          </Button>
        </div>
        {day.exercises.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No exercises yet — add some from the library.
          </p>
        ) : (
          <ul className="mt-3 divide-y">
            {day.exercises.map((e, i) => (
              <li
                key={i}
                className={`flex items-center gap-3 rounded-lg py-3 transition-colors ${
                  i === flashIndex ? "bg-[#a3e635]/10 ring-1 ring-[#a3e635]/60" : ""
                }`}
              >
                <ExerciseIcon src={gifFor(e.name, e.exerciseId)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{e.name}</span>
                  <span className="mt-1 flex items-center gap-2">
                    <input
                      aria-label={`${e.name} sets`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={e.sets}
                      onChange={(ev) =>
                        setExercise(i, { sets: Math.max(1, Number(ev.target.value) || 1) })
                      }
                      className="field num h-8 w-14 px-1 text-center text-sm"
                    />
                    <span className="text-xs text-muted-foreground">sets ×</span>
                    <input
                      aria-label={`${e.name} reps`}
                      value={e.reps}
                      placeholder="reps"
                      onChange={(ev) => setExercise(i, { reps: ev.target.value })}
                      className="field h-8 w-24 px-2 text-sm"
                    />
                  </span>
                </span>
                <Button
                  variant="ghost"
                  aria-label={`Remove ${e.name}`}
                  onClick={() =>
                    patchDay((d) => ({
                      ...d,
                      exercises: d.exercises.filter((_, j) => j !== i),
                    }))
                  }
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-muted-foreground"
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        {showTip && (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-[#a3e635]/30 bg-[#a3e635]/10 px-3 py-2 text-xs text-[#a3e635]">
            <MousePointerClick className="h-4 w-4 shrink-0" aria-hidden="true" />
            Tip: tap "Start workout" when you're ready to log your sets.
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <Button variant="secondary" className="h-12" onClick={() => setPickerOpen(true)}>
            <Plus /> Add Exercise
          </Button>
          <Button
            size="lg"
            className="h-12 text-base"
            disabled={day.exercises.length === 0}
            onClick={() => {
              void db.putSession(newCustomSession(day));
              navigate({ to: "/workout" });
            }}
          >
            Start workout
          </Button>
        </div>
      </Panel>

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(e, cfg) => {
          const index = day.exercises.length;
          patchDay((d) => ({
            ...d,
            exercises: [
              ...d.exercises,
              { name: e.name, exerciseId: e.id, sets: cfg.sets, reps: cfg.reps },
            ],
          }));
          toast.success(`${e.name} added to ${day.title}`, {
            style: { borderColor: "#a3e635" },
          });
          setFlashIndex(index);
          if (flashTimer.current) clearTimeout(flashTimer.current);
          flashTimer.current = setTimeout(() => setFlashIndex(null), 1600);
        }}
      />
    </div>
  );
}
