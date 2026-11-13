export type DayKey = "mon" | "wed" | "fri";

export interface PlannedExercise {
  name: string;
  sets: number;
  reps: string;
  alt?: string;
  imageUrl: string;
}

export interface WorkoutDay {
  key: DayKey;
  weekday: number; // 0=Sun
  label: string;
  title: string;
  exercises: PlannedExercise[];
}

export const PLACEHOLDER_EXERCISE_GIF =
  "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=800&auto=format&fit=crop";

const CHEST_PRESS_GIF =
  "https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExbG52Z2F5eW9xZ3R4Z3R4Z3R4Z3R4Z3R4Z3R4Z3R4JmVwPXYxX2ludGVybmFsX2dpZl9ieV9pZCZjdD1n/l0HlvtIPzPdt2usKs/giphy.gif";
// The v1.* tracking path for this GIF returns 404; the canonical path serves it.
const LAT_PULLDOWN_GIF = "https://media.giphy.com/media/3o7TKr7Vz0Q2rC9q5W/giphy.gif";

export const PROGRAM: WorkoutDay[] = [
  {
    key: "mon",
    weekday: 1,
    label: "Monday",
    title: "Chest & Back A",
    exercises: [
      { name: "Chest Press Machine", sets: 4, reps: "8–12", imageUrl: CHEST_PRESS_GIF },
      { name: "Lat Pulldown", sets: 4, reps: "8–12", imageUrl: LAT_PULLDOWN_GIF },
      { name: "Seated Row", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Chest Fly", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Lateral Raise", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Back Extension", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
    ],
  },
  {
    key: "wed",
    weekday: 3,
    label: "Wednesday",
    title: "Legs & Core",
    exercises: [
      { name: "Leg Press", sets: 4, reps: "10–15", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Leg Extension", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Prone Leg Curl", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Abdominal Crunch", sets: 4, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Torso Rotation", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Cable Biceps Curl", sets: 2, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
    ],
  },
  {
    key: "fri",
    weekday: 5,
    label: "Friday",
    title: "Chest, Back & Shoulders B",
    exercises: [
      { name: "Chest Fly", sets: 3, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Seated Row", sets: 4, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Shoulder Press", sets: 4, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Lat Pulldown", sets: 3, reps: "—", imageUrl: LAT_PULLDOWN_GIF },
      { name: "Lateral Raise", sets: 4, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Rope Triceps Pushdown", sets: 2, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
      { name: "Rope Hammer Curl", sets: 2, reps: "—", imageUrl: PLACEHOLDER_EXERCISE_GIF },
    ],
  },
];

export function getDay(key: DayKey): WorkoutDay {
  const day = PROGRAM.find((d) => d.key === key);
  if (!day) throw new Error("Unknown workout day");
  return day;
}

/** Sessions saved before images existed have no imageUrl, so fall back to the program entry. */
export function exerciseImageUrl(exercise: { name: string; imageUrl?: string | undefined }): string | undefined {
  if (exercise.imageUrl) return exercise.imageUrl;
  for (const day of PROGRAM) {
    const match = day.exercises.find((e) => e.name === exercise.name);
    if (match) return match.imageUrl;
  }
  return undefined;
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
