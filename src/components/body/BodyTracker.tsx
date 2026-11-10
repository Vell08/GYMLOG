import { useEffect, useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Panel } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { LineChart } from "./LineChart";
import { useBody, useGoals, useHeight } from "@/hooks/use-gymlog";
import { db, uid } from "@/lib/db";
import {
  COMPOSITION_FIELDS, MEASUREMENT_FIELDS, NUMERIC_KEYS, bmiCategory, calcBMI, changeOver, fmtDate,
  goalProgress, series, sinceDate, sortByDate, type BodyGoals, type BodyRecord, type NumericKey,
} from "@/lib/body";

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const signed = (n: number, u: string) => `${n > 0 ? "+" : ""}${n} ${u}`;

function Empty({ text, onAdd }: { text: string; onAdd?: () => void }) {
  return (
    <Panel className="text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      {onAdd && <Button className="mt-3 h-11" onClick={onAdd}>Add first entry</Button>}
    </Panel>
  );
}

/* ---------------- Height ---------------- */
function HeightField() {
  const { data: height } = useHeight();
  const [v, setV] = useState("");
  useEffect(() => setV(height ? String(height) : ""), [height]);
  return (
    <div className="flex items-end gap-2">
      <label className="flex-1"><span className="eyebrow">Height (cm)</span>
        <input type="number" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} className="field num mt-1" placeholder="e.g. 175" />
      </label>
      <Button className="h-12" variant="secondary" disabled={!(Number(v) > 50 && Number(v) < 260) || Number(v) === height} onClick={() => db.setKV("heightCm", Number(v))}>Save</Button>
    </div>
  );
}

/* ---------------- Overview ---------------- */
const BMI_MIN = 15, BMI_MAX = 40;
function BMIScale({ bmi }: { bmi: number }) {
  const pos = (v: number) => `${((Math.min(BMI_MAX, Math.max(BMI_MIN, v)) - BMI_MIN) / (BMI_MAX - BMI_MIN)) * 100}%`;
  const segs = [[BMI_MIN, 18.5, "Under"], [18.5, 25, "Normal"], [25, 30, "Over"], [30, BMI_MAX, "Obesity"]] as const;
  return (
    <div className="mt-4">
      <div className="relative flex h-3 overflow-hidden rounded-full">
        {segs.map(([a, b], i) => (
          <div key={i} style={{ width: `${((b - a) / (BMI_MAX - BMI_MIN)) * 100}%` }} className={["bg-muted-foreground/40", "bg-primary", "bg-chart-4", "bg-destructive"][i]} />
        ))}
      </div>
      <div className="relative h-4">
        <div className="absolute -top-5 h-6 w-1 -translate-x-1/2 rounded bg-foreground" style={{ left: pos(bmi) }} />
      </div>
      <div className="relative h-4 text-[10px] text-muted-foreground">
        {segs.map(([a, b, l]) => (
          <span key={l} className="absolute -translate-x-1/2" style={{ left: pos((a + b) / 2) }}>{l}</span>
        ))}
      </div>
    </div>
  );
}

