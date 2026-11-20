import { startOfDay, startOfMonth, startOfWeek, startOfYear } from "date-fns";
import { uid, sessionVolume, type Session, type SetLog } from "./db";
import type { CustomDay } from "./routines";

export const REST_SECONDS = 90;
export const emptySet = (): SetLog => ({ weight: null, reps: null, rir: null, done: false });
export function newCustomSession(day: CustomDay): Session {
  return {
    id: uid(),
    day: `custom:${day.id}`,
    title: `Custom — ${day.title}`,
    startedAt: Date.now(),
    finishedAt: null,
    exercises: day.exercises.map((exercise) => ({
      name: exercise.name,
      planned: `${exercise.sets} × ${exercise.reps}`,
      exerciseId: exercise.exerciseId,
      sets: Array.from({ length: exercise.sets }, emptySet),
    })),
  };
}
export function updateSessionSet(
  session: Session,
  ei: number,
  si: number,
  patch: Partial<SetLog>,
  now = Date.now(),
  restSeconds = REST_SECONDS,
): Session {
  return {
    ...session,
    ...(patch.done ? { restTimer: { endAt: now + restSeconds * 1000, seconds: restSeconds } } : {}),
    exercises: session.exercises.map((exercise, i) =>
      i === ei
        ? {
            ...exercise,
            sets: exercise.sets.map((set, j) => (j === si ? { ...set, ...patch } : set)),
          }
        : exercise,
    ),
  };
}
export function weeklyVolumes(sessions: Session[]) {
  const weeks = new Map<number, number>();
  for (const session of sessions) {
    if (session.finishedAt === null) continue;
    const week = startOfWeek(session.startedAt, { weekStartsOn: 1 }).getTime();
    weeks.set(week, (weeks.get(week) ?? 0) + sessionVolume(session));
  }
  return [...weeks.entries()].sort((a, b) => a[0] - b[0]).slice(-8);
}
export type VolumePeriod = "session" | "weekly" | "monthly" | "yearly" | "all";
/** Total kg volume per period bucket, sorted ascending by bucket start. */
export function periodVolumes(
  sessions: Session[],
  period: VolumePeriod,
): { t: number; v: number }[] {
  const bucketOf = (ts: number) =>
    period === "session"
      ? startOfDay(ts).getTime()
      : period === "weekly"
        ? startOfWeek(ts, { weekStartsOn: 1 }).getTime()
        : period === "monthly"
          ? startOfMonth(ts).getTime()
          : period === "yearly"
            ? startOfYear(ts).getTime()
            : 0;
  const map = new Map<number, number>();
  for (const s of sessions) {
    if (s.finishedAt === null) continue;
    const k = bucketOf(s.startedAt);
    map.set(k, (map.get(k) ?? 0) + sessionVolume(s));
  }
  const all = [...map.entries()].sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, v }));
  if (period === "all") return all.slice(-1);
  if (period === "yearly") return all;
  return all.slice(-12);
}
export function remainingSeconds(endAt: number, now: number) {
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

/** Epley formula: 1RM = weight × (1 + reps/30). Returns null for invalid inputs. */
export function epley1RM(weight: number | null, reps: number | null): number | null {
  if (weight == null || reps == null || reps <= 0 || weight <= 0) return null;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}
