import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Activity, ChevronRight, Dumbbell, Flame, HeartPulse, Plus, Zap } from "lucide-react";
import { ActiveWorkout } from "@/components/ActiveWorkout";
import { PageHeader, Panel } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useCustomDays, useSessions } from "@/hooks/use-gymlog";
import { newCustomDay, saveCustomDays } from "@/lib/routines";

const DAY_ICONS = [Dumbbell, Activity, Flame, Zap, HeartPulse] as const;

export const Route = createFileRoute("/workout/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Workout" },
      { name: "description", content: "Pick a custom day and log sets, reps, weight and RIR." },
      { property: "og:title", content: "GYMLOG — Workout" },
      {
        property: "og:description",
        content: "Pick a custom day and log sets, reps, weight and RIR.",
      },
    ],
  }),
  component: WorkoutPage,
});

function WorkoutPage() {
  const { data: sessions, ready } = useSessions();
  const { data: customDays } = useCustomDays();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  if (!ready) return null;
  const active = sessions.find((s) => !s.finishedAt);
  if (active)
    return <ActiveWorkout session={active} history={sessions.filter((s) => s.finishedAt)} />;

  return (
    <div>
      <PageHeader eyebrow="Workout" title="Choose a day" />
      {customDays.length === 0 ? (
        <Panel className="border-dashed border-white/15">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#a3e635]/15 text-[#a3e635]">
              <Dumbbell className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-bold">No days yet</p>
              <p className="text-sm text-muted-foreground">Build your first routine in 3 steps:</p>
            </div>
          </div>
          <ol className="mt-4 space-y-2.5 text-sm">
            <li className="flex gap-3">
              <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold text-[#a3e635]">
                1
              </span>
              <span>
                Tap <strong className="text-[#a3e635]">+ New Day</strong> below.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold text-[#a3e635]">
                2
              </span>
              <span>Name your day (e.g. "Monday" or "Push").</span>
            </li>
            <li className="flex gap-3">
              <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-bold text-[#a3e635]">
                3
              </span>
              <span>
                Tap <strong className="text-[#a3e635]">+ Add Exercise</strong> to search 1300+
                exercises with GIFs.
              </span>
            </li>
          </ol>
        </Panel>
      ) : (
        <div className="space-y-3">
          {customDays.map((d, i) => {
            const Icon = DAY_ICONS[i % DAY_ICONS.length] ?? Dumbbell;
            const count = d.exercises.length;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => navigate({ to: "/workout/$dayId", params: { dayId: d.id } })}
                className="group flex w-full items-center gap-3 rounded-xl border border-white/10 bg-[#18181b] px-4 py-3.5 text-left transition-all duration-200 hover:scale-[1.01] hover:border-[#a3e635]/60 hover:bg-[#a3e635]/5 hover:shadow-lg hover:shadow-black/40"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/5 text-[#a3e635] transition-colors group-hover:bg-[#a3e635]/15">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-white">{d.title}</span>
                  <span className="num text-xs text-muted-foreground">
                    {count} exercise{count === 1 ? "" : "s"}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-zinc-500 transition-all group-hover:translate-x-0.5 group-hover:text-[#a3e635]" />
              </button>
            );
          })}
        </div>
      )}
      <button
        type="button"
        onClick={() => setCreating(true)}
        className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#a3e635] text-base font-bold text-zinc-950 shadow-lg shadow-[#a3e635]/20 transition-all hover:bg-[#a3e635]/90 hover:shadow-[#a3e635]/30 active:scale-[0.99]"
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} /> New Day
      </button>

      <CreateDayDialog
        open={creating}
        onOpenChange={setCreating}
        onCreate={(title) => {
          const day = newCustomDay(title);
          void saveCustomDays([...customDays, day]);
          navigate({ to: "/workout/$dayId", params: { dayId: day.id } });
        }}
      />
    </div>
  );
}

function CreateDayDialog({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (title: string) => void;
}) {
  const [title, setTitle] = useState("");
  useEffect(() => {
    if (open) setTitle("");
  }, [open]);
  const submit = () => {
    if (!title.trim()) return;
    onCreate(title);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New day</DialogTitle>
          <DialogDescription>Name your routine, e.g. “Day 1 - Push”.</DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Day 1 - Push"
        />
        <Button className="h-11 w-full" onClick={submit} disabled={!title.trim()}>
          Create day
        </Button>
      </DialogContent>
    </Dialog>
  );
}
