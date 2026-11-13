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

const unsplash = (photoId: string) =>
  `https://images.unsplash.com/photo-${photoId}?q=80&w=800&auto=format&fit=crop`;

export const PLACEHOLDER_EXERCISE_GIF = unsplash("1534438327276-14e5300c3a48");

const IMG = {
  chestPress: unsplash("1585152968992-d2b9444408cc"),
  latPulldown: unsplash("1603287681836-b174ce5074c2"),
  seatedRow: unsplash("1579758629938-03607ccdbaba"),
  chestFly: unsplash("1597452485669-2c7bb5fef90d"),
  lateralRaise: unsplash("1583454110551-21f2fa2afe61"),
  backExtension: unsplash("1541534741688-6078c6bfb5c5"),
  legPress: unsplash("1567598508481-65985588e295"),
  legExtension: unsplash("1517836357463-d25dfeac3438"),
  legCurl: unsplash("1534367507873-d2d7e24c797f"),
  abCrunch: unsplash("1566241142559-40e1dab266c6"),
  torsoRotation: unsplash("1599058917212-d750089bc07e"),
  bicepsCurl: unsplash("1581009146145-b5ef050c2e1e"),
  shoulderPress: unsplash("1532029837206-abbe2b7620e3"),
  tricepsPushdown: unsplash("1598971639058-fab3c3109a00"),
  hammerCurl: unsplash("1584735935682-2f2b69dff9d2"),
};

export const PROGRAM: WorkoutDay[] = [
  {
    key: "mon",
    weekday: 1,
    label: "Monday",
    title: "Chest & Back A",
    exercises: [
      { name: "Chest Press Machine", sets: 4, reps: "8–12", imageUrl: IMG.chestPress },
      { name: "Lat Pulldown", sets: 4, reps: "8–12", imageUrl: IMG.latPulldown },
      { name: "Seated Row", sets: 3, reps: "—", imageUrl: IMG.seatedRow },
      { name: "Chest Fly", sets: 3, reps: "—", imageUrl: IMG.chestFly },
      { name: "Lateral Raise", sets: 3, reps: "—", imageUrl: IMG.lateralRaise },
      { name: "Back Extension", sets: 3, reps: "—", imageUrl: IMG.backExtension },
    ],
  },
  {
    key: "wed",
    weekday: 3,
    label: "Wednesday",
    title: "Legs & Core",
    exercises: [
      { name: "Leg Press", sets: 4, reps: "10–15", imageUrl: IMG.legPress },
      { name: "Leg Extension", sets: 3, reps: "—", imageUrl: IMG.legExtension },
      { name: "Prone Leg Curl", sets: 3, reps: "—", imageUrl: IMG.legCurl },
      { name: "Abdominal Crunch", sets: 4, reps: "—", imageUrl: IMG.abCrunch },
      { name: "Torso Rotation", sets: 3, reps: "—", imageUrl: IMG.torsoRotation },
      { name: "Cable Biceps Curl", sets: 2, reps: "—", imageUrl: IMG.bicepsCurl },
    ],
  },
  {
    key: "fri",
    weekday: 5,
    label: "Friday",
    title: "Chest, Back & Shoulders B",
    exercises: [
      { name: "Chest Fly", sets: 3, reps: "—", imageUrl: IMG.chestFly },
      { name: "Seated Row", sets: 4, reps: "—", imageUrl: IMG.seatedRow },
      { name: "Shoulder Press", sets: 4, reps: "—", imageUrl: IMG.shoulderPress },
      { name: "Lat Pulldown", sets: 3, reps: "—", imageUrl: IMG.latPulldown },
      { name: "Lateral Raise", sets: 4, reps: "—", imageUrl: IMG.lateralRaise },
      { name: "Rope Triceps Pushdown", sets: 2, reps: "—", imageUrl: IMG.tricepsPushdown },
      { name: "Rope Hammer Curl", sets: 2, reps: "—", imageUrl: IMG.hammerCurl },
    ],
  },
];

export function getDay(key: DayKey): WorkoutDay {
  const day = PROGRAM.find((d) => d.key === key);
  if (!day) throw new Error("Unknown workout day");
  return day;
}

/** Saved sessions may hold missing or outdated URLs, so the current program entry wins. */
export function exerciseImageUrl(exercise: { name: string; imageUrl?: string | undefined }): string | undefined {
  for (const day of PROGRAM) {
    const match = day.exercises.find((e) => e.name === exercise.name);
    if (match) return match.imageUrl;
  }
  return exercise.imageUrl;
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
