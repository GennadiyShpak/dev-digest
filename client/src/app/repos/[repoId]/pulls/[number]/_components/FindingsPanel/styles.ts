import type { CSSProperties } from "react";

import { SEV } from "@devdigest/ui";
import type { Severity } from "@devdigest/shared";

/** Co-located styles for FindingsPanel (extracted from inline styles). */
export const s = {
  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
    flexWrap: "wrap",
  } satisfies CSSProperties,
  divider: {
    width: 1,
    height: 18,
    background: "var(--border)",
    margin: "0 2px",
  } satisfies CSSProperties,
  toggleGroup: {
    marginLeft: "auto",
    display: "flex",
    alignItems: "center",
    gap: 10,
    fontSize: 13,
    color: "var(--text-secondary)",
  } satisfies CSSProperties,
  counters: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "6px 4px",
    marginBottom: 12,
  } satisfies CSSProperties,
  counterItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    whiteSpace: "nowrap",
  } satisfies CSSProperties,
  counterSep: { color: "var(--text-muted)", userSelect: "none" } satisfies CSSProperties,
  /** Active/muted are explicit inline states — never derived from :hover. */
  counterBtn: (sev: Severity, active: boolean, muted: boolean): CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    minHeight: 28,
    padding: "4px 10px",
    borderRadius: 6,
    border: `1px solid ${active ? SEV[sev].c : muted ? "transparent" : "var(--border)"}`,
    background: active ? SEV[sev].bg : "transparent",
    color: muted ? "var(--text-muted)" : SEV[sev].c,
    opacity: muted ? 0.5 : 1,
    fontSize: 12,
    fontWeight: 600,
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    whiteSpace: "nowrap",
    cursor: "pointer",
  }),
  list: { display: "flex", flexDirection: "column", gap: 12 } satisfies CSSProperties,
} as const;
