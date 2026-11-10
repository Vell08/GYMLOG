import type { DayKey } from "./program";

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
  sets: SetLog[];
}
export interface Session {
  id: string;
  day: DayKey;
  title: string;
  startedAt: number;
  finishedAt: number | null; // null = unfinished/active
  exercises: ExerciseLog[];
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
const VERSION = 1;
type StoreName = "sessions" | "journal" | "kv";

let dbPromise: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("sessions")) db.createObjectStore("sessions", { keyPath: "id" });
        if (!db.objectStoreNames.contains("journal")) db.createObjectStore("journal", { keyPath: "id" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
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

export const db = {
  allSessions: () => tx<Session[]>("sessions", "readonly", (s) => s.getAll()),
  putSession: async (v: Session) => {
    await tx("sessions", "readwrite", (s) => s.put(v));
    emit();
  },
  deleteSession: async (id: string) => {
    await tx("sessions", "readwrite", (s) => s.delete(id));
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
  getKV: <T>(key: string) => tx<T | undefined>("kv", "readonly", (s) => s.get(key) as IDBRequest<T | undefined>),
  setKV: async (key: string, v: unknown) => {
    await tx("kv", "readwrite", (s) => s.put(v, key));
    emit();
  },
  async exportAll() {
    const [sessions, journal, restSeconds] = await Promise.all([
      this.allSessions(),
      this.allJournal(),
      this.getKV<number>("restSeconds"),
    ]);
    return { app: "GYMLOG", version: 1, exportedAt: new Date().toISOString(), sessions, journal, settings: { restSeconds } };
  },
  async importAll(data: unknown) {
    const d = data as { app?: string; sessions?: Session[]; journal?: JournalEntry[]; settings?: { restSeconds?: number } };
    if (!d || d.app !== "GYMLOG" || !Array.isArray(d.sessions) || !Array.isArray(d.journal)) {
      throw new Error("Not a valid GYMLOG backup file");
    }
    const conn = await open();
    await new Promise<void>((resolve, reject) => {
      const t = conn.transaction(["sessions", "journal", "kv"], "readwrite");
      const ss = t.objectStore("sessions");
      const js = t.objectStore("journal");
      ss.clear();
      js.clear();
      d.sessions!.forEach((x) => ss.put(x));
      d.journal!.forEach((x) => js.put(x));
      if (typeof d.settings?.restSeconds === "number") t.objectStore("kv").put(d.settings.restSeconds, "restSeconds");
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
    });
    emit();
  },
};

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const setVolume = (s: SetLog) => (s.done && s.weight && s.reps ? s.weight * s.reps : 0);
export const sessionVolume = (s: Session) =>
  s.exercises.reduce((a, e) => a + e.sets.reduce((b, x) => b + setVolume(x), 0), 0);
