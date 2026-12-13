import { describe, it, expect } from "vitest";
import { computePosition } from "./helpers";

const VP = { width: 1000, height: 800 };

describe("computePosition", () => {
  it("opens below the trigger when there is room", () => {
    const p = computePosition({ top: 100, bottom: 130, left: 50 }, VP);
    expect(p.top).toBe(136);
    expect(p.bottom).toBeUndefined();
    expect(p.left).toBe(50);
  });

  it("flips above when there is little room below and more above", () => {
    const p = computePosition({ top: 700, bottom: 730, left: 50 }, VP);
    expect(p.top).toBeUndefined();
    expect(p.bottom).toBe(800 - 700 + 6);
  });

  it("clamps horizontally so the popover stays inside the viewport", () => {
    const p = computePosition({ top: 100, bottom: 130, left: 950 }, VP);
    expect(p.left + p.width).toBeLessThanOrEqual(VP.width - 8);
    const q = computePosition({ top: 100, bottom: 130, left: -20 }, VP);
    expect(q.left).toBe(8);
  });

  it("shrinks to a narrow viewport", () => {
    const p = computePosition({ top: 100, bottom: 130, left: 10 }, { width: 320, height: 600 });
    expect(p.width).toBe(304);
    expect(p.left).toBe(8); // clamped: 320 - 304 - 8 margin
  });
});
