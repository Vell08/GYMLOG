import { db, uid } from "./db";

export interface CustomExercise {
  name: string;
  exerciseId?: string; // exercise-library id, used for the demo GIF
  sets: number;
  reps: string; // e.g. "8–12" or "—"
}

export interface CustomDay {
  id: string;
  title: string;
  exercises: CustomExercise[];
}

export const CUSTOM_DAYS_KEY = "customDays";

export const loadCustomDays = () => db.getKV<CustomDay[]>(CUSTOM_DAYS_KEY).then((v) => v ?? []);

export const saveCustomDays = (days: CustomDay[]) => db.setKV(CUSTOM_DAYS_KEY, days);

export const newCustomDay = (title: string): CustomDay => ({
  id: uid(),
  title: title.trim() || "Custom Day",
  exercises: [],
});
