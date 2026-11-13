import { validateBodyBackup, type BodyRecord, type BodyGoals } from "./body";

export interface SetLog {
  weight: number | null;
  reps: number | null;
  rir: number | null;
  done: boolean;
}
export interface ExerciseLog {
  name: string;
  planned: string; // e.g. "3 × 8–12"
  alt?: string | undefined;
  exerciseId?: string | undefined; // exercise-library id for the demo GIF
  sets: SetLog[];
}
export interface Session {
  id: string;
  day: string; // program DayKey ("mon"|"wed"|"fri") or "custom:<id>"
  title: string;
  startedAt: number;
  finishedAt: number | null; // null = unfinished/active
  exercises: ExerciseLog[];
  restTimer?: { endAt: number; seconds: number } | null;
}
export interface JournalEntry {
  id: string;
  date: string; // yyyy-mm-dd
  pain: number;
  location: string;
  clicking: boolean;
  stiffness: string;
  fatigue: string;
  notes: string;
  createdAt: number;
}

const DB_NAME = "gymlog";
const VERSION = 2;
type StoreName = "sessions" | "journal" | "kv" | "body";

let dbPromise: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("sessions"))
          db.createObjectStore("sessions", { keyPath: "id" });
        if (!db.objectStoreNames.contains("journal"))
          db.createObjectStore("journal", { keyPath: "id" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        if (!db.objectStoreNames.contains("body")) db.createObjectStore("body", { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        let result: T;
        if (req) req.onsuccess = () => (result = req.result);
        t.oncomplete = () => resolve(result);
        t.onerror = () => reject(t.error);
      }),
  );
}

const emit = () => window.dispatchEvent(new Event("gymlog:change"));
const SNAPSHOT_PREFIX = "gymlog:session:";
function clearSnapshots() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(SNAPSHOT_PREFIX)) localStorage.removeItem(key);
  }
}

export const db = {
  allSessions: () => tx<Session[]>("sessions", "readonly", (s) => s.getAll()),
  putSession: async (v: Session) => {
    // Synchronous recovery copy; IndexedDB remains the durable source of truth.
    try {
      localStorage.setItem(`${SNAPSHOT_PREFIX}${v.id}`, JSON.stringify(v));
    } catch {
      /* IndexedDB still saves if localStorage is full. */
    }
    await tx("sessions", "readwrite", (s) => s.put(v));
    emit();
  },
  deleteSession: async (id: string) => {
    await tx("sessions", "readwrite", (s) => s.delete(id));
    localStorage.removeItem(`${SNAPSHOT_PREFIX}${id}`);
    emit();
  },
  allJournal: () => tx<JournalEntry[]>("journal", "readonly", (s) => s.getAll()),
  putJournal: async (v: JournalEntry) => {
    await tx("journal", "readwrite", (s) => s.put(v));
    emit();
  },
  deleteJournal: async (id: string) => {
    await tx("journal", "readwrite", (s) => s.delete(id));
    emit();
  },
  allBody: () => tx<BodyRecord[]>("body", "readonly", (s) => s.getAll()),
  putBody: async (v: BodyRecord) => {
    await tx("body", "readwrite", (s) => s.put(v));
    emit();
  },
  deleteBody: async (id: string) => {
    await tx("body", "readwrite", (s) => s.delete(id));
    emit();
  },
  getKV: <T>(key: string) =>
    tx<T | undefined>("kv", "readonly", (s) => s.get(key) as IDBRequest<T | undefined>),
  setKV: async (key: string, v: unknown) => {
    await tx("kv", "readwrite", (s) => s.put(v, key));
    emit();
  },
  async exportAll() {
    const [sessions, journal, restSeconds, body, heightCm, bodyGoals] = await Promise.all([
      this.allSessions(),
      this.allJournal(),
      this.getKV<number>("restSeconds"),
      this.allBody(),
      this.getKV<number>("heightCm"),
      this.getKV<BodyGoals>("bodyGoals"),
    ]);
    return {
      app: "GYMLOG",
      version: 2,
      exportedAt: new Date().toISOString(),
      sessions,
      journal,
      body,
      settings: { restSeconds, heightCm, bodyGoals },
    };
  },
  async importAll(data: unknown) {
    const d = data as {
      app?: string;
      sessions?: Session[];
      journal?: JournalEntry[];
      body?: unknown;
      settings?: { restSeconds?: number; heightCm?: number; bodyGoals?: BodyGoals };
    };
    if (!d || d.app !== "GYMLOG" || !Array.isArray(d.sessions) || !Array.isArray(d.journal)) {
      throw new Error("Not a valid GYMLOG backup file");
    }
    if (!d.sessions.every((x) => x && typeof x.id === "string" && Array.isArray(x.exercises)))
      throw new Error("Backup has invalid workout records");
    // Old (v1) backups have no body section: keep existing body data untouched in that case.
    const body = d.body === undefined ? null : validateBodyBackup(d.body);
    const conn = await open();
    await new Promise<void>((resolve, reject) => {
      const t = conn.transaction(["sessions", "journal", "kv", "body"], "readwrite");
      if (body) {
        const bs = t.objectStore("body");
        bs.clear();
        body.forEach((x) => bs.put(x));
      }
      const kv = t.objectStore("kv");
      if (typeof d.settings?.heightCm === "number") kv.put(d.settings.heightCm, "heightCm");
      if (d.settings?.bodyGoals && typeof d.settings.bodyGoals === "object")
        kv.put(d.settings.bodyGoals, "bodyGoals");
      const ss = t.objectStore("sessions");
      const js = t.objectStore("journal");
      ss.clear();
      js.clear();
      d.sessions?.forEach((x) => ss.put(x));
      d.journal?.forEach((x) => js.put(x));
      if (typeof d.settings?.restSeconds === "number")
        t.objectStore("kv").put(d.settings.restSeconds, "restSeconds");
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
    clearSnapshots();
    emit();
  },
};

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const setVolume = (s: SetLog) =>
  s.done &&
  s.weight != null &&
  s.reps != null &&
  Number.isFinite(s.weight) &&
  Number.isFinite(s.reps) &&
  s.weight >= 0 &&
  s.reps >= 0
    ? s.weight * s.reps
    : 0;
export const sessionVolume = (s: Session) =>
  s.exercises.reduce((a, e) => a + e.sets.reduce((b, x) => b + setVolume(x), 0), 0);
