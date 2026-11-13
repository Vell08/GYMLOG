export type MuscleGroup =
  "chest" | "back" | "shoulders" | "arms" | "core" | "quads" | "hamstrings" | "glutes" | "calves";

export const MUSCLE_GROUPS: { id: MuscleGroup; label: string }[] = [
  { id: "chest", label: "Chest" },
  { id: "back", label: "Back" },
  { id: "shoulders", label: "Shoulders" },
  { id: "arms", label: "Arms" },
  { id: "core", label: "Core" },
  { id: "quads", label: "Quads" },
  { id: "hamstrings", label: "Hamstrings" },
  { id: "glutes", label: "Glutes" },
  { id: "calves", label: "Calves" },
];

/** CSV `target` values → heatmap regions. */
const TARGET_MAP: Record<string, MuscleGroup[]> = {
  pectorals: ["chest"],
  lats: ["back"],
  traps: ["back"],
  "upper back": ["back"],
  "levator scapulae": ["back"],
  "serratus anterior": ["back"],
  spine: ["back"],
  delts: ["shoulders"],
  biceps: ["arms"],
  triceps: ["arms"],
  forearms: ["arms"],
  abs: ["core"],
  quads: ["quads"],
  hamstrings: ["hamstrings"],
  glutes: ["glutes"],
  calves: ["calves"],
  abductors: ["quads", "hamstrings"],
  adductors: ["quads", "hamstrings"],
};

/** CSV `bodyPart` fallback when `target` is missing or unmapped. */
const BODYPART_MAP: Record<string, MuscleGroup[]> = {
  chest: ["chest"],
  back: ["back"],
  shoulders: ["shoulders"],
  waist: ["core"],
  "upper arms": ["arms"],
  "lower arms": ["arms"],
  "upper legs": ["quads", "hamstrings"],
  "lower legs": ["calves"],
};

export function muscleGroupsFor(exercise?: { target?: string; bodyPart?: string }): MuscleGroup[] {
  if (!exercise) return [];
  const target = exercise.target?.trim().toLowerCase() ?? "";
  if (target && TARGET_MAP[target]) return TARGET_MAP[target];
  const bodyPart = exercise.bodyPart?.trim().toLowerCase() ?? "";
  return BODYPART_MAP[bodyPart] ?? [];
}
