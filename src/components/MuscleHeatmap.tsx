import { useMemo } from "react";
import { startOfWeek } from "date-fns";
import { Panel } from "@/components/BottomNav";
import { useSessions } from "@/hooks/use-gymlog";
import { useExercises } from "@/lib/exercises";
import { muscleGroupsFor, type MuscleGroup } from "@/lib/muscles";

const TRAINED = "#ff2e4d";
const UNTRAINED = "#26262e";
const NEUTRAL = "#33333b";

export function MuscleHeatmap() {
  const { data: sessions } = useSessions();
  const { exercises } = useExercises();

  const trained = useMemo(() => {
    const result = new Set<MuscleGroup>();
    const start = startOfWeek(new Date(), { weekStartsOn: 1 }).getTime();
    const end = start + 7 * 24 * 60 * 60 * 1000;
    const byId = new Map(exercises.map((e) => [e.id, e]));
    const byName = new Map(exercises.map((e) => [e.name.toLowerCase(), e]));
    for (const s of sessions) {
      if (s.finishedAt === null || s.startedAt < start || s.startedAt >= end) continue;
      for (const ex of s.exercises) {
        if (!ex.sets.some((set) => set.done)) continue;
        const lib =
          (ex.exerciseId ? byId.get(ex.exerciseId) : undefined) ??
          byName.get(ex.name.toLowerCase());
        for (const g of muscleGroupsFor(lib)) result.add(g);
      }
    }
    return result;
  }, [sessions, exercises]);

  return (
    <Panel>
      <p className="text-lg font-bold">
        Muscle Focus <span className="text-sm font-normal text-muted-foreground">(This week)</span>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <BodyFigure view="front" trained={trained} label="Front" />
        <BodyFigure view="back" trained={trained} label="Back" />
      </div>
      <div className="mt-4 flex items-center gap-5 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-sm" style={{ background: TRAINED }} />
          Trained
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-3 w-3 rounded-sm" style={{ background: UNTRAINED }} />
          Not trained
        </span>
      </div>
    </Panel>
  );
}

function BodyFigure({
  view,
  trained,
  label,
}: {
  view: "front" | "back";
  trained: Set<MuscleGroup>;
  label: string;
}) {
  const c = (g: MuscleGroup) => (trained.has(g) ? TRAINED : UNTRAINED);
  const stroke = (g: MuscleGroup) => ({
    stroke: c(g),
    strokeWidth: 0,
    fill: "none",
    strokeLinecap: "round" as const,
  });
  return (
    <figure>
      <svg
        viewBox="0 0 120 240"
        className="mx-auto h-52 w-auto"
        role="img"
        aria-label={`${label} body`}
      >
        {/* legs */}
        <path
          d="M52 130 C49 155 47 168 46 184"
          {...stroke("front" === view ? "quads" : "hamstrings")}
          strokeWidth="15"
        />
        <path d="M46 184 C45 200 44 210 44 218" {...stroke("calves")} strokeWidth="12" />
        <path
          d="M68 130 C71 155 73 168 74 184"
          {...stroke("front" === view ? "quads" : "hamstrings")}
          strokeWidth="15"
        />
        <path d="M74 184 C75 200 76 210 76 218" {...stroke("calves")} strokeWidth="12" />
        {/* arms */}
        <path d="M32 45 C25 63 21 85 20 105" {...stroke("arms")} strokeWidth="11" />
        <path d="M88 45 C95 63 99 85 100 105" {...stroke("arms")} strokeWidth="11" />
        {view === "front" ? (
          <>
            <path d="M40 36 C52 31 68 31 80 36 L78 64 C66 72 54 72 42 64 Z" fill={c("chest")} />
            <path d="M44 72 C54 78 66 78 76 72 L74 122 C64 130 56 130 46 122 Z" fill={c("core")} />
          </>
        ) : (
          <>
            <path d="M38 34 C52 29 68 29 82 34 L81 92 C68 100 52 100 39 92 Z" fill={c("back")} />
            <path
              d="M46 118 C54 124 66 124 74 118 L76 146 C66 154 54 154 44 146 Z"
              fill={c("glutes")}
            />
          </>
        )}
        {/* shoulders + head */}
        <ellipse cx="33" cy="40" rx="8" ry="6" fill={c("shoulders")} />
        <ellipse cx="87" cy="40" rx="8" ry="6" fill={c("shoulders")} />
        <circle cx="60" cy="14" r="11" fill={NEUTRAL} />
        <rect x="56" y="23" width="8" height="10" rx="2" fill={NEUTRAL} />
      </svg>
      <figcaption className="mt-1 text-center text-xs text-muted-foreground">{label}</figcaption>
    </figure>
  );
}
