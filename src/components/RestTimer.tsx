import { useEffect, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { remainingSeconds } from "@/lib/workout";

export function RestTimer({
  endAt,
  seconds,
  onClose,
  onRestart,
}: {
  endAt: number;
  seconds: number;
  onClose: () => void;
  onRestart: (s: number) => void;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const left = remainingSeconds(endAt, now);
  useEffect(() => {
    if (left === 0 && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
  }, [left]);

  const adjust = (d: number) => {
    const s = Math.min(300, Math.max(30, seconds + d));
    onRestart(s);
  };
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-md px-4 pb-[env(safe-area-inset-bottom)]"
    >
      <div
        className={`flex items-center gap-3 rounded-xl border p-3 shadow-lg ${left === 0 ? "border-primary bg-primary text-primary-foreground" : "bg-popover"}`}
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label="Shorter rest"
          onClick={() => adjust(-15)}
          className="grid h-11 w-11 place-items-center rounded-lg bg-background/20"
        >
          <Minus className="h-5 w-5" />
        </Button>
        <div className="flex-1 text-center">
          <p className="num text-3xl font-bold">{left === 0 ? "GO" : mm}</p>
          <p className="num text-[10px] opacity-70">REST {seconds}s</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Longer rest"
          onClick={() => adjust(15)}
          className="grid h-11 w-11 place-items-center rounded-lg bg-background/20"
        >
          <Plus className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Close timer"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-lg bg-background/20"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
