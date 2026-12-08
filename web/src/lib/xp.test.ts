import { describe, expect, it } from "vitest";
import {
  levelFromXp,
  xpForLevel,
  xpIntoLevel,
  xpToNextLevel,
} from "./xp";

describe("xpForLevel", () => {
  it("starts at zero for level 1", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(0)).toBe(0);
    expect(xpForLevel(-5)).toBe(0);
  });

  it("follows the 100 * L curve", () => {
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(xpForLevel(4)).toBe(600);
    expect(xpForLevel(5)).toBe(1000);
  });
});

describe("levelFromXp", () => {
  it("treats non-positive XP as level 1", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(-20)).toBe(1);
    expect(levelFromXp(Number.NaN)).toBe(1);
  });

  it("moves to the next level exactly at the threshold", () => {
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(299)).toBe(2);
    expect(levelFromXp(300)).toBe(3);
    expect(levelFromXp(599)).toBe(3);
    expect(levelFromXp(600)).toBe(4);
  });
});

describe("level progress helpers", () => {
  it("reports XP inside the current level", () => {
    expect(xpIntoLevel(0)).toBe(0);
    expect(xpIntoLevel(150)).toBe(50);
    expect(xpIntoLevel(300)).toBe(0);
  });

  it("reports XP required for the next level", () => {
    expect(xpToNextLevel(0)).toBe(100);
    expect(xpToNextLevel(150)).toBe(200);
    expect(xpToNextLevel(300)).toBe(300);
  });
});
