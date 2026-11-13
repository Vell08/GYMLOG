import { useEffect, useMemo, useState } from "react";
import Papa from "papaparse";

export interface Exercise {
  id: string;
  name: string;
  bodyPart: string;
  equipment: string;
  target: string;
  secondaryMuscles: string[];
}

const CSV_URL = "https://raw.githubusercontent.com/omercotkd/exercises-gifs/main/exercises.csv";
const CACHE_KEY = "gymlog:exercise-library:v3";
const GIF_BASE = "https://raw.githubusercontent.com/omercotkd/exercises-gifs/main/assets";

export const exerciseGifUrl = (id: string) => `${GIF_BASE}/${id}.gif`;

let memory: Exercise[] | null = null;
let pending: Promise<Exercise[]> | null = null;

function parseCsv(text: string): Exercise[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  const secondaryKeys = Object.keys(result.meta.fields ?? {}).filter((k) =>
    k.startsWith("secondaryMuscles/"),
  );
  return result.data
    .map((row) => ({
      id: (row["id"] ?? "").trim(),
      name: (row["name"] ?? "").trim(),
      bodyPart: (row["bodyPart"] ?? "").trim(),
      equipment: (row["equipment"] ?? "").trim(),
      target: (row["target"] ?? "").trim(),
      secondaryMuscles: secondaryKeys.map((k) => (row[k] ?? "").trim()).filter((v) => v !== ""),
    }))
    .filter((e) => e.id !== "" && e.name !== "");
}

export function loadExercises(): Promise<Exercise[]> {
  if (memory) return Promise.resolve(memory);
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const cached = JSON.parse(raw) as Exercise[];
      if (Array.isArray(cached) && cached.length > 0) {
        memory = cached;
        return Promise.resolve(cached);
      }
    }
  } catch {
    /* corrupted cache — refetch */
  }
  pending ??= fetch(CSV_URL)
    .then((res) => {
      if (!res.ok) throw new Error(`Exercise library HTTP ${res.status}`);
      return res.text();
    })
    .then((text) => {
      const list = parseCsv(text);
      memory = list;
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(list));
      } catch {
        /* cache is best-effort */
      }
      return list;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

export function useExercises() {
  const [exercises, setExercises] = useState<Exercise[]>(memory ?? []);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(memory ? "ready" : "loading");
  useEffect(() => {
    let alive = true;
    loadExercises()
      .then((list) => {
        if (!alive) return;
        setExercises(list);
        setStatus("ready");
      })
      .catch(() => {
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);
  return { exercises, ready: status === "ready", error: status === "error" };
}

/** Resolve a GIF url by library id, falling back to a case-insensitive name match. */
export function useExerciseGif() {
  const { exercises } = useExercises();
  return useMemo(() => {
    const byName = new Map(exercises.map((e) => [e.name.toLowerCase(), e.id]));
    return (name: string, exerciseId?: string) => {
      if (exerciseId) return exerciseGifUrl(exerciseId);
      const id = byName.get(name.toLowerCase());
      return id ? exerciseGifUrl(id) : undefined;
    };
  }, [exercises]);
}
