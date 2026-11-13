import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Repeat } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { RestTimer } from "@/components/RestTimer";
import { Button } from "@/components/ui/button";
import { useSessions } from "@/hooks/use-gymlog";
import { db, type Session, type SetLog } from "@/lib/db";
import { emptySet, newSession, updateSessionSet } from "@/lib/workout";
import {
  PROGRAM,
  exerciseImageUrl,
  getDay,
  todaysWorkout,
  type DayKey,
} from "@/lib/program";

export const Route = createFileRoute("/workout")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Workout" },
      { name: "description", content: "Log sets, reps, weight and RIR for today's session." },
      { property: "og:title", content: "GYMLOG — Workout" },
      {
        property: "og:description",
        content: "Log sets, reps, weight and RIR for today's session.",
      },
    ],
  }),
  component: WorkoutPage,
});

function WorkoutPage() {
  const { data: sessions, ready } = useSessions();
  const active = sessions.find((s) => !s.finishedAt);
  const [pick, setPick] = useState<DayKey | null>(null);
  useEffect(() => setPick(todaysWorkout(new Date())?.key ?? "mon"), []);

  if (!ready || !pick) return null;
  if (active)
    return <ActiveWorkout session={active} history={sessions.filter((s) => s.finishedAt)} />;

  const day = getDay(pick);
  return (
    <div>
      <PageHeader eyebrow="Toji Program" title="Choose session" />
      <div className="mb-4 grid grid-cols-3 gap-2">
        {PROGRAM.map((d) => (
          <Button
            variant={pick === d.key ? "default" : "secondary"}
            key={d.key}
            onClick={() => setPick(d.key)}
            className={`h-12 rounded-lg border font-semibold ${pick === d.key ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {d.label.slice(0, 3)}
          </Button>
        ))}
      </div>
      <Panel>
        <p className="text-lg font-bold">{day.title}</p>
        <ul className="mt-3 divide-y">
          {day.exercises.map((e) => (
            <li key={e.name} className="flex items-center gap-3 py-2 text-sm">
              <ExerciseImage
                src={e.imageUrl}
                name={e.name}
                className="h-12 w-12 shrink-0 rounded-lg"
              />
              <span className="min-w-0 flex-1">
                {e.name}
                {e.alt && <span className="text-muted-foreground"> / {e.alt}</span>}
              </span>
              <span className="num shrink-0 text-muted-foreground">
                {e.sets} sets{e.reps !== "—" && ` × ${e.reps}`}
              </span>
            </li>
          ))}
        </ul>
        <Button
          size="lg"
          className="mt-4 h-12 w-full text-base"
          onClick={() => db.putSession(newSession(pick))}
        >
          Start {day.label}
        </Button>
      </Panel>
    </div>
  );
}

function ActiveWorkout({ session, history }: { session: Session; history: Session[] }) {
  const navigate = useNavigate();
  const [current, setCurrent] = useState(session);
  const latest = useRef(session);
  const [saveError, setSaveError] = useState("");
  const timer = current.restTimer;
  const persist = (next: Session) => {
    latest.current = next;
    setCurrent(next);
    setSaveError("");
    return db
      .putSession(next)
      .catch(() =>
        setSaveError("Could not save on this device. Please export a backup and free storage."),
      );
  };

  const previous = useMemo(() => {
    const map = new Map<string, SetLog[]>();
    for (const s of history) {
      for (const e of s.exercises) {
        if (!map.has(e.name) && e.sets.some((x) => x.done))
          map.set(
            e.name,
            e.sets.filter((x) => x.done),
          );
      }
    }
    return map;
  }, [history]);

  const updateSet = (ei: number, si: number, patch: Partial<SetLog>) => {
    void persist(updateSessionSet(latest.current, ei, si, patch));
  };
  const addSet = (ei: number) => {
    const next = latest.current;
    void persist({
      ...next,
      exercises: next.exercises.map((e, i) =>
        i === ei ? { ...e, sets: [...e.sets, emptySet()] } : e,
      ),
    });
  };
  const swap = (ei: number) => {
    const next = latest.current;
    void persist({
      ...next,
      exercises: next.exercises.map((e, i) =>
        i !== ei || !e.alt ? e : { ...e, name: e.alt, alt: e.name },
      ),
    });
  };

  const doneSets = current.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const totalSets = current.exercises.reduce((a, e) => a + e.sets.length, 0);

  const finish = async () => {
    if (doneSets === 0 && !confirm("No sets completed. Finish anyway?")) return;
    await db.putSession({ ...latest.current, finishedAt: Date.now(), restTimer: null });
    navigate({ to: "/history" });
  };
  const discard = async () => {
    if (confirm("Discard this workout? Logged sets will be deleted."))
      await db.deleteSession(session.id);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={`In progress · ${doneSets}/${totalSets} sets`}
        title={current.title.split(" — ").slice(1).join(" — ") || current.title}
      />

      {current.exercises.map((ex, ei) => {
        const prev = previous.get(ex.name);
        return (
          <Panel key={ei} className="overflow-hidden">
            <ExerciseImage
              src={exerciseImageUrl(ex)}
              name={ex.name}
              className="-mx-4 -mt-4 mb-4 block h-44 w-[calc(100%+2rem)] max-w-none rounded-b-none rounded-t-xl border-b sm:h-56"
            />
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">{ex.name}</p>
                <p className="num text-xs text-muted-foreground">{ex.planned}</p>
              </div>
              {ex.alt && (
                <Button
                  variant="outline"
                  onClick={() => swap(ei)}
                  className="flex h-9 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground"
                >
                  <Repeat className="h-3.5 w-3.5" /> {ex.alt.replace(" Machine", "")}
                </Button>
              )}
            </div>
            <p className="num mt-2 text-xs text-muted-foreground">
              Last:{" "}
              {prev
                ? prev.map((s) => `${s.weight ?? "–"}×${s.reps ?? "–"}`).join("  ")
                : "no previous data"}
            </p>
            <div className="mt-3 grid grid-cols-[1rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.75fr)_3rem] items-center gap-2">
              <span />
              <span className="eyebrow text-center">kg</span>
              <span className="eyebrow text-center">reps</span>
              <span className="eyebrow text-center">rir</span>
              <span />
              {ex.sets.map((s, si) => (
                <SetRow key={si} index={si} set={s} onChange={(p) => updateSet(ei, si, p)} />
              ))}
            </div>
            <Button variant="outline" className="mt-3 h-12 w-full" onClick={() => addSet(ei)}>
              <Plus /> Add Set
            </Button>
          </Panel>
        );
      })}

      {saveError && (
        <p role="alert" className="text-destructive">
          {saveError}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="lg" className="h-12" onClick={discard}>
          Discard
        </Button>
        <Button size="lg" className="h-12 text-base" onClick={finish}>
          Finish
        </Button>
      </div>

      {timer && (
        <RestTimer
          endAt={timer.endAt}
          seconds={timer.seconds}
          onClose={() => void persist({ ...latest.current, restTimer: null })}
          onRestart={(s) =>
            void persist({
              ...latest.current,
              restTimer: { endAt: Date.now() + s * 1000, seconds: s },
            })
          }
        />
      )}
    </div>
  );
}

function ExerciseImage({
  src,
  name,
  className,
}: {
  src: string | undefined;
  name: string;
  className: string;
}) {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={`${name} demonstration`}
      loading="lazy"
      decoding="async"
      className={`bg-muted object-cover ${className}`}
    />
  );
}

function NumInput({
  value,
  onChange,
  step,
  label,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  step: string;
  label: string;
}) {
  return (
    <input
      aria-label={label}
      type="number"
      inputMode="decimal"
      step={step}
      min={0}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Math.max(0, Number(e.target.value)))}
      className="field num h-14 min-w-0 px-1 text-center text-lg"
    />
  );
}

function SetRow({
  index,
  set,
  onChange,
}: {
  index: number;
  set: SetLog;
  onChange: (p: Partial<SetLog>) => void;
}) {
  return (
    <>
      <span className="num text-sm text-muted-foreground">{index + 1}</span>
      <NumInput
        label={`Set ${index + 1} weight`}
        step="0.5"
        value={set.weight}
        onChange={(v) => onChange({ weight: v })}
      />
      <NumInput
        label={`Set ${index + 1} reps`}
        step="1"
        value={set.reps}
        onChange={(v) => onChange({ reps: v })}
      />
      <NumInput
        label={`Set ${index + 1} RIR`}
        step="1"
        value={set.rir}
        onChange={(v) => onChange({ rir: v })}
      />
      <Button
        variant={set.done ? "default" : "secondary"}
        aria-label={`Mark set ${index + 1} ${set.done ? "not done" : "done"}`}
        onClick={() => onChange({ done: !set.done })}
        className={`grid h-12 w-12 place-items-center rounded-lg border ${set.done ? "border-primary bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
      >
        <Check className="h-5 w-5" />
      </Button>
    </>
  );
}
