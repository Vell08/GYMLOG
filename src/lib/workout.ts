import { startOfWeek } from "date-fns";
import { uid, sessionVolume, type Session, type SetLog } from "./db";
import { getDay, type DayKey } from "./program";
import type { CustomDay } from "./routines";

export const REST_SECONDS = 90;
export const emptySet = (): SetLog => ({ weight: null, reps: null, rir: null, done: false });
export function newSession(key: DayKey): Session {
  const day = getDay(key);
  return {
    id: uid(),
    day: key,
    title: `${day.label} — ${day.title}`,
    startedAt: Date.now(),
    finishedAt: null,
    exercises: day.exercises.map((exercise) => ({
      name: exercise.name,
      planned: `${exercise.sets} × ${exercise.reps}`,
      alt: exercise.alt,
      exerciseId: exercise.exerciseId,
      sets: Array.from({ length: exercise.sets }, emptySet),
    })),
  };
}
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
): Session {
  return {
    ...session,
    ...(patch.done
      ? { restTimer: { endAt: now + REST_SECONDS * 1000, seconds: REST_SECONDS } }
      : {}),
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
export function remainingSeconds(endAt: number, now: number) {
  return Math.max(0, Math.ceil((endAt - now) / 1000));
}

/** Epley formula: 1RM = weight × (1 + reps/30). Returns null for invalid inputs. */
export function epley1RM(weight: number | null, reps: number | null): number | null {
  if (weight == null || reps == null || reps <= 0 || weight <= 0) return null;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}
