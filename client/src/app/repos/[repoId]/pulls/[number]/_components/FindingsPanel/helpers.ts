import type { FindingRecord, Severity } from "@devdigest/shared";
import { COUNTED_SEVERITIES, LOW_CONFIDENCE_THRESHOLD, SEVERITY_ORDER } from "./constants";

/** Optionally drop low-confidence findings. */
export function filterByConfidence(findings: FindingRecord[], hideLow: boolean): FindingRecord[] {
  return hideLow ? findings.filter((f) => f.confidence >= LOW_CONFIDENCE_THRESHOLD) : findings;
}

/** Apply the confidence filter, then an optional single-severity filter, and sort by severity. */
export function visibleFindings(
  findings: FindingRecord[],
  hideLow: boolean,
  severity: Severity | null = null,
): FindingRecord[] {
  let shown = filterByConfidence(findings, hideLow);
  if (severity) shown = shown.filter((f) => f.severity === severity);
  return [...shown].sort(
    (a, b) => (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9),
  );
}

/**
 * Per-severity counts over the findings that survive the confidence filter but
 * BEFORE the severity filter, so the counts always match what the list can show.
 * Always returns all three keys (0 when none).
 */
export function countBySeverity(
  findings: FindingRecord[],
  hideLow: boolean,
): Record<Severity, number> {
  const counts = Object.fromEntries(COUNTED_SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
  for (const f of filterByConfidence(findings, hideLow)) {
    if (f.severity in counts) counts[f.severity] += 1;
  }
  return counts;
}
