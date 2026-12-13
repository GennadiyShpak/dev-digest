import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import { SEV } from "@devdigest/ui";
import { NextIntlClientProvider } from "next-intl";
import type { FindingRecord } from "@devdigest/shared";
import messages from "../../../../../../../../messages/en/prReview.json";

const mutate = vi.hoisted(() => vi.fn());
vi.mock("../../../../../../../lib/hooks/reviews", () => ({
  useFindingAction: () => ({ mutate, isPending: false }),
}));

import { FindingsPanel } from "./FindingsPanel";

afterEach(() => {
  cleanup();
  mutate.mockClear();
  vi.unstubAllGlobals();
});

const FINDINGS: FindingRecord[] = [
  {
    id: "f1",
    severity: "CRITICAL",
    category: "security",
    title: "Hardcoded secret",
    file: "src/config.ts",
    start_line: 11,
    end_line: 11,
    rationale: "A secret is committed.",
    suggestion: null,
    confidence: 0.95,
    kind: "finding",
    trifecta_components: null,
    evidence: null,
    review_id: "r1",
    accepted_at: null,
    dismissed_at: null,
  },
];

function renderWithIntl(ui: React.ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ prReview: messages }}>
      {ui}
    </NextIntlClientProvider>,
  );
}

describe("FindingsPanel (smoke)", () => {
  it("renders the toolbar + a finding card", () => {
    renderWithIntl(<FindingsPanel findings={FINDINGS} prId="pr1" />);
    expect(screen.getByText("Hide low confidence")).toBeInTheDocument();
    expect(screen.getByText("Hardcoded secret")).toBeInTheDocument();
  });

  it("shows the empty state when nothing matches", () => {
    renderWithIntl(<FindingsPanel findings={[]} prId="pr1" />);
    expect(screen.getByText("No findings match")).toBeInTheDocument();
  });
});

function mk(id: string, severity: FindingRecord["severity"], confidence = 0.9): FindingRecord {
  return { ...FINDINGS[0]!, id, severity, title: `T-${id}`, confidence };
}

// 3 CRITICAL, 5 WARNING, 2 SUGGESTION; one low-confidence finding per severity.
const MIXED: FindingRecord[] = [
  mk("c1", "CRITICAL"),
  mk("c2", "CRITICAL"),
  mk("c3", "CRITICAL", 0.2),
  mk("w1", "WARNING"),
  mk("w2", "WARNING"),
  mk("w3", "WARNING"),
  mk("w4", "WARNING"),
  mk("w5", "WARNING", 0.2),
  mk("s1", "SUGGESTION"),
  mk("s2", "SUGGESTION", 0.2),
];

const GROUP = "Filter by severity";
const group = () => screen.getByRole("group", { name: GROUP });
const btn = (name: RegExp) => within(group()).getByRole("button", { name });
const cardCount = () => document.querySelectorAll("[data-finding-id]").length;
// The "·" separators are spaced visually (flex gap), so normalize around them.
const norm = (el: HTMLElement) =>
  el.textContent!.replace(/\s*·\s*/g, " · ").replace(/\s+/g, " ").trim();

describe("FindingsPanel severity counters", () => {
  it("renders counts in the 'N Label · N Label · N Label' format", () => {
    renderWithIntl(<FindingsPanel findings={MIXED} prId="pr1" />);
    expect(norm(group())).toBe("3 Critical · 5 Warning · 2 Suggestion");
  });

  it("keeps a zero-count level visible and clickable, leading to the empty state", () => {
    renderWithIntl(<FindingsPanel findings={[mk("c1", "CRITICAL")]} prId="pr1" />);
    const sugg = btn(/Suggestion/);
    expect(norm(sugg)).toBe("0 Suggestion");
    expect(sugg).toBeEnabled();
    fireEvent.click(sugg);
    expect(screen.getByText("No findings match")).toBeInTheDocument();
  });

  it("filters on click, toggles off on a second click, and allows a single active level", () => {
    renderWithIntl(<FindingsPanel findings={MIXED} prId="pr1" />);
    expect(cardCount()).toBe(10);

    fireEvent.click(btn(/Warning/));
    expect(cardCount()).toBe(5);
    expect(btn(/Warning/)).toHaveAttribute("aria-pressed", "true");
    expect(btn(/Critical/)).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(btn(/Critical/));
    expect(cardCount()).toBe(3);
    expect(btn(/Critical/)).toHaveAttribute("aria-pressed", "true");
    expect(btn(/Warning/)).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(btn(/Critical/));
    expect(cardCount()).toBe(10);
    for (const n of [/Critical/, /Warning/, /Suggestion/]) {
      expect(btn(n)).toHaveAttribute("aria-pressed", "false");
    }
  });

  it("highlights the active level with its severity colors (no hover) and mutes the others", () => {
    renderWithIntl(<FindingsPanel findings={MIXED} prId="pr1" />);
    fireEvent.click(btn(/Warning/));
    const active = btn(/Warning/);
    expect(active.style.color).toBe(SEV.WARNING.c);
    expect(active.style.background).toBe(SEV.WARNING.bg);
    expect(active.style.border).toContain(SEV.WARNING.c);
    expect(btn(/Critical/).style.opacity).toBe("0.5");
    expect(btn(/Suggestion/).style.opacity).toBe("0.5");
    expect(active.style.opacity).toBe("1");

    fireEvent.click(active);
    expect(btn(/Warning/).style.background).not.toBe(SEV.WARNING.bg);
    expect(btn(/Critical/).style.opacity).toBe("1");
  });

  it("counts after Hide low confidence and keeps counts consistent with the list", () => {
    renderWithIntl(<FindingsPanel findings={MIXED} prId="pr1" />);
    fireEvent.click(screen.getByRole("switch"));
    expect(norm(group())).toBe("2 Critical · 4 Warning · 1 Suggestion");
    expect(cardCount()).toBe(7);

    fireEvent.click(btn(/Warning/));
    expect(cardCount()).toBe(4);
    // other levels keep their own counts while one is active
    expect(norm(btn(/Critical/))).toBe("2 Critical");
  });

  it("keeps the filter when its count drops to 0 after new data (shows empty state)", () => {
    const { rerender } = renderWithIntl(<FindingsPanel findings={MIXED} prId="pr1" />);
    fireEvent.click(btn(/Suggestion/));
    expect(cardCount()).toBe(2);

    rerender(
      <NextIntlClientProvider locale="en" messages={{ prReview: messages }}>
        <FindingsPanel findings={MIXED.filter((f) => f.severity !== "SUGGESTION")} prId="pr1" />
      </NextIntlClientProvider>,
    );
    expect(norm(btn(/Suggestion/))).toBe("0 Suggestion");
    expect(btn(/Suggestion/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("No findings match")).toBeInTheDocument();

    fireEvent.click(btn(/Suggestion/));
    expect(cardCount()).toBe(8);
  });

  it("does not hit the network or trigger actions when filtering", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    renderWithIntl(<FindingsPanel findings={MIXED} prId="pr1" />);
    fireEvent.click(btn(/Warning/));
    fireEvent.click(btn(/Warning/));
    fireEvent.click(btn(/Critical/));
    fireEvent.click(screen.getByRole("switch"));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("uses translated labels that match SEV labels", () => {
    for (const sev of ["CRITICAL", "WARNING", "SUGGESTION"] as const) {
      expect(messages.panel.severity[sev]).toBe(SEV[sev].label);
    }
  });
});
