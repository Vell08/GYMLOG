import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Check, Repeat } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { RestTimer } from "@/components/RestTimer";
import { Button } from "@/components/ui/button";
import { useRestSeconds, useSessions } from "@/hooks/use-gymlog";
import { db, uid, type ExerciseLog, type Session, type SetLog } from "@/lib/db";
import { PROGRAM, getDay, todaysWorkout, type DayKey } from "@/lib/program";

export const Route = createFileRoute("/workout")({
  head: () => ({
    meta: [
      { title: "GYMLOG — Workout" },
      { name: "description", content: "Log sets, reps, weight and RIR for today's session." },
      { property: "og:title", content: "GYMLOG — Workout" },
      { property: "og:description", content: "Log sets, reps, weight and RIR for today's session." },
    ],
  }),
  component: WorkoutPage,
});

function newSession(key: DayKey): Session {
  const d = getDay(key);
  return {
    id: uid(),
    day: key,
    title: `${d.label} — ${d.title}`,
    startedAt: Date.now(),
    finishedAt: null,
    exercises: d.exercises.map((e) => ({
      name: e.name,
      planned: `${e.sets} × ${e.reps}`,
      alt: e.alt,
      sets: Array.from({ length: e.sets }, () => ({ weight: null, reps: null, rir: null, done: false })),
    })),
  };
}

