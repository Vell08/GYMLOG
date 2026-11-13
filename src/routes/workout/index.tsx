import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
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
        <Panel>
          <p className="font-bold">No days yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create your first custom day and build a routine from 1300+ exercises.
          </p>
        </Panel>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {customDays.map((d) => (
            <Button
              key={d.id}
              variant="secondary"
              onClick={() => navigate({ to: "/workout/$dayId", params: { dayId: d.id } })}
              className="h-20 flex-col gap-1 rounded-xl border bg-card"
            >
              <span className="truncate text-base font-bold">{d.title}</span>
              <span className="num text-xs font-normal text-muted-foreground">
                {d.exercises.length} exercise{d.exercises.length === 1 ? "" : "s"}
              </span>
            </Button>
          ))}
        </div>
      )}
      <Button
        variant="outline"
        onClick={() => setCreating(true)}
        className="mt-4 h-12 w-full rounded-lg border border-dashed font-semibold"
      >
        <Plus /> New Day
      </Button>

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
