import { useCallback, useEffect, useRef, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { remainingSeconds } from "@/lib/workout";
import { playBeep } from "@/lib/beep";

function stopVibration() {
  if ("vibrate" in navigator) navigator.vibrate?.(0);
}

type WakeLockSentinel = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinel> };
};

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
  const vibeRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockRef = useRef<WakeLockSentinel | null>(null);
  const finishedRef = useRef(false);

  const left = remainingSeconds(endAt, now);
  const finished = left === 0;
  useEffect(() => {
    finishedRef.current = finished;
  }, [finished]);

  // Re-render tick only — the countdown itself is derived from endAt - Date.now(),
  // so backgrounding/locking the phone cannot drift the timer.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  const releaseLock = () => {
    const lock = lockRef.current;
    lockRef.current = null;
    void lock?.release().catch(() => {});
  };

  const acquireLock = useCallback(async () => {
    try {
      const nav = navigator as WakeLockNavigator;
      if (
        nav.wakeLock &&
        document.visibilityState === "visible" &&
        !finishedRef.current &&
        !lockRef.current
      ) {
        lockRef.current = await nav.wakeLock.request("screen");
      }
    } catch {
      /* wake lock unsupported or denied */
    }
  }, []);

  // Keep the screen awake while resting; re-acquire after the OS drops the lock
  // on hide, and snap `now` forward instantly when the page becomes visible again.
  useEffect(() => {
    void acquireLock();
    const onVisibility = () => {
      setNow(Date.now());
      if (document.visibilityState === "visible") void acquireLock();
      else releaseLock();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      releaseLock();
    };
  }, [acquireLock]);

  // Best-effort notification permission; shown when the timer hits zero.
  useEffect(() => {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        void Notification.requestPermission().catch(() => {});
      }
    } catch {
      /* notifications unsupported */
    }
  }, []);

  useEffect(() => {
    if (finished) {
      releaseLock();
      playBeep();
      if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("Waktu Istirahat Habis!", {
            body: "Ayo lanjutkan set berikutnya.",
          });
        }
      } catch {
        /* notification failed */
      }
      vibeRef.current = setInterval(() => {
        if ("vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
      }, 1000);
    } else {
      // restarted after finishing — take the wake lock again
      void acquireLock();
    }
    return () => {
      if (vibeRef.current) {
        clearInterval(vibeRef.current);
        vibeRef.current = null;
        stopVibration();
      }
    };
  }, [finished, acquireLock]);

  const stopAlarm = () => {
    if (vibeRef.current) {
      clearInterval(vibeRef.current);
      vibeRef.current = null;
    }
    stopVibration();
    onClose();
  };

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
        className={`flex items-center gap-3 rounded-xl border p-3 shadow-lg ${finished ? "border-primary bg-primary text-primary-foreground" : "bg-popover"}`}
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
          <p className="num text-3xl font-bold">{finished ? "GO" : mm}</p>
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
          onClick={stopAlarm}
          className="grid h-11 w-11 place-items-center rounded-lg bg-background/20"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>
      {finished && (
        <Button
          onClick={stopAlarm}
          className="mt-2 h-14 w-full animate-pulse text-base font-bold"
          aria-label="Stop alarm"
        >
          STOP ALARM
        </Button>
      )}
    </div>
  );
}
