import { describe, expect, it } from "vitest";
import { bmiCategory, calcBMI, changeOver, goalProgress, validateBodyBackup } from "./body";

describe("BMI", () => {
  it("computes kg / m²", () => {
    expect(calcBMI(70, 175)).toBe(22.9);
    expect(calcBMI(90, 180)).toBe(27.8);
  });
  it("returns null without height or weight", () => {
    expect(calcBMI(70, undefined)).toBeNull();
    expect(calcBMI(undefined, 175)).toBeNull();
  });
  it("assigns WHO categories at boundaries", () => {
    expect(bmiCategory(18.4)).toBe("Underweight");
    expect(bmiCategory(18.5)).toBe("Normal");
    expect(bmiCategory(24.9)).toBe("Normal");
    expect(bmiCategory(25.0)).toBe("Overweight");
    expect(bmiCategory(29.9)).toBe("Overweight");
    expect(bmiCategory(30.0)).toBe("Obesity");
  });
});

describe("trends", () => {
  it("weekly change uses the latest value at least 7 days earlier", () => {
    const pts = [
      { date: "2026-01-01", value: 80 },
      { date: "2026-01-05", value: 79.5 },
      { date: "2026-01-10", value: 79 },
    ];
    expect(changeOver(pts, 7)).toEqual({ delta: -1, from: "2026-01-01" });
    expect(changeOver(pts, 30)).toBeNull();
  });
  it("goal progress", () => {
    expect(goalProgress(80, 77.5, 75)).toBe(0.5);
  });
});

describe("backup validation", () => {
  it("rejects bad records", () => {
    expect(() => validateBodyBackup([{ id: "a", date: "nope" }])).toThrow();
    expect(() => validateBodyBackup([{ id: "a", date: "2026-01-01", weight: "x" }])).toThrow();
  });
  it("accepts partial records", () => {
    expect(validateBodyBackup([{ id: "a", date: "2026-01-01", waist: 80 }])[0]).toMatchObject({ waist: 80 });
  });
});
