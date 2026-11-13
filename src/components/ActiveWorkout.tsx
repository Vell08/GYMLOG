import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check, Dumbbell, Plus, Repeat } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { RestTimer } from "@/components/RestTimer";
import { Button } from "@/components/ui/button";
import { db, type Session, type SetLog } from "@/lib/db";
import { useExerciseGif } from "@/lib/exercises";
import { emptySet, updateSessionSet } from "@/lib/workout";

export function ActiveWorkout({ session, history }: { session: Session; history: Session[] }) {
  const navigate = useNavigate();
  const gifFor = useExerciseGif();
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
          <Panel key={ei}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <ExerciseIcon src={gifFor(ex.name, ex.exerciseId)} />
                <div className="min-w-0">
                  <p className="truncate text-base font-bold tracking-tight">{ex.name}</p>
                  <p className="num text-xs text-muted-foreground">{ex.planned}</p>
                </div>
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

export function ExerciseIcon({ src }: { src?: string | undefined }) {
  return (
    <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary/10 text-primary">
      <Dumbbell className="h-5 w-5" aria-hidden="true" />
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}
    </span>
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
