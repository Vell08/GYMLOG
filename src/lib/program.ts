export type DayKey = "mon" | "wed" | "fri";

export interface PlannedExercise {
  name: string;
  sets: number;
  reps: string;
  alt?: string;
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
    title: "Chest, Back & Legs A",
    exercises: [
      { name: "Chest Press Machine", sets: 3, reps: "8–12" },
      { name: "Lat Pulldown", sets: 3, reps: "8–12" },
      { name: "Seated Row Machine", sets: 3, reps: "10–12" },
      { name: "Leg Extension", sets: 2, reps: "12–15" },
      { name: "Prone Leg Curl", sets: 2, reps: "12–15" },
      { name: "Cable Biceps Curl", sets: 2, reps: "10–12" },
    ],
  },
  {
    key: "wed",
    weekday: 3,
    label: "Wednesday",
    title: "Shoulders, Arms & Core",
    exercises: [
      { name: "Shoulder Press Machine", sets: 3, reps: "8–12" },
      { name: "Lateral Raise", sets: 3, reps: "12–15" },
      { name: "Rope Triceps Pushdown", sets: 3, reps: "10–12" },
      { name: "Rope Hammer Curl", sets: 3, reps: "10–12" },
      { name: "Abdominal Crunch Machine", sets: 3, reps: "12–15" },
    ],
  },
  {
    key: "fri",
    weekday: 5,
    label: "Friday",
    title: "Chest, Back, Legs B & Arms",
    exercises: [
      { name: "Chest Fly Machine", sets: 2, reps: "12–15", alt: "Chest Press Machine" },
      { name: "Lat Pulldown", sets: 3, reps: "10–12" },
      { name: "Seated Row Machine", sets: 2, reps: "10–12" },
      { name: "Leg Extension", sets: 2, reps: "12–15" },
      { name: "Prone Leg Curl", sets: 2, reps: "12–15" },
      { name: "Overhead Cable Triceps Extension", sets: 2, reps: "10–12" },
      { name: "Cable Biceps Curl", sets: 2, reps: "10–12" },
    ],
  },
];

export const getDay = (key: DayKey) => PROGRAM.find((d) => d.key === key)!;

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
  return { day: PROGRAM[0]!, inDays: 7 };
}
