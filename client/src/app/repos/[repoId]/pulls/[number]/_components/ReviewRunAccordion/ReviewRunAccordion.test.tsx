import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { FindingRecord, ReviewRecord } from "@devdigest/shared";
import messages from "../../../../../../../../messages/en/prReview.json";

const mutate = vi.hoisted(() => vi.fn());
vi.mock("../../../../../../../lib/hooks/reviews", () => ({
  useFindingAction: () => ({ mutate, isPending: false }),
  useDeleteReview: () => ({ mutate, isPending: false }),
}));

import { ReviewRunAccordion } from "./ReviewRunAccordion";

afterEach(() => {
  cleanup();
  mutate.mockClear();
  vi.unstubAllGlobals();
});

function mk(
  id: string,
  severity: FindingRecord["severity"],
  extra: Partial<FindingRecord> = {},
): FindingRecord {
  return {
    id,
    severity,
    category: "bug",
    title: `T-${id}`,
    file: "src/a.ts",
    start_line: 3,
    end_line: 5,
    rationale: "r",
    suggestion: null,
    confidence: 0.9,
    kind: "finding",
    trifecta_components: null,
    evidence: null,
    review_id: "r1",
    accepted_at: null,
    dismissed_at: null,
    ...extra,
  };
}

function review(findings: FindingRecord[]): ReviewRecord {
  return {
    id: "r1",
    pr_id: "pr1",
    agent_id: "a1",
    run_id: "run1",
    agent_name: "Test Quality Reviewer",
    kind: "review",
    verdict: "request_changes",
    summary: "s",
    score: 17,
    model: null,
    grounding: null,
    created_at: "2026-12-13T10:00:00Z",
    findings,
  };
}

function renderAccordion(findings: FindingRecord[]) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ prReview: messages }}>
      <ReviewRunAccordion review={review(findings)} prId="pr1" defaultOpen />
    </NextIntlClientProvider>,
  );
}

const MIXED = [
  mk("w1", "WARNING"),
  mk("c1", "CRITICAL"),
  mk("s1", "SUGGESTION", { dismissed_at: "2026-12-13T11:00:00Z" }),
  mk("w2", "WARNING"),
];

const trigger = () => screen.getByRole("button", { name: /Show \d+ findings of this run/ });
const dialog = () => screen.getByRole("dialog");

describe("ReviewRunAccordion header severity badges", () => {
  it("shows per-severity counts (dismissed included) and keeps the findings/blockers text", () => {
    renderAccordion(MIXED);
    expect(within(trigger()).getByTitle("Critical")).toHaveTextContent("1");
    expect(within(trigger()).getByTitle("Warning")).toHaveTextContent("2");
    expect(within(trigger()).getByTitle("Suggestion")).toHaveTextContent("1");
    // existing header text (asserted by the e2e flow) is unchanged
    expect(screen.getByText("4 findings · 1 blocker")).toBeInTheDocument();
  });

  it("hides severities with zero findings and renders no trigger for an empty run", () => {
    const { unmount } = renderAccordion([mk("w1", "WARNING")]);
    expect(within(trigger()).queryByTitle("Critical")).toBeNull();
    expect(within(trigger()).getByTitle("Warning")).toHaveTextContent("1");
    unmount();

    renderAccordion([]);
    expect(screen.queryByRole("button", { name: /Show \d+ findings/ })).toBeNull();
  });
});

describe("ReviewRunAccordion findings popover", () => {
  it("opens on click, lists every finding of the run by severity, and does not collapse the accordion", () => {
    renderAccordion(MIXED);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(trigger());
    expect(trigger()).toHaveAttribute("aria-expanded", "true");
    expect(within(dialog()).getByText("4 findings in this run")).toBeInTheDocument();

    const rows = Array.from(dialog().querySelectorAll("[data-popover-finding]")).map((el) =>
      el.getAttribute("data-popover-finding"),
    );
    expect(rows).toEqual(["c1", "w1", "w2", "s1"]);
    expect(within(dialog()).getAllByText("src/a.ts:3-5")).toHaveLength(4);
    expect(within(dialog()).getAllByText("90% conf").length).toBe(4);

    // accordion body is still open (its severity counter group is rendered)
    expect(screen.getByRole("group", { name: "Filter by severity" })).toBeInTheDocument();
  });

  it("does not toggle the accordion on keyboard activation of the trigger", () => {
    renderAccordion(MIXED);
    fireEvent.keyDown(trigger(), { key: "Enter" });
    expect(screen.getByRole("group", { name: "Filter by severity" })).toBeInTheDocument();
  });

  it("closes on a second click, on Escape, and on an outside click", () => {
    renderAccordion(MIXED);

    fireEvent.click(trigger());
    fireEvent.click(trigger());
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(trigger());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(trigger());
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays open when clicking inside the popover", () => {
    renderAccordion(MIXED);
    fireEvent.click(trigger());
    fireEvent.mouseDown(within(dialog()).getByText("4 findings in this run"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("does not collapse the accordion when clicking inside the popover (portal events bubble)", () => {
    renderAccordion(MIXED);
    fireEvent.click(trigger());
    fireEvent.click(within(dialog()).getByText("T-c1"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Filter by severity" })).toBeInTheDocument();
  });

  it("makes no requests and triggers no actions", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    renderAccordion(MIXED);
    fireEvent.click(trigger());
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(trigger());
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mutate).not.toHaveBeenCalled();
  });
});
