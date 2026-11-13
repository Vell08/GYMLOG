/**
 * Maps exercise-library muscle names (CSV `target` and `secondaryMuscles`,
 * falling back to `bodyPart`) to the six heatmap categories.
 */
export type MuscleCategory = "chest" | "back" | "legs" | "shoulders" | "arms" | "core";

const NAME_MAP: Record<string, MuscleCategory[]> = {
  // chest
  pectorals: ["chest"],
  chest: ["chest"],
  "upper chest": ["chest"],
  serratus: ["chest", "core"],
  "serratus anterior": ["chest", "core"],
  // back
  lats: ["back"],
  "latissimus dorsi": ["back"],
  traps: ["back"],
  trapezius: ["back"],
  "upper back": ["back"],
  rhomboids: ["back"],
  "lower back": ["back"],
  spine: ["back"],
  back: ["back"],
  "levator scapulae": ["back"],
  // shoulders
  delts: ["shoulders"],
  deltoids: ["shoulders"],
  shoulders: ["shoulders"],
  "rear deltoids": ["shoulders"],
  "rotator cuff": ["shoulders"],
  // arms
  biceps: ["arms"],
  brachialis: ["arms"],
  triceps: ["arms"],
  forearms: ["arms"],
  forearm: ["arms"],
  // core
  abs: ["core"],
  abdominals: ["core"],
  "lower abs": ["core"],
  obliques: ["core"],
  core: ["core"],
  waist: ["core"],
  // legs
  quads: ["legs"],
  quadriceps: ["legs"],
  hamstrings: ["legs"],
  glutes: ["legs"],
  gluteal: ["legs"],
  calves: ["legs"],
  soleus: ["legs"],
  shins: ["legs"],
  abductors: ["legs"],
  adductors: ["legs"],
  "inner thighs": ["legs"],
  "hip flexors": ["legs"],
  groin: ["legs"],
};

/** CSV `bodyPart` fallback when neither `target` nor secondaries map. */
const BODYPART_MAP: Record<string, MuscleCategory[]> = {
  chest: ["chest"],
  back: ["back"],
  shoulders: ["shoulders"],
  waist: ["core"],
  "upper arms": ["arms"],
  "lower arms": ["arms"],
  "upper legs": ["legs"],
  "lower legs": ["legs"],
};

function lookup(name: string): MuscleCategory[] {
  return NAME_MAP[name.trim().toLowerCase()] ?? [];
}

export function musclesFor(exercise?: {
  target?: string;
  bodyPart?: string;
  secondaryMuscles?: string[];
}): MuscleCategory[] {
  if (!exercise) return [];
  const muscles = new Set<MuscleCategory>();
  for (const m of lookup(exercise.target ?? "")) muscles.add(m);
  for (const s of exercise.secondaryMuscles ?? []) {
    for (const m of lookup(s)) muscles.add(m);
  }
  if (muscles.size === 0) {
    for (const m of BODYPART_MAP[exercise.bodyPart?.trim().toLowerCase() ?? ""] ?? [])
      muscles.add(m);
  }
  return [...muscles];
}
