import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Dumbbell, Plus, Repeat, Trash2, X } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { RestTimer } from "@/components/RestTimer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useCustomDays, useSessions } from "@/hooks/use-gymlog";
import { db, type Session, type SetLog } from "@/lib/db";
import { exerciseGifUrl, useExerciseGif, useExercises, type Exercise } from "@/lib/exercises";
import { newCustomDay, saveCustomDays, type CustomDay } from "@/lib/routines";
import { emptySet, newCustomSession, newSession, updateSessionSet } from "@/lib/workout";
import { PROGRAM, getDay, todaysWorkout, type DayKey } from "@/lib/program";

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
  const { data: customDays } = useCustomDays();
  const gifFor = useExerciseGif();
  const active = sessions.find((s) => !s.finishedAt);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => setPick(todaysWorkout(new Date())?.key ?? "mon"), []);
  const [creating, setCreating] = useState(false);
  const [pickerDayId, setPickerDayId] = useState<string | null>(null);

  const patchDay = (id: string, fn: (d: CustomDay) => CustomDay) =>
    void saveCustomDays(customDays.map((d) => (d.id === id ? fn(d) : d)));

  if (!ready || !pick) return null;
  if (active)
    return <ActiveWorkout session={active} history={sessions.filter((s) => s.finishedAt)} />;

  const custom = pick.startsWith("custom:")
    ? customDays.find((d) => `custom:${d.id}` === pick)
    : undefined;
  const pickerDay = pickerDayId ? customDays.find((d) => d.id === pickerDayId) : undefined;

  return (
    <div>
      <PageHeader eyebrow="Workout" title="Choose session" />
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
        {customDays.map((d) => (
          <Button
            variant={pick === `custom:${d.id}` ? "default" : "secondary"}
            key={d.id}
            onClick={() => setPick(`custom:${d.id}`)}
            className={`h-12 truncate rounded-lg border font-semibold ${pick === `custom:${d.id}` ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {d.title}
          </Button>
        ))}
        <Button
          variant="outline"
          onClick={() => setCreating(true)}
          className="h-12 rounded-lg border border-dashed font-semibold"
        >
          <Plus /> New day
        </Button>
      </div>

      {pick.startsWith("custom:") ? (
        custom ? (
          <CustomDayPanel
            day={custom}
            gifFor={gifFor}
            onPatch={(fn) => patchDay(custom.id, fn)}
            onDelete={() => {
              if (confirm(`Delete "${custom.title}" and its routine?`)) {
                void saveCustomDays(customDays.filter((d) => d.id !== custom.id));
                setPick("mon");
              }
            }}
            onAddExercise={() => setPickerDayId(custom.id)}
          />
        ) : (
          <Panel>
            <p className="font-bold">Custom day not found</p>
            <p className="mt-1 text-sm text-muted-foreground">
              It may have been deleted on another device.
            </p>
          </Panel>
        )
      ) : (
        <ProgramDayPanel
          dayKey={pick as DayKey}
          gifFor={gifFor}
          onStart={() => db.putSession(newSession(pick as DayKey))}
        />
      )}

      <CreateDayDialog
        open={creating}
        onOpenChange={setCreating}
        onCreate={(title) => {
          const day = newCustomDay(title);
          void saveCustomDays([...customDays, day]);
          setPick(`custom:${day.id}`);
        }}
      />
      {pickerDay && (
        <ExercisePicker
          open
          onOpenChange={(open) => {
            if (!open) setPickerDayId(null);
          }}
          onSelect={(e) => {
            patchDay(pickerDay.id, (d) => ({
              ...d,
              exercises: [...d.exercises, { name: e.name, exerciseId: e.id, sets: 3, reps: "—" }],
            }));
            setPickerDayId(null);
          }}
        />
      )}
    </div>
  );
}

function ProgramDayPanel({
  dayKey,
  gifFor,
  onStart,
}: {
  dayKey: DayKey;
  gifFor: (name: string, exerciseId?: string) => string | undefined;
  onStart: () => void;
}) {
  const day = getDay(dayKey);
  return (
    <Panel>
      <p className="text-lg font-bold">{day.title}</p>
      <ul className="mt-3 divide-y">
        {day.exercises.map((e) => (
          <li key={e.name} className="flex items-center gap-3 py-3">
            <ExerciseIcon src={gifFor(e.name, e.exerciseId)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{e.name}</span>
              {e.alt && (
                <span className="block truncate text-xs text-muted-foreground">or {e.alt}</span>
              )}
            </span>
            <span className="num shrink-0 text-xs text-muted-foreground">
              {e.sets} sets{e.reps !== "—" && ` × ${e.reps}`}
            </span>
          </li>
        ))}
      </ul>
      <Button size="lg" className="mt-4 h-12 w-full text-base" onClick={onStart}>
        Start {day.label}
      </Button>
    </Panel>
  );
}

function CustomDayPanel({
  day,
  gifFor,
  onPatch,
  onDelete,
  onAddExercise,
}: {
  day: CustomDay;
  gifFor: (name: string, exerciseId?: string) => string | undefined;
  onPatch: (fn: (d: CustomDay) => CustomDay) => void;
  onDelete: () => void;
  onAddExercise: () => void;
}) {
  const setExercise = (i: number, patch: Partial<CustomDay["exercises"][number]>) =>
    onPatch((d) => ({
      ...d,
      exercises: d.exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)),
    }));
  return (
    <Panel>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-lg font-bold">{day.title}</p>
        <Button
          variant="outline"
          onClick={onDelete}
          className="flex h-9 shrink-0 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground"
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </Button>
      </div>
      {day.exercises.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No exercises yet — add some from the library.
        </p>
      ) : (
        <ul className="mt-3 divide-y">
          {day.exercises.map((e, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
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
                  onPatch((d) => ({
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
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="secondary" className="h-12" onClick={onAddExercise}>
          <Plus /> Add Exercise
        </Button>
        <Button
          size="lg"
          className="h-12 text-base"
          disabled={day.exercises.length === 0}
          onClick={() => db.putSession(newCustomSession(day))}
        >
          Start workout
        </Button>
      </div>
    </Panel>
  );
}

function CreateDayDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (title: string) => void;
}) {
  const [title, setTitle] = useState("");
  const submit = () => {
    if (!title.trim()) return;
    onCreate(title);
    setTitle("");
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New custom day</DialogTitle>
          <DialogDescription>Name your routine, e.g. “Day 1 - Push”.</DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Day 1 - Push"
        />
        <Button className="h-11 w-full" onClick={submit} disabled={!title.trim()}>
          Create day
        </Button>
      </DialogContent>
    </Dialog>
  );
}

function ExercisePicker({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (exercise: Exercise) => void;
}) {
  const { exercises, ready, error } = useExercises();
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? exercises.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.bodyPart.toLowerCase().includes(q) ||
            e.equipment.toLowerCase().includes(q),
        )
      : exercises;
    return list.slice(0, 80);
  }, [exercises, query]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col">
        <DialogHeader>
          <DialogTitle>Add exercise</DialogTitle>
          <DialogDescription>
            Search the exercise library{ready ? ` (${exercises.length} exercises)` : ""}.
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, body part or equipment…"
        />
        <ScrollArea className="mt-3 min-h-0 flex-1">
          {!ready && !error && <p className="p-4 text-sm text-muted-foreground">Loading…</p>}
          {error && (
            <p className="p-4 text-sm text-muted-foreground">
              Could not load the exercise library. Check your connection and try again.
            </p>
          )}
          {ready && filtered.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">No exercises match.</p>
          )}
          <ul className="pb-2">
            {filtered.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onSelect(e)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-accent"
                >
                  <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-primary/10 text-primary">
                    <Dumbbell className="h-5 w-5" aria-hidden="true" />
                    <img
                      src={exerciseGifUrl(e.id)}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover"
                      onError={(ev) => {
                        ev.currentTarget.style.display = "none";
                      }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{e.name}</span>
                    <span className="block truncate text-xs capitalize text-muted-foreground">
                      {[e.bodyPart, e.equipment].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

function ActiveWorkout({ session, history }: { session: Session; history: Session[] }) {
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

function ExerciseIcon({ src }: { src?: string | undefined }) {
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
