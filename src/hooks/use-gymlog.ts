import { useEffect, useState, useCallback } from "react";
import { db, type Session, type JournalEntry } from "@/lib/db";

function useStore<T>(load: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(() => {
    load().then((d) => {
      setData(d);
      setReady(true);
    });
  }, [load]);
  useEffect(() => {
    refresh();
    window.addEventListener("gymlog:change", refresh);
    return () => window.removeEventListener("gymlog:change", refresh);
  }, [refresh]);
  return { data, ready };
}

const loadSessions = () =>
  db.allSessions().then((s) => s.sort((a, b) => b.startedAt - a.startedAt));
const loadJournal = () =>
  db
    .allJournal()
    .then((j) =>
      j.sort((a, b) =>
        b.date === a.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date),
      ),
    );
const loadRest = () => db.getKV<number>("restSeconds").then((v) => v ?? 90);
const loadRestExercise = () => db.getKV<number>("restExerciseSeconds").then((v) => v ?? 180);
const loadWeightUnit = () =>
  db.getKV<string>("weightUnit").then((v) => (v === "lbs" ? "lbs" : "kg"));

export const useSessions = () => useStore<Session[]>(loadSessions, []);
export const useJournal = () => useStore<JournalEntry[]>(loadJournal, []);
export const useRestSeconds = () => useStore<number>(loadRest, 90);
export const useRestExerciseSeconds = () => useStore<number>(loadRestExercise, 180);
export type WeightUnit = "kg" | "lbs";
export const useWeightUnit = () => useStore<WeightUnit>(loadWeightUnit, "kg");

import type { BodyGoals, BodyRecord } from "@/lib/body";
import { loadCustomDays, type CustomDay } from "@/lib/routines";
const loadBody = () => db.allBody();
const loadHeight = () => db.getKV<number>("heightCm").then((v) => v ?? null);
const loadGoals = () => db.getKV<BodyGoals>("bodyGoals").then((v) => v ?? {});
export const useBody = () => useStore<BodyRecord[]>(loadBody, []);
export const useHeight = () => useStore<number | null>(loadHeight, null);
export const useGoals = () => useStore<BodyGoals>(loadGoals, {});
export const useCustomDays = () => useStore<CustomDay[]>(loadCustomDays, []);
