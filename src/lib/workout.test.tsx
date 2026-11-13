import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db, sessionVolume } from "./db";
import { getDay } from "./program";
import { newSession, remainingSeconds, updateSessionSet, weeklyVolumes } from "./workout";
import { RestTimer } from "@/components/RestTimer";
import { Route } from "@/routes/workout";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Toji program", () => {
  it("uses the exact Monday exercises and set counts", () => {
    expect(getDay("mon").exercises.map((e) => [e.name, e.sets, e.reps])).toEqual([
      ["Chest Press Machine", 4, "8–12"],
      ["Lat Pulldown", 4, "8–12"],
      ["Seated Row", 3, "—"],
      ["Chest Fly", 3, "—"],
      ["Lateral Raise", 3, "—"],
      ["Back Extension", 3, "—"],
    ]);
  });
  it("uses the exact Wednesday exercises and set counts", () => {
    expect(getDay("wed").exercises.map((e) => [e.name, e.sets, e.reps])).toEqual([
      ["Leg Press", 4, "10–15"],
      ["Leg Extension", 3, "—"],
      ["Prone Leg Curl", 3, "—"],
      ["Abdominal Crunch", 4, "—"],
      ["Torso Rotation", 3, "—"],
      ["Cable Biceps Curl", 2, "—"],
    ]);
  });
  it("uses the exact Friday exercises and set counts", () => {
    expect(getDay("fri").exercises.map((e) => [e.name, e.sets])).toEqual([
      ["Chest Fly", 3],
      ["Seated Row", 4],
      ["Shoulder Press", 4],
      ["Lat Pulldown", 3],
      ["Lateral Raise", 4],
      ["Rope Triceps Pushdown", 2],
      ["Rope Hammer Curl", 2],
    ]);
  });
});

describe("Workout persistence and volume", () => {
  it("saves completion synchronously to LocalStorage and durably to IndexedDB", async () => {
    const session = updateSessionSet(
      newSession("mon"),
      0,
      0,
      { weight: 50, reps: 8, done: true },
      1000,
    );
    const saving = db.putSession(session);
    expect(JSON.parse(localStorage.getItem(`gymlog:session:${session.id}`) ?? "null")).toEqual(
      session,
    );
    await saving;
    expect((await db.allSessions()).find((s) => s.id === session.id)).toEqual(session);
    await db.deleteSession(session.id);
    expect(localStorage.getItem(`gymlog:session:${session.id}`)).toBeNull();
  });
  it("starts exactly 90 seconds on every completed set and preserves the deadline on other edits", () => {
    const session = updateSessionSet(newSession("mon"), 0, 0, { done: true }, 1000);
    expect(session.restTimer).toEqual({ endAt: 91000, seconds: 90 });
    expect(updateSessionSet(session, 0, 0, { reps: 8 }, 2000).restTimer).toEqual(session.restTimer);
    expect(updateSessionSet(session, 0, 1, { done: true }, 3000).restTimer?.endAt).toBe(93000);
    expect(remainingSeconds(91000, 16000)).toBe(75);
    expect(remainingSeconds(91000, 92000)).toBe(0);
  });
  it("totals completed Weight × Reps only", () => {
    let session = updateSessionSet(newSession("mon"), 0, 0, { weight: 50, reps: 8, done: true });
    session = updateSessionSet(session, 0, 1, { weight: 50, reps: 12, done: true });
    session = updateSessionSet(session, 0, 2, { weight: 100, reps: 10 });
    expect(sessionVolume(session)).toBe(1000);
    expect(
      sessionVolume(updateSessionSet(session, 0, 2, { weight: -50, reps: 8, done: true })),
    ).toBe(1000);
  });
  it("groups completed sessions into Monday-based weeks and excludes active sessions", () => {
    const base = updateSessionSet(newSession("mon"), 0, 0, { weight: 50, reps: 8, done: true });
    const first = new Date(2026, 10, 9, 12).getTime();
    const next = new Date(2026, 10, 16, 12).getTime();
    const result = weeklyVolumes([
      { ...base, startedAt: first, finishedAt: first + 1000 },
      { ...base, startedAt: new Date(2026, 10, 15, 12).getTime(), finishedAt: first + 2000 },
      { ...base, startedAt: next, finishedAt: next + 1000 },
      { ...base, startedAt: next, finishedAt: null },
    ]);
    expect(result).toEqual([
      [new Date(2026, 10, 9).getTime(), 800],
      [new Date(2026, 10, 16).getTime(), 400],
    ]);
  });
  it("supports extra sets, rapid input edits, and remounting with a running timer", async () => {
    const Component = Route.options.component;
    if (!Component) throw new Error("Workout component missing");
    const session = newSession("mon");
    await db.putSession(session);
    render(<Component />);
    const add = (await screen.findAllByRole("button", { name: "Add Set" }))[0];
    const weight = screen.getAllByLabelText("Set 1 weight")[0];
    const reps = screen.getAllByLabelText("Set 1 reps")[0];
    const complete = screen.getAllByLabelText("Mark set 1 done")[0];
    if (!add || !weight || !reps || !complete) throw new Error("Set controls missing");
    fireEvent.click(add);
    fireEvent.change(weight, { target: { value: "50" } });
    fireEvent.change(reps, { target: { value: "8" } });
    fireEvent.click(complete);
    await waitFor(async () => {
      const saved = (await db.allSessions()).find((s) => s.id === session.id);
      expect(saved?.exercises[0]?.sets).toHaveLength(5);
      expect(saved?.exercises[0]?.sets[0]).toEqual({ weight: 50, reps: 8, rir: null, done: true });
    });
    cleanup();
    render(<Component />);
    await screen.findByRole("timer");
    expect(screen.getAllByLabelText("Set 1 weight")[0]).toHaveValue(50);
    expect(screen.getAllByLabelText("Set 1 reps")[0]).toHaveValue(8);
    expect(screen.getAllByLabelText("Mark set 1 not done")).toHaveLength(1);
    await db.deleteSession(session.id);
  });
});

describe("Rest countdown", () => {
  it("counts down to GO, adjusts, and closes", () => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const restart = vi.fn();
    const close = vi.fn();
    render(<RestTimer endAt={91000} seconds={90} onRestart={restart} onClose={close} />);
    expect(within(screen.getByRole("timer")).getByText("1:30")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("1:29")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Longer rest"));
    expect(restart).toHaveBeenCalledWith(105);
    act(() => {
      vi.advanceTimersByTime(89000);
    });
    expect(screen.getByText("GO")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Close timer"));
    expect(close).toHaveBeenCalledOnce();
  });
});