function Overview({ goTo }: { goTo: (t: Tab) => void }) {
  const { data: records, ready } = useBody();
  const { data: height } = useHeight();
  const w = series(records, "weight");
  const last = w.at(-1), prev = w.at(-2);
  const bmi = calcBMI(last?.value, height);
  const latestDate = sortByDate(records).at(-1)?.date;
  if (!ready) return null;

  return (
    <div className="space-y-4">
      <Panel><HeightField /></Panel>
      {records.length === 0 ? (
        <Empty text="No body records yet. Add your first weight or measurements to get started." onAdd={() => goTo("log")} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <Panel>
              <p className="eyebrow">Weight</p>
              <p className="num mt-1 text-3xl font-bold">{last ? last.value : "–"}<span className="text-sm text-muted-foreground"> kg</span></p>
              <p className="num text-xs text-muted-foreground">
                {last && prev ? <span className={last.value - prev.value <= 0 ? "text-primary" : ""}>{signed(Math.round((last.value - prev.value) * 10) / 10, "kg")} vs previous</span> : "No previous entry"}
              </p>
            </Panel>
            <Panel>
              <p className="eyebrow">Height</p>
              <p className="num mt-1 text-3xl font-bold">{height ?? "–"}<span className="text-sm text-muted-foreground"> cm</span></p>
              <p className="num text-xs text-muted-foreground">Latest: {latestDate ? fmtDate(latestDate) : "–"}</p>
            </Panel>
          </div>
          <Panel>
            <p className="eyebrow">BMI</p>
            {bmi ? (
              <>
                <div className="mt-1 flex items-baseline gap-3">
                  <p className="num text-4xl font-bold">{bmi.toFixed(1)}</p>
                  <p className="font-semibold text-primary">{bmiCategory(bmi)}</p>
                </div>
                <BMIScale bmi={bmi} />
              </>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">{height ? "Record a weight to calculate BMI." : "Enter your height above to calculate BMI."}</p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              BMI = weight (kg) ÷ height (m)². It is a screening indicator, not a direct measure of body fat or health. People who strength-train often have a higher BMI from extra muscle mass. It is not a diagnosis.
            </p>
          </Panel>
          {w.length > 0 && (
            <Panel>
              <p className="eyebrow">Weight trend</p>
              <div className="num mt-2 grid grid-cols-2 gap-2 text-sm">
                {([[7, "Weekly"], [30, "Monthly"]] as const).map(([d, l]) => {
                  const c = changeOver(w, d);
                  return <div key={l}><p className="text-muted-foreground">{l}</p><p className="font-bold">{c ? signed(c.delta, "kg") : "Not enough data"}</p></div>;
                })}
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}

/* ---------------- Log / edit form ---------------- */
type FormState = Record<NumericKey, string> & { date: string };
const blankForm = (): FormState => ({ date: todayStr(), ...(Object.fromEntries(NUMERIC_KEYS.map((k) => [k, ""])) as Record<NumericKey, string>) });

function NumField({ label, unit, value, onChange }: { label: string; unit: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block"><span className="eyebrow">{label} ({unit})</span>
      <input type="number" inputMode="decimal" step="0.1" min={0} value={value} onChange={(e) => onChange(e.target.value)} className="field num mt-1" />
    </label>
  );
}

function LogForm({ editing, onDone }: { editing: BodyRecord | null; onDone: () => void }) {
  const [f, setF] = useState<FormState>(blankForm);
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!editing) return setF(blankForm());
    const next = blankForm();
    next.date = editing.date;
    for (const k of NUMERIC_KEYS) if (editing[k] != null) next[k] = String(editing[k]);
    setF(next);
  }, [editing]);
  const set = (k: keyof FormState) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const rec: BodyRecord = { id: editing?.id ?? uid(), date: f.date, createdAt: editing?.createdAt ?? Date.now() };
    for (const k of NUMERIC_KEYS) {
      if (f[k].trim() === "") continue;
      const n = Number(f[k]);
      if (!Number.isFinite(n) || n <= 0) return setErr("Values must be positive numbers.");
      rec[k] = n;
    }
    if (!NUMERIC_KEYS.some((k) => rec[k] != null)) return setErr("Enter at least one value.");
    await db.putBody(rec);
    setErr("");
    setF(blankForm());
    onDone();
  };

  return (
    <Panel>
      <form onSubmit={save} className="space-y-5">
        <p className="font-bold">{editing ? `Edit entry · ${fmtDate(editing.date)}` : "New entry"}</p>
        <p className="text-xs text-muted-foreground">All fields are optional — fill in only what you measured.</p>
        <label className="block"><span className="eyebrow">Date</span>
          <input type="date" required value={f.date} onChange={(e) => set("date")(e.target.value)} className="field mt-1" />
        </label>
        <NumField label="Weight" unit="kg" value={f.weight} onChange={set("weight")} />
        <div>
          <p className="eyebrow mb-2 text-primary">Measurements</p>
          <div className="grid grid-cols-2 gap-3">
            {MEASUREMENT_FIELDS.map(([k, l]) => <NumField key={k} label={l} unit="cm" value={f[k]} onChange={set(k)} />)}
          </div>
        </div>
        <div>
          <p className="eyebrow mb-1 text-primary">Body composition</p>
          <p className="mb-2 text-xs text-muted-foreground">From a scale or device only — never estimated.</p>
          <div className="grid grid-cols-2 gap-3">
            {COMPOSITION_FIELDS.map(([k, l, u]) => <NumField key={k} label={l} unit={u} value={f[k]} onChange={set(k)} />)}
          </div>
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="secondary" className="h-12" onClick={() => { setF(blankForm()); onDone(); }}>Cancel</Button>
          <Button type="submit" className="h-12 text-base">Save</Button>
        </div>
      </form>
    </Panel>
  );
}

/* ---------------- Charts ---------------- */
const RANGES = [["1m", "1M"], ["3m", "3M"], ["6m", "6M"], ["1y", "1Y"], ["all", "All"]] as const;
function Charts({ goTo }: { goTo: (t: Tab) => void }) {
  const { data: records, ready } = useBody();
  const { data: height } = useHeight();
  const { data: goals } = useGoals();
  const [range, setRange] = useState<(typeof RANGES)[number][0]>("3m");
  const since = sinceDate(range);
  const inRange = (p: { date: string }) => p.date >= since;
  const weight = series(records, "weight").filter(inRange);
  const bmi = height ? weight.map((p) => ({ date: p.date, value: calcBMI(p.value, height)! })) : [];
  const waist = series(records, "waist").filter(inRange);
  const armL = series(records, "armL").filter(inRange);
  const armR = series(records, "armR").filter(inRange);
  const fat = series(records, "bodyFat").filter(inRange);
  if (!ready) return null;
  if (records.length === 0) return <Empty text="Charts appear once you've logged body records." onAdd={() => goTo("log")} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-5 gap-2">
        {RANGES.map(([k, l]) => (
          <button key={k} onClick={() => setRange(k)} className={`h-10 rounded-lg border text-sm font-semibold ${range === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{l}</button>
        ))}
      </div>
      <Panel><p className="eyebrow mb-2">Weight (kg)</p><LineChart points={weight} unit="kg" goal={goals.weight} /></Panel>
      <Panel><p className="eyebrow mb-2">BMI</p>{height ? <LineChart points={bmi} unit="" /> : <p className="text-sm text-muted-foreground">Set your height to see BMI.</p>}</Panel>
      <Panel><p className="eyebrow mb-2">Waist (cm)</p><LineChart points={waist} unit="cm" goal={goals.waist} /></Panel>
      <Panel><p className="eyebrow mb-2">Left arm (cm)</p><LineChart points={armL} unit="cm" /></Panel>
      <Panel><p className="eyebrow mb-2">Right arm (cm)</p><LineChart points={armR} unit="cm" /></Panel>
      {series(records, "bodyFat").length > 0 && <Panel><p className="eyebrow mb-2">Body fat (%)</p><LineChart points={fat} unit="%" goal={goals.bodyFat} /></Panel>}
    </div>
  );
}

/* ---------------- Goals ---------------- */
const GOALS = [["weight", "Target weight", "kg"], ["waist", "Target waist", "cm"], ["bodyFat", "Target body fat", "%"]] as const;
function Goals() {
  const { data: goals } = useGoals();
  const { data: records } = useBody();
  const [f, setF] = useState<Record<string, string>>({});
  useEffect(() => setF(Object.fromEntries(GOALS.map(([k]) => [k, goals[k] != null ? String(goals[k]) : ""]))), [goals]);
  const save = () => {
    const g: BodyGoals = {};
    for (const [k] of GOALS) if (f[k] && Number(f[k]) > 0) g[k] = Number(f[k]);
    void db.setKV("bodyGoals", g);
  };

  return (
    <div className="space-y-4">
      {GOALS.map(([k, l, u]) => {
        const s = series(records, k);
        const p = goalProgress(s[0]?.value, s.at(-1)?.value, goals[k]);
        return (
          <Panel key={k}>
            <NumField label={l} unit={u} value={f[k] ?? ""} onChange={(v) => setF((x) => ({ ...x, [k]: v }))} />
            {goals[k] == null ? (
              <p className="mt-2 text-xs text-muted-foreground">No goal set.</p>
            ) : s.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">No records yet for this goal.</p>
            ) : (
              <div className="mt-3">
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${(p ?? 0) * 100}%` }} /></div>
                <p className="num mt-1 text-xs text-muted-foreground">
                  start {s[0]!.value} → now {s.at(-1)!.value} → goal {goals[k]} {u} · {Math.round((p ?? 0) * 100)}%
                </p>
              </div>
            )}
          </Panel>
        );
      })}
      <Button className="h-12 w-full text-base" onClick={save}>Save goals</Button>
    </div>
  );
}

