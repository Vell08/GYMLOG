// Pure body-tracking logic (no storage). Values are always user-entered; nothing is estimated.

export const MEASUREMENT_FIELDS = [
  ["waist", "Waist"],
  ["chest", "Chest"],
  ["armL", "Left arm"],
  ["armR", "Right arm"],
  ["thighL", "Left thigh"],
  ["thighR", "Right thigh"],
  ["hips", "Hips"],
  ["neck", "Neck"],
  ["calves", "Calves"],
] as const;

export const COMPOSITION_FIELDS = [
  ["bodyFat", "Body fat", "%"],
  ["muscle", "Skeletal muscle", "kg"],
  ["water", "Body water", "%"],
] as const;

export type MeasurementKey = (typeof MEASUREMENT_FIELDS)[number][0];
export type CompositionKey = (typeof COMPOSITION_FIELDS)[number][0];
export type NumericKey = "weight" | MeasurementKey | CompositionKey;

export type BodyRecord = {
  id: string;
  date: string; // yyyy-mm-dd
  createdAt: number;
} & Partial<Record<NumericKey, number>>;

export interface BodyGoals {
  weight?: number;
  waist?: number;
  bodyFat?: number;
}

export const NUMERIC_KEYS: NumericKey[] = [
  "weight",
  ...MEASUREMENT_FIELDS.map((f) => f[0]),
  ...COMPOSITION_FIELDS.map((f) => f[0]),
];

/** BMI = kg / m². Returns null when inputs are missing or invalid. Rounded to 1 decimal. */
export function calcBMI(weightKg: number | undefined | null, heightCm: number | undefined | null): number | null {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

export type BMICategory = "Underweight" | "Normal" | "Overweight" | "Obesity";

/** WHO adult classification, applied to the 1-decimal BMI. */
export function bmiCategory(bmi: number): BMICategory {
  if (bmi < 18.5) return "Underweight";
  if (bmi < 25) return "Normal";
  if (bmi < 30) return "Overweight";
  return "Obesity";
}

export const sortByDate = (r: BodyRecord[]) =>
  [...r].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date.localeCompare(b.date)));

/** Records (oldest → newest) that have a value for `key`. */
export function series(records: BodyRecord[], key: NumericKey) {
  return sortByDate(records)
    .filter((r) => typeof r[key] === "number")
    .map((r) => ({ date: r.date, value: r[key] as number }));
}

const dayMs = 86400000;
const toTime = (d: string) => new Date(`${d}T00:00:00`).getTime();

/** Change from the latest value to the most recent value recorded at least `days` earlier. */
export function changeOver(points: { date: string; value: number }[], days: number) {
  const last = points.at(-1);
  if (!last) return null;
  const cutoff = toTime(last.date) - days * dayMs;
  const base = [...points].reverse().find((p) => toTime(p.date) <= cutoff);
  if (!base) return null;
  return { delta: Math.round((last.value - base.value) * 10) / 10, from: base.date };
}

export function sinceDate(range: "1m" | "3m" | "6m" | "1y" | "all", now = new Date()) {
  if (range === "all") return "";
  const months = { "1m": 1, "3m": 3, "6m": 6, "1y": 12 }[range];
  const d = new Date(now);
  d.setMonth(d.getMonth() - months);
  return d.toISOString().slice(0, 10);
}

/** Progress (0..1) from a starting value to a goal; null if not computable. */
export function goalProgress(start: number | undefined, current: number | undefined, goal: number | undefined) {
  if (start == null || current == null || goal == null) return null;
  if (start === goal) return current === goal ? 1 : 0;
  return Math.max(0, Math.min(1, (start - current) / (start - goal)));
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validates body records from a backup; throws on anything malformed. */
export function validateBodyBackup(data: unknown): BodyRecord[] {
  if (!Array.isArray(data)) throw new Error("Backup body section is not a list");
  return data.map((r, i) => {
    if (!r || typeof r !== "object") throw new Error(`Body record ${i + 1} is invalid`);
    const o = r as Record<string, unknown>;
    if (typeof o["id"] !== "string" || typeof o["date"] !== "string" || !DATE_RE.test(o["date"]))
      throw new Error(`Body record ${i + 1} has an invalid id or date`);
    const out: BodyRecord = { id: o["id"], date: o["date"], createdAt: typeof o["createdAt"] === "number" ? o["createdAt"] : 0 };
    for (const k of NUMERIC_KEYS) {
      if (o[k] === undefined || o[k] === null) continue;
      if (typeof o[k] !== "number" || !Number.isFinite(o[k]) || (o[k] as number) < 0)
        throw new Error(`Body record ${i + 1} has an invalid ${k}`);
      out[k] = o[k] as number;
    }
    return out;
  });
}

export const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
