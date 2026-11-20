import "fake-indexeddb/auto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { db, sessionVolume } from "./db";
import { newCustomSession, remainingSeconds, updateSessionSet, weeklyVolumes } from "./workout";
import type { CustomDay } from "./routines";
import { RestTimer } from "@/components/RestTimer";
import { Route } from "@/routes/workout/index";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => vi.fn(),
}));

vi.mock("@/lib/exercises", () => ({
  exerciseGifUrl: (id: string) => `gif:${id}`,
  useExercises: () => ({ exercises: [], ready: true, error: false }),
  useExerciseGif: () => () => undefined,
}));

const testDay: CustomDay = {
  id: "test-day",
  title: "Test Day",
  exercises: [{ name: "Bench Press", exerciseId: "0001", sets: 4, reps: "8–12" }],
};
const testSession = () => newCustomSession(testDay);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Custom sessions", () => {
  it("builds a session from a custom day", () => {
    const session = testSession();
    expect(session.day).toBe("custom:test-day");
    expect(session.title).toBe("Custom — Test Day");
    expect(session.exercises).toHaveLength(1);
    expect(session.exercises[0]?.name).toBe("Bench Press");
    expect(session.exercises[0]?.sets).toHaveLength(4);
    expect(session.exercises[0]?.exerciseId).toBe("0001");
  });
});

describe("Workout persistence and volume", () => {
  it("saves completion synchronously to LocalStorage and durably to IndexedDB", async () => {
    const session = updateSessionSet(
      testSession(),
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
    const session = updateSessionSet(testSession(), 0, 0, { done: true }, 1000);
    expect(session.restTimer).toEqual({ endAt: 91000, seconds: 90 });
    expect(updateSessionSet(session, 0, 0, { reps: 8 }, 2000).restTimer).toEqual(session.restTimer);
    expect(updateSessionSet(session, 0, 1, { done: true }, 3000).restTimer?.endAt).toBe(93000);
    expect(remainingSeconds(91000, 16000)).toBe(75);
    expect(remainingSeconds(91000, 92000)).toBe(0);
  });
  it("totals completed Weight × Reps only", () => {
    let session = updateSessionSet(testSession(), 0, 0, { weight: 50, reps: 8, done: true });
    session = updateSessionSet(session, 0, 1, { weight: 50, reps: 12, done: true });
    session = updateSessionSet(session, 0, 2, { weight: 100, reps: 10 });
    expect(sessionVolume(session)).toBe(1000);
    expect(
      sessionVolume(updateSessionSet(session, 0, 2, { weight: -50, reps: 8, done: true })),
    ).toBe(1000);
  });
  it("groups completed sessions into Monday-based weeks and excludes active sessions", () => {
    const base = updateSessionSet(testSession(), 0, 0, { weight: 50, reps: 8, done: true });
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
    const session = testSession();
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
      expect(saved?.exercises[0]?.sets[0]).toEqual({
        weight: 50,
        weightText: "50",
        unit: "kg",
        reps: 8,
        rir: null,
        done: true,
      });
    });
    cleanup();
    render(<Component />);
    await screen.findByRole("timer");
    expect(screen.getAllByLabelText("Set 1 weight")[0]).toHaveValue("50");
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