function WorkoutPage() {
  const { data: sessions, ready } = useSessions();
  const active = sessions.find((s) => !s.finishedAt);
  const [pick, setPick] = useState<DayKey | null>(null);
  useEffect(() => setPick(todaysWorkout(new Date())?.key ?? "mon"), []);

  if (!ready || !pick) return null;
  if (active) return <ActiveWorkout session={active} history={sessions.filter((s) => s.finishedAt)} />;

  const day = getDay(pick);
  return (
    <div>
      <PageHeader eyebrow="Workout" title="Choose session" />
      <div className="mb-4 grid grid-cols-3 gap-2">
        {PROGRAM.map((d) => (
          <button
            key={d.key}
            onClick={() => setPick(d.key)}
            className={`h-12 rounded-lg border font-semibold ${pick === d.key ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
          >
            {d.label.slice(0, 3)}
          </button>
        ))}
      </div>
      <Panel>
        <p className="text-lg font-bold">{day.title}</p>
        <ul className="mt-3 divide-y">
          {day.exercises.map((e) => (
            <li key={e.name} className="flex justify-between py-2 text-sm">
              <span>{e.name}{e.alt && <span className="text-muted-foreground"> / {e.alt}</span>}</span>
              <span className="num text-muted-foreground">{e.sets} × {e.reps}</span>
            </li>
          ))}
        </ul>
        <Button size="lg" className="mt-4 h-12 w-full text-base" onClick={() => db.putSession(newSession(pick))}>
          Start {day.label}
        </Button>
      </Panel>
    </div>
  );
}

function ActiveWorkout({ session, history }: { session: Session; history: Session[] }) {
  const navigate = useNavigate();
  const { data: restSeconds } = useRestSeconds();
  const [timer, setTimer] = useState<{ endAt: number; seconds: number } | null>(null);

  const previous = useMemo(() => {
    const map = new Map<string, SetLog[]>();
    for (const s of history) {
      for (const e of s.exercises) {
        if (!map.has(e.name) && e.sets.some((x) => x.done)) map.set(e.name, e.sets.filter((x) => x.done));
      }
    }
    return map;
  }, [history]);

  const save = (exercises: ExerciseLog[]) => db.putSession({ ...session, exercises });

  const updateSet = (ei: number, si: number, patch: Partial<SetLog>) => {
    const exercises = session.exercises.map((e, i) =>
      i !== ei ? e : { ...e, sets: e.sets.map((x, j) => (j === si ? { ...x, ...patch } : x)) },
    );
    void save(exercises);
    if (patch.done) setTimer({ endAt: Date.now() + restSeconds * 1000, seconds: restSeconds });
  };

  const swap = (ei: number) => {
    const exercises = session.exercises.map((e, i) => (i !== ei || !e.alt ? e : { ...e, name: e.alt, alt: e.name }));
    void save(exercises);
  };

  const doneSets = session.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const totalSets = session.exercises.reduce((a, e) => a + e.sets.length, 0);

  const finish = async () => {
    if (doneSets === 0 && !confirm("No sets completed. Finish anyway?")) return;
    await db.putSession({ ...session, finishedAt: Date.now() });
    navigate({ to: "/history" });
  };
  const discard = async () => {
    if (confirm("Discard this workout? Logged sets will be deleted.")) await db.deleteSession(session.id);
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow={`In progress · ${doneSets}/${totalSets} sets`} title={getDay(session.day).title} />

      {session.exercises.map((ex, ei) => {
        const prev = previous.get(ex.name);
        return (
          <Panel key={ei}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">{ex.name}</p>
                <p className="num text-xs text-muted-foreground">{ex.planned}</p>
              </div>
              {ex.alt && (
                <button onClick={() => swap(ei)} className="flex h-9 items-center gap-1 rounded-md border px-2 text-xs text-muted-foreground">
                  <Repeat className="h-3.5 w-3.5" /> {ex.alt.replace(" Machine", "")}
                </button>
              )}
            </div>
            <p className="num mt-2 text-xs text-muted-foreground">
              Last: {prev ? prev.map((s) => `${s.weight ?? "–"}×${s.reps ?? "–"}`).join("  ") : "no previous data"}
            </p>
            <div className="mt-3 grid grid-cols-[1.5rem_1fr_1fr_1fr_3rem] items-center gap-2">
              <span />
              <span className="eyebrow text-center">kg</span>
              <span className="eyebrow text-center">reps</span>
              <span className="eyebrow text-center">rir</span>
              <span />
              {ex.sets.map((s, si) => (
                <SetRow key={si} index={si} set={s} onChange={(p) => updateSet(ei, si, p)} />
              ))}
            </div>
          </Panel>
        );
      })}

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" size="lg" className="h-12" onClick={discard}>Discard</Button>
        <Button size="lg" className="h-12 text-base" onClick={finish}>Finish</Button>
      </div>

      {timer && (
        <RestTimer
          endAt={timer.endAt}
          seconds={timer.seconds}
          onClose={() => setTimer(null)}
          onRestart={(s) => setTimer({ endAt: Date.now() + s * 1000, seconds: s })}
        />
      )}
    </div>
  );
}

function NumInput({ value, onChange, step, label }: { value: number | null; onChange: (v: number | null) => void; step: string; label: string }) {
  return (
    <input
      aria-label={label}
      type="number"
      inputMode="decimal"
      step={step}
      min={0}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      className="field num text-center"
    />
  );
}

function SetRow({ index, set, onChange }: { index: number; set: SetLog; onChange: (p: Partial<SetLog>) => void }) {
  return (
    <>
      <span className="num text-sm text-muted-foreground">{index + 1}</span>
      <NumInput label={`Set ${index + 1} weight`} step="0.5" value={set.weight} onChange={(v) => onChange({ weight: v })} />
      <NumInput label={`Set ${index + 1} reps`} step="1" value={set.reps} onChange={(v) => onChange({ reps: v })} />
      <NumInput label={`Set ${index + 1} RIR`} step="1" value={set.rir} onChange={(v) => onChange({ rir: v })} />
      <button
        aria-label={`Mark set ${index + 1} ${set.done ? "not done" : "done"}`}
        onClick={() => onChange({ done: !set.done })}
        className={`grid h-12 w-12 place-items-center rounded-lg border ${set.done ? "border-primary bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
      >
        <Check className="h-5 w-5" />
      </button>
    </>
  );
}
