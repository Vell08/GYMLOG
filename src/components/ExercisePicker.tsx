import { useEffect, useMemo, useState } from "react";
import { Dumbbell } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exerciseGifUrl, useExercises, type Exercise } from "@/lib/exercises";

const PAGE_SIZE = 30;

export interface ExerciseConfig {
  sets: number;
  reps: string;
}

export function ExercisePicker({
  open,
  onOpenChange,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (exercise: Exercise, config: ExerciseConfig) => void;
}) {
  const { exercises, ready, error } = useExercises();
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [picked, setPicked] = useState<Exercise | null>(null);
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState("8-12");
  useEffect(() => {
    if (open) {
      setQuery("");
      setVisible(PAGE_SIZE);
      setPicked(null);
      setSets(3);
      setReps("8-12");
    }
  }, [open]);
  useEffect(() => setVisible(PAGE_SIZE), [query]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exercises;
    return exercises.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.bodyPart.toLowerCase().includes(q) ||
        e.equipment.toLowerCase().includes(q),
    );
  }, [exercises, query]);
  const shown = filtered.slice(0, visible);
  const remaining = filtered.length - shown.length;

  const confirm = () => {
    if (!picked) return;
    onSelect(picked, { sets: Math.min(20, Math.max(1, sets)), reps: reps.trim() || "—" });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80vh] flex-col overflow-hidden">
        {picked ? (
          <>
            <DialogHeader>
              <DialogTitle className="truncate">{picked.name}</DialogTitle>
              <DialogDescription className="capitalize">
                {[picked.bodyPart, picked.equipment].filter(Boolean).join(" · ")}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-2 flex items-center gap-4">
              <span className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-800">
                <Dumbbell className="h-8 w-8 text-zinc-400" aria-hidden="true" />
                <img
                  src={exerciseGifUrl(picked.id)}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(ev) => {
                    ev.currentTarget.style.display = "none";
                  }}
                />
              </span>
              <p className="text-sm text-muted-foreground">
                Set your target sets and reps, then add it to the routine.
              </p>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="block">
                <span className="eyebrow">Target sets</span>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={20}
                  value={sets}
                  onChange={(e) => setSets(Math.max(1, Number(e.target.value) || 1))}
                  className="num mt-1 h-12 text-center text-lg"
                />
              </label>
              <label className="block">
                <span className="eyebrow">Target reps</span>
                <Input
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  placeholder="8-12"
                  className="num mt-1 h-12 text-center text-lg"
                />
              </label>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="secondary" className="h-12" onClick={() => setPicked(null)}>
                Batal
              </Button>
              <Button
                className="h-12 bg-[#a3e635] font-bold text-zinc-950 hover:bg-[#a3e635]/90"
                onClick={confirm}
              >
                Tambahkan ke Program
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add exercise</DialogTitle>
              <DialogDescription>
                Search the exercise library{ready ? ` (${exercises.length} exercises)` : ""}.
              </DialogDescription>
            </DialogHeader>
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, body part or equipment…"
            />
            <div className="mt-3 max-h-[80vh] min-h-0 flex-1 overflow-y-auto">
              {!ready && !error && (
                <p className="p-4 text-sm text-muted-foreground">Loading exercise library…</p>
              )}
              {error && (
                <p className="p-4 text-sm text-muted-foreground">
                  Could not load the exercise library. Check your connection and try again.
                </p>
              )}
              {ready && filtered.length === 0 && (
                <p className="p-4 text-sm text-muted-foreground">No exercises match.</p>
              )}
              <ul className="pb-2">
                {shown.map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setPicked(e)}
                      className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-accent"
                    >
                      <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted">
                        <Dumbbell className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                        <img
                          src={exerciseGifUrl(e.id)}
                          alt=""
                          loading="lazy"
                          className="absolute inset-0 h-full w-full bg-muted object-cover"
                          onError={(ev) => {
                            ev.currentTarget.style.display = "none";
                          }}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{e.name}</span>
                        <span className="block truncate text-xs capitalize text-muted-foreground">
                          {[e.bodyPart, e.equipment].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {ready && remaining > 0 && (
                <div className="sticky bottom-0 bg-background/95 p-2 backdrop-blur">
                  <Button
                    variant="secondary"
                    className="h-10 w-full"
                    onClick={() => setVisible((v) => v + PAGE_SIZE)}
                  >
                    Load more ({remaining} remaining)
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