/* ---------------- History ---------------- */
function HistoryList({ onEdit, goTo }: { onEdit: (r: BodyRecord) => void; goTo: (t: Tab) => void }) {
  const { data: records, ready } = useBody();
  const { data: height } = useHeight();
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => sortByDate(records).reverse(), [records]);
  if (!ready) return null;
  if (list.length === 0) return <Empty text="No body records yet." onAdd={() => goTo("log")} />;
  const labels: Record<string, [string, string]> = Object.fromEntries([...MEASUREMENT_FIELDS.map(([k, l]) => [k, [l, "cm"]]), ...COMPOSITION_FIELDS.map(([k, l, u]) => [k, [l, u]])]);

  return (
    <div className="space-y-3">
      {list.map((r) => {
        const bmi = calcBMI(r.weight, height);
        const extras = Object.keys(labels).filter((k) => r[k as NumericKey] != null);
        return (
          <Panel key={r.id}>
            <button className="w-full text-left" onClick={() => setOpen(open === r.id ? null : r.id)}>
              <p className="eyebrow">{fmtDate(r.date)}</p>
              <p className="num font-bold">
                {r.weight != null ? `${r.weight} kg` : "No weight"}{bmi ? ` · BMI ${bmi.toFixed(1)}` : ""}
              </p>
              <p className="text-xs text-muted-foreground">{extras.length} other value{extras.length === 1 ? "" : "s"}</p>
            </button>
            {open === r.id && (
              <div className="mt-3 border-t pt-3">
                <div className="num grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  {extras.map((k) => <p key={k}><span className="text-muted-foreground">{labels[k]![0]}:</span> {r[k as NumericKey]} {labels[k]![1]}</p>)}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button variant="secondary" className="h-10 flex-1" onClick={() => onEdit(r)}><Pencil className="h-4 w-4" /> Edit</Button>
                  <Button variant="secondary" className="h-10 flex-1 text-destructive" onClick={() => confirm(`Delete the entry from ${fmtDate(r.date)}?`) && db.deleteBody(r.id)}><Trash2 className="h-4 w-4" /> Delete</Button>
                </div>
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}

/* ---------------- Shell ---------------- */
export type Tab = "overview" | "log" | "charts" | "goals" | "history" | "journal";
const TABS: [Tab, string][] = [["overview", "Overview"], ["log", "Log"], ["charts", "Charts"], ["goals", "Goals"], ["history", "History"], ["journal", "Journal"]];

export function BodyTracker({ journal }: { journal: React.ReactNode }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [editing, setEditing] = useState<BodyRecord | null>(null);
  const goTo = (t: Tab) => { setTab(t); window.scrollTo(0, 0); };

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {TABS.map(([k, l]) => (
          <button key={k} onClick={() => { if (k !== "log") setEditing(null); goTo(k); }} className={`h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${tab === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{l}</button>
        ))}
      </div>
      {tab === "overview" && <Overview goTo={goTo} />}
      {tab === "log" && <LogForm editing={editing} onDone={() => { const wasEditing = !!editing; setEditing(null); goTo(wasEditing ? "history" : "overview"); }} />}
      {tab === "charts" && <Charts goTo={goTo} />}
      {tab === "goals" && <Goals />}
      {tab === "history" && <HistoryList goTo={goTo} onEdit={(r) => { setEditing(r); goTo("log"); }} />}
      {tab === "journal" && journal}
    </div>
  );
}
