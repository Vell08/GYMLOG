import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { useJournal } from "@/hooks/use-gymlog";
import { db, uid } from "@/lib/db";
import { BodyTracker } from "@/components/body/BodyTracker";

function BodyPage() {
  return (
    <div>
      <PageHeader eyebrow="Body" title="Body & Health" />
      <BodyTracker journal={<JournalPage />} />
    </div>
  );
}

export const Route = createFileRoute("/journal")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Body & Health" },
      { name: "description", content: "Track pain, stiffness, fatigue and notes." },
      { property: "og:title", content: "GYMLOG — Body & Health" },
      { property: "og:description", content: "Track pain, stiffness, fatigue and notes." },
    ],
  }),
  component: BodyPage,
});

const LEVELS = ["None", "Mild", "Moderate", "Severe"];
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

function Chips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {LEVELS.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          className={`h-11 rounded-lg border text-sm ${value === l ? "border-primary bg-primary text-primary-foreground" : "bg-muted"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function JournalPage() {
  const { data } = useJournal();
  const [date, setDate] = useState("");
  const [pain, setPain] = useState(0);
  const [location, setLocation] = useState("");
  const [clicking, setClicking] = useState(false);
  const [stiffness, setStiffness] = useState("None");
  const [fatigue, setFatigue] = useState("None");
  const [notes, setNotes] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.putJournal({
      id: uid(),
      date: date || today(),
      pain,
      location: location.trim(),
      clicking,
      stiffness,
      fatigue,
      notes: notes.trim(),
      createdAt: Date.now(),
    });
    setPain(0);
    setLocation("");
    setClicking(false);
    setStiffness("None");
    setFatigue("None");
    setNotes("");
  };

  return (
    <div className="space-y-4">
      <Panel>
        <form onSubmit={save} className="space-y-4">
          <label className="block">
            <span className="eyebrow">Date</span>
            <input
              type="date"
              value={date || today()}
              onChange={(e) => setDate(e.target.value)}
              className="field mt-1"
            />
          </label>
          <div>
            <div className="flex justify-between">
              <span className="eyebrow">Pain score</span>
              <span className="num text-xl font-bold text-primary">{pain}</span>
            </div>
            <input
              type="range"
              min={0}
              max={10}
              value={pain}
              onChange={(e) => setPain(Number(e.target.value))}
              className="mt-2 h-8 w-full accent-primary"
            />
          </div>
          <label className="block">
            <span className="eyebrow">Body location</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. left knee"
              className="field mt-1"
            />
          </label>
          <div>
            <span className="eyebrow">Clicking</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() => setClicking(v)}
                  className={`h-11 rounded-lg border ${clicking === v ? "border-primary bg-primary text-primary-foreground" : "bg-muted"}`}
                >
                  {v ? "Yes" : "No"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="eyebrow">Stiffness</span>
            <div className="mt-1">
              <Chips value={stiffness} onChange={setStiffness} />
            </div>
          </div>
          <div>
            <span className="eyebrow">Fatigue</span>
            <div className="mt-1">
              <Chips value={fatigue} onChange={setFatigue} />
            </div>
          </div>
          <label className="block">
            <span className="eyebrow">Notes</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="field mt-1 h-auto py-2"
            />
          </label>
          <Button type="submit" size="lg" className="h-12 w-full text-base">
            Save entry
          </Button>
        </form>
      </Panel>

      {data.map((j) => (
        <Panel key={j.id}>
          <div className="flex items-start justify-between">
            <div>
              <p className="eyebrow">{j.date}</p>
              <p className="font-bold">
                Pain {j.pain}/10{j.location && ` · ${j.location}`}
              </p>
              <p className="text-sm text-muted-foreground">
                Clicking {j.clicking ? "yes" : "no"} · Stiffness {j.stiffness.toLowerCase()} ·
                Fatigue {j.fatigue.toLowerCase()}
              </p>
              {j.notes && <p className="mt-1 text-sm">{j.notes}</p>}
            </div>
            <button
              aria-label="Delete entry"
              onClick={() => confirm("Delete entry?") && db.deleteJournal(j.id)}
              className="grid h-10 w-10 place-items-center text-muted-foreground"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </Panel>
      ))}
    </div>
  );
}
