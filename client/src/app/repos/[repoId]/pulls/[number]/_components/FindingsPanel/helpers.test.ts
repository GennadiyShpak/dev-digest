import { describe, it, expect } from "vitest";
import type { FindingRecord, Severity } from "@devdigest/shared";
import { countBySeverity, visibleFindings } from "./helpers";

function mk(id: string, severity: Severity, confidence = 0.9): FindingRecord {
  return {
    id,
    severity,
    category: "bug",
    title: id,
    file: "a.ts",
    start_line: 1,
    end_line: 1,
    rationale: "",
    suggestion: null,
    confidence,
    kind: "finding",
    trifecta_components: null,
    evidence: null,
    review_id: "r1",
    accepted_at: null,
    dismissed_at: null,
  };
}

const F = [
  mk("c1", "CRITICAL"),
  mk("c2", "CRITICAL", 0.3),
  mk("w1", "WARNING"),
  mk("s1", "SUGGESTION", 0.2),
];

describe("countBySeverity", () => {
  it("returns zeros for an empty list", () => {
    expect(countBySeverity([], false)).toEqual({ CRITICAL: 0, WARNING: 0, SUGGESTION: 0 });
  });

  it("returns 0 for absent severities", () => {
    expect(countBySeverity([mk("w", "WARNING")], false)).toEqual({
      CRITICAL: 0,
      WARNING: 1,
      SUGGESTION: 0,
    });
  });

  it("counts everything when low confidence is shown", () => {
    expect(countBySeverity(F, false)).toEqual({ CRITICAL: 2, WARNING: 1, SUGGESTION: 1 });
  });

  it("counts after the confidence filter when hideLow is on", () => {
    expect(countBySeverity(F, true)).toEqual({ CRITICAL: 1, WARNING: 1, SUGGESTION: 0 });
  });

  it("matches the list length (no severity) and per-severity length", () => {
    for (const hideLow of [false, true]) {
      const counts = countBySeverity(F, hideLow);
      expect(visibleFindings(F, hideLow).length).toBe(
        counts.CRITICAL + counts.WARNING + counts.SUGGESTION,
      );
      for (const sev of ["CRITICAL", "WARNING", "SUGGESTION"] as const) {
        expect(visibleFindings(F, hideLow, sev).length).toBe(counts[sev]);
      }
    }
  });
});

describe("visibleFindings severity filter", () => {
  it("returns only the given severity", () => {
    expect(visibleFindings(F, false, "CRITICAL").map((f) => f.id)).toEqual(["c1", "c2"]);
  });

  it("combines with hideLow", () => {
    expect(visibleFindings(F, true, "CRITICAL").map((f) => f.id)).toEqual(["c1"]);
    expect(visibleFindings(F, true, "SUGGESTION")).toEqual([]);
  });

  it("keeps the severity sort when unfiltered", () => {
    const shuffled = [F[3]!, F[2]!, F[0]!];
    expect(visibleFindings(shuffled, false).map((f) => f.id)).toEqual(["c1", "w1", "s1"]);
  });
});
