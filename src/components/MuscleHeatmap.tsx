import { useMemo, useState } from "react";
import { startOfWeek } from "date-fns";
import {
  BicepsFlexed,
  Bone,
  Dumbbell,
  Footprints,
  HeartPulse,
  Shield,
  type LucideIcon,
} from "lucide-react";
import { Panel } from "@/components/BottomNav";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { setVolume } from "@/lib/db";
import { useSessions } from "@/hooks/use-gymlog";
import { useExercises } from "@/lib/exercises";
import { musclesFor, type MuscleCategory } from "@/lib/muscles";

const GROUPS: { id: MuscleCategory; label: string; icon: LucideIcon }[] = [
  { id: "chest", label: "Chest", icon: HeartPulse },
  { id: "back", label: "Back", icon: Bone },
  { id: "legs", label: "Legs", icon: Footprints },
  { id: "shoulders", label: "Shoulders", icon: Dumbbell },
  { id: "arms", label: "Arms", icon: BicepsFlexed },
  { id: "core", label: "Core", icon: Shield },
];

interface MuscleHit {
  name: string;
  date: number;
  sets: number;
  volume: number;
}

const formatDate = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

export function MuscleHeatmap() {
  const { data: sessions } = useSessions();
  const { exercises } = useExercises();
  const [selected, setSelected] = useState<MuscleCategory | null>(null);

  const trained = useMemo(() => {
    const hits = new Map<MuscleCategory, MuscleHit[]>();
    const start = startOfWeek(new Date(), { weekStartsOn: 1 }).getTime();
    const end = start + 7 * 24 * 60 * 60 * 1000;
    const byId = new Map(exercises.map((e) => [e.id, e]));
    const byName = new Map(exercises.map((e) => [e.name.toLowerCase(), e]));
    for (const s of sessions) {
      if (s.finishedAt === null || s.startedAt < start || s.startedAt >= end) continue;
      for (const ex of s.exercises) {
        const doneSets = ex.sets.filter((set) => set.done);
        if (doneSets.length === 0) continue;
        const lib =
          (ex.exerciseId ? byId.get(ex.exerciseId) : undefined) ??
          byName.get(ex.name.toLowerCase());
        const hit: MuscleHit = {
          name: ex.name,
          date: s.startedAt,
          sets: doneSets.length,
          volume: doneSets.reduce((a, set) => a + setVolume(set), 0),
        };
        for (const g of musclesFor(lib)) {
          const list = hits.get(g) ?? [];
          list.push(hit);
          hits.set(g, list);
        }
      }
    }
    for (const list of hits.values()) list.sort((a, b) => b.date - a.date);
    return hits;
  }, [sessions, exercises]);

  const selectedGroup = GROUPS.find((g) => g.id === selected);
  const selectedHits = selected ? (trained.get(selected) ?? []) : [];

  return (
    <>
      <Panel className="border-white/10 shadow-lg shadow-black/30">
        <p className="text-lg font-bold">
          Muscle Focus{" "}
          <span className="text-sm font-normal text-muted-foreground">(This week)</span>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          {GROUPS.map(({ id, label, icon: Icon }) => {
            // unique exercise names for the card badge
            const unique = new Set(trained.get(id)?.map((h) => h.name) ?? []).size;
            const isTrained = unique > 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelected(id)}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-3 py-4 text-center transition-colors hover:brightness-125 ${
                  isTrained
                    ? "border-[#a3e635]/60 bg-[#a3e635]/15 text-[#a3e635]"
                    : "border-white/10 bg-[#18181b] text-zinc-500"
                }`}
              >
                <Icon className="h-6 w-6" aria-hidden="true" />
                <span className="text-sm font-bold">{label}</span>
                <span className="text-[11px] text-muted-foreground">
                  {isTrained ? `${unique} exercise${unique === 1 ? "" : "s"}` : "Not trained yet"}
                </span>
              </button>
            );
          })}
        </div>
      </Panel>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedGroup?.label} — This Week</DialogTitle>
            <DialogDescription>
              {selectedHits.length} logged exercise{selectedHits.length === 1 ? "" : "s"}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[70vh] overflow-y-auto">
            {selectedHits.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No {selectedGroup?.label.toLowerCase()} work logged this week yet.
              </p>
            ) : (
              <ul className="divide-y">
                {selectedHits.map((hit, i) => (
                  <li key={i} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{hit.name}</span>
                      <span className="num block text-xs text-muted-foreground">
                        {formatDate(hit.date)}
                      </span>
                    </span>
                    <span className="num shrink-0 text-right text-xs text-muted-foreground">
                      {hit.sets} set{hit.sets === 1 ? "" : "s"}
                      <br />
                      {hit.volume.toLocaleString()} kg
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
