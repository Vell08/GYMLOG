import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Check, Dumbbell, Plus, Repeat, Timer, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/BottomNav";
import { ExercisePicker, type ExerciseConfig } from "@/components/ExercisePicker";
import { RestTimer } from "@/components/RestTimer";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { db, formatWeight, type ExerciseLog, type Session, type SetLog } from "@/lib/db";
import { useExerciseGif, type Exercise } from "@/lib/exercises";
import {
  useRestExerciseSeconds,
  useRestSeconds,
  useWeightUnit,
  type WeightUnit,
} from "@/hooks/use-gymlog";
import { emptySet, updateSessionSet } from "@/lib/workout";

export function ActiveWorkout({ session, history }: { session: Session; history: Session[] }) {
  const navigate = useNavigate();
  const gifFor = useExerciseGif();
  const { data: restSeconds } = useRestSeconds();
  const { data: restExerciseSeconds } = useRestExerciseSeconds();
  const { data: weightUnit } = useWeightUnit();
  const [current, setCurrent] = useState(session);
  const latest = useRef(session);
  const [saveError, setSaveError] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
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
    void persist(updateSessionSet(latest.current, ei, si, patch, Date.now(), restSeconds));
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
  const removeSet = (ei: number, si: number) => {
    if (!confirm("Remove this set?")) return;
    const next = latest.current;
    void persist({
      ...next,
      exercises: next.exercises.map((e, i) =>
        i === ei ? { ...e, sets: e.sets.filter((_, j) => j !== si) } : e,
      ),
    });
  };
  const removeExercise = (ei: number) => {
    const name = latest.current.exercises[ei]?.name ?? "this exercise";
    if (!confirm(`Remove "${name}" from this workout?`)) return;
    const next = latest.current;
    void persist({
      ...next,
      exercises: next.exercises.filter((_, i) => i !== ei),
    });
  };
  const addExercise = (exercise: Exercise, cfg: ExerciseConfig) => {
    const next = latest.current;
    const log: ExerciseLog = {
      name: exercise.name,
      planned: `${cfg.sets} × ${cfg.reps}`,
      exerciseId: exercise.id,
      sets: Array.from({ length: cfg.sets }, emptySet),
    };
    void persist({ ...next, exercises: [...next.exercises, log] });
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
  const startExerciseRest = () => {
    const s = restExerciseSeconds;
    void persist({
      ...latest.current,
      restTimer: { endAt: Date.now() + s * 1000, seconds: s },
    });
  };

  const doneSets = current.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const totalSets = current.exercises.reduce((a, e) => a + e.sets.length, 0);

  const finish = async () => {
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
          <section key={ei} className="relative rounded-xl border bg-card p-5">
            <Button
              variant="ghost"
              aria-label={`Remove ${ex.name}`}
              onClick={() => removeExercise(ei)}
              className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:text-destructive"
            >
              <X className="h-4 w-4" />
            </Button>
            <div className="flex flex-col items-center px-6 pt-1 text-center">
              <ExerciseIcon large src={gifFor(ex.name, ex.exerciseId)} />
              <h3 className="mt-4 whitespace-normal break-words text-xl font-bold text-white">
                {toTitleCase(ex.name)}
              </h3>
              <p className="num mt-1 text-xs text-zinc-500">
                Last:{" "}
                {prev
                  ? prev.map((s) => `${formatWeight(s)}×${s.reps ?? "–"}`).join("  ")
                  : "no previous data"}
              </p>
              {ex.alt && (
                <Button
                  variant="outline"
                  onClick={() => swap(ei)}
                  className="mt-2 flex h-8 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground"
                >
                  <Repeat className="h-3.5 w-3.5" /> or {ex.alt.replace(" Machine", "")}
                </Button>
              )}
            </div>
            <div className="mt-4 border-t border-zinc-800 pt-4">
              <div className="grid grid-cols-[1rem_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.75fr)_3rem_2.25rem] items-center gap-2">
                <span />
                <span className="eyebrow text-center">{weightUnit}</span>
                <span className="eyebrow text-center">reps</span>
                <span className="eyebrow text-center">rir</span>
                <span />
                <span />
                {ex.sets.map((s, si) => (
                  <SetRow
                    key={si}
                    index={si}
                    set={s}
                    unit={weightUnit}
                    onChange={(p) => updateSet(ei, si, p)}
                    onDelete={() => removeSet(ei, si)}
                  />
                ))}
              </div>
              <Button variant="outline" className="mt-3 h-11 w-full" onClick={startExerciseRest}>
                <Timer /> Rest to Next Exercise · {restExerciseSeconds}s
              </Button>
              <Button variant="outline" className="mt-3 h-11 w-full" onClick={() => addSet(ei)}>
                <Plus /> Add Set
              </Button>
            </div>
          </section>
        );
      })}

      <Button
        variant="secondary"
        className="h-12 w-full border-dashed"
        onClick={() => setPickerOpen(true)}
      >
        <Plus /> Add Exercise
      </Button>

      {saveError && (
        <p role="alert" className="text-destructive">
          {saveError}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="lg" className="h-12" onClick={discard}>
          Discard
        </Button>
        <Button size="lg" className="h-12 text-base" onClick={() => setFinishOpen(true)}>
          Finish
        </Button>
      </div>

      <ExercisePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        onSelect={(e, cfg) => addExercise(e, cfg)}
      />

      <AlertDialog open={finishOpen} onOpenChange={setFinishOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finish workout?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to finish this session? Make sure all sets are logged.
              {doneSets === 0 && " No sets have been completed yet."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void finish()}>Yes, Finish</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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

const toTitleCase = (s: string) =>
  s.replace(/\w\S*/g, (w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase());

export function ExerciseIcon({
  src,
  large = false,
}: {
  src?: string | undefined;
  large?: boolean;
}) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden ${
        large
          ? "h-32 w-32 rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400"
          : "h-10 w-10 rounded-lg bg-primary/10 text-primary"
      }`}
    >
      <Dumbbell className={large ? "h-12 w-12" : "h-5 w-5"} aria-hidden="true" />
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

function WeightInput({
  set,
  unit,
  onChange,
  label,
}: {
  set: SetLog;
  unit: WeightUnit;
  onChange: (p: Partial<SetLog>) => void;
  label: string;
}) {
  const raw = set.weightText ?? (set.weight != null ? String(set.weight) : "");
  return (
    <input
      aria-label={label}
      type="text"
      inputMode="decimal"
      value={raw}
      onChange={(e) => {
        const t = e.target.value;
        if (t.trim() === "") {
          onChange({ weight: null, weightText: null });
          return;
        }
        const n = Number(t);
        if (Number.isFinite(n)) {
          onChange({ weight: Math.max(0, n), weightText: t, unit });
        } else {
          onChange({ weight: null, weightText: t });
        }
      }}
      className="field num h-14 min-w-0 px-1 text-center text-lg"
    />
  );
}

function SetRow({
  index,
  set,
  unit,
  onChange,
  onDelete,
}: {
  index: number;
  set: SetLog;
  unit: WeightUnit;
  onChange: (p: Partial<SetLog>) => void;
  onDelete: () => void;
}) {
  return (
    <>
      <span className="num text-sm text-muted-foreground">{index + 1}</span>
      <WeightInput label={`Set ${index + 1} weight`} set={set} unit={unit} onChange={onChange} />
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
      <Button
        variant="ghost"
        aria-label={`Delete set ${index + 1}`}
        onClick={onDelete}
        className="grid h-10 w-9 place-items-center rounded-md text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    </>
  );
}
