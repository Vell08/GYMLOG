export type DayKey = "mon" | "wed" | "fri";

export interface PlannedExercise {
  name: string;
  sets: number;
  reps: string;
  alt?: string;
  exerciseId?: string; // exercise-library id for the demo GIF
}

export interface WorkoutDay {
  key: DayKey;
  weekday: number; // 0=Sun
  label: string;
  title: string;
  exercises: PlannedExercise[];
}

export const PROGRAM: WorkoutDay[] = [
  {
    key: "mon",
    weekday: 1,
    label: "Monday",
    title: "Chest & Back A",
    exercises: [
      { name: "Chest Press Machine", sets: 4, reps: "8–12" },
      { name: "Lat Pulldown", sets: 4, reps: "8–12" },
      { name: "Seated Row", sets: 3, reps: "—" },
      { name: "Chest Fly", sets: 3, reps: "—" },
      { name: "Lateral Raise", sets: 3, reps: "—" },
      { name: "Back Extension", sets: 3, reps: "—" },
    ],
  },
  {
    key: "wed",
    weekday: 3,
    label: "Wednesday",
    title: "Legs & Core",
    exercises: [
      { name: "Leg Press", sets: 4, reps: "10–15" },
      { name: "Leg Extension", sets: 3, reps: "—" },
      { name: "Prone Leg Curl", sets: 3, reps: "—" },
      { name: "Abdominal Crunch", sets: 4, reps: "—" },
      { name: "Torso Rotation", sets: 3, reps: "—" },
      { name: "Cable Biceps Curl", sets: 2, reps: "—" },
    ],
  },
  {
    key: "fri",
    weekday: 5,
    label: "Friday",
    title: "Chest, Back & Shoulders B",
    exercises: [
      { name: "Chest Fly", sets: 3, reps: "—" },
      { name: "Seated Row", sets: 4, reps: "—" },
      { name: "Shoulder Press", sets: 4, reps: "—" },
      { name: "Lat Pulldown", sets: 3, reps: "—" },
      { name: "Lateral Raise", sets: 4, reps: "—" },
      { name: "Rope Triceps Pushdown", sets: 2, reps: "—" },
      { name: "Rope Hammer Curl", sets: 2, reps: "—" },
    ],
  },
];

export function getDay(key: DayKey): WorkoutDay {
  const day = PROGRAM.find((d) => d.key === key);
  if (!day) throw new Error("Unknown workout day");
  return day;
}

export function todaysWorkout(date: Date): WorkoutDay | undefined {
  return PROGRAM.find((d) => d.weekday === date.getDay());
}

/** Next scheduled workout strictly after `date`'s weekday. */
export function nextWorkout(date: Date): { day: WorkoutDay; inDays: number } {
  const wd = date.getDay();
  for (let i = 1; i <= 7; i++) {
    const d = PROGRAM.find((p) => p.weekday === (wd + i) % 7);
    if (d) return { day: d, inDays: i };
  }
  return { day: getDay("mon"), inDays: 7 };
}
