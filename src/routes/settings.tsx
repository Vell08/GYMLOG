import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { PageHeader, Panel } from "@/components/BottomNav";
import { Button } from "@/components/ui/button";
import { useRestSeconds } from "@/hooks/use-gymlog";
import { db } from "@/lib/db";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "GYMLOG — Settings" },
      { name: "description", content: "Rest timer, backup and restore." },
      { property: "og:title", content: "GYMLOG — Settings" },
      { property: "og:description", content: "Rest timer, backup and restore." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: rest } = useRestSeconds();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");

  const exportData = async () => {
    const data = await db.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gymlog-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg(`Exported ${data.sessions.length} sessions and ${data.journal.length} journal entries.`);
  };

  const importData = async (f: File) => {
    try {
      const json = JSON.parse(await f.text());
      if (!confirm("Restoring replaces ALL current data on this device. Continue?")) return;
      await db.importAll(json);
      setMsg("Backup restored.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Restore failed");
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Settings" title="Settings" />
      <Panel>
        <div className="flex justify-between">
          <span className="eyebrow">Default rest timer</span>
          <span className="num font-bold text-primary">{rest}s</span>
        </div>
        <input
          type="range"
          min={30}
          max={300}
          step={15}
          value={rest}
          onChange={(e) => db.setKV("restSeconds", Number(e.target.value))}
          className="mt-3 h-8 w-full accent-primary"
        />
      </Panel>
      <Panel className="space-y-3">
        <p className="eyebrow">Backup</p>
        <p className="text-sm text-muted-foreground">
          All data lives only on this device. Export regularly to keep a copy.
        </p>
        <Button size="lg" className="h-12 w-full" onClick={exportData}>
          Export JSON backup
        </Button>
        <Button
          size="lg"
          variant="secondary"
          className="h-12 w-full"
          onClick={() => fileRef.current?.click()}
        >
          Restore from JSON
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importData(f);
            e.target.value = "";
          }}
        />
        {msg && <p className="text-sm text-primary">{msg}</p>}
      </Panel>
      <p className="text-center text-xs text-muted-foreground">
        GYMLOG · installable web app, works offline once opened from the published link
      </p>
    </div>
  );
}
