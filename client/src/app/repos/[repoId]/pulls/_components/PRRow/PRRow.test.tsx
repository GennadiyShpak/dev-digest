import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, within, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { PrMeta } from "@/lib/types";
import type { FindingRecord } from "@devdigest/shared";
import messages from "../../../../../../../messages/en/prReview.json";
import { PRRow } from "./PRRow";

const push = vi.hoisted(() => vi.fn());
const usePrReviews = vi.hoisted(() => vi.fn());
vi.mock("@/lib/hooks/reviews", () => ({ usePrReviews }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
beforeEach(() => {
  usePrReviews.mockReturnValue({ data: undefined, isLoading: false, isError: false });
});
afterEach(() => {
  cleanup();
  push.mockClear();
  usePrReviews.mockReset();
});


function pr(o: Partial<PrMeta>): PrMeta {
  return {
    id: "p1",
    number: 482,
    title: "Add rate limiting",
    author: "marisa.koch",
    branch: "feat/x",
    base: "main",
    head_sha: "abc",
    additions: 10,
    deletions: 2,
    files_count: 1,
    status: "reviewed",
    opened_at: null,
    updated_at: null,
    score: 61,
    ...o,
  } as PrMeta;
}

function renderRow(p: PrMeta) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ prReview: messages }}>
      <PRRow pr={p} repoId="r1" />
    </NextIntlClientProvider>,
  );
}

describe("PRRow — cost cell", () => {
  it("shows the total run cost", () => {
    renderRow(pr({ cost_usd: 0.014 }));
    expect(screen.getByTestId("pr-cost")).toHaveTextContent("$0.014");
  });
  it("shows an em dash when cost is unknown or the PR has no runs", () => {
    renderRow(pr({ cost_usd: null }));
    expect(screen.getByTestId("pr-cost")).toHaveTextContent("—");
  });
});

describe("PRRow — findings cell", () => {
  it("shows per-severity totals, only for severities that have findings", () => {
    renderRow(pr({ findings_by_severity: { CRITICAL: 1, WARNING: 4, SUGGESTION: 0 } }));
    const cell = screen.getByTestId("pr-findings");
    expect(within(cell).getByTitle("Critical")).toHaveTextContent("1");
    expect(within(cell).getByTitle("Warning")).toHaveTextContent("4");
    expect(within(cell).queryByTitle("Suggestion")).toBeNull();
    expect(cell).toHaveAttribute("title", "Total across all review runs");
  });

  it("shows an em dash for a PR that was never reviewed", () => {
    renderRow(pr({ score: null, findings_by_severity: null }));
    const cell = screen.getByTestId("pr-findings");
    expect(cell).toHaveTextContent("—");
    expect(cell).not.toHaveAttribute("title");
  });

  it("shows an em dash for a reviewed PR with no findings (all zeros)", () => {
    renderRow(pr({ score: 100, findings_by_severity: { CRITICAL: 0, WARNING: 0, SUGGESTION: 0 } }));
    expect(screen.getByTestId("pr-findings")).toHaveTextContent("—");
    expect(screen.queryByTitle("Critical")).toBeNull();
  });

  it("shows an em dash when the field is absent (older API)", () => {
    renderRow(pr({}));
    expect(screen.getByTestId("pr-findings")).toHaveTextContent("—");
  });

  it("the badges are a trigger: clicking it does not navigate, clicking elsewhere in the row does", () => {
    renderRow(pr({ findings_by_severity: { CRITICAL: 2, WARNING: 0, SUGGESTION: 0 } }));
    fireEvent.click(screen.getByRole("button", { name: /Show 2 findings/ }));
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("marisa.koch"));
    expect(push).toHaveBeenCalledWith("/repos/r1/pulls/482");
  });
});

function f(id: string, severity: FindingRecord["severity"], extra: Partial<FindingRecord> = {}): FindingRecord {
  return {
    id,
    severity,
    category: "bug",
    title: `T-${id}`,
    file: "src/a.ts",
    start_line: 1,
    end_line: 1,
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

function rev(kind: "review" | "summary", findings: FindingRecord[]) {
  return { id: `rev-${Math.random()}`, kind, findings };
}

describe("PRRow — findings popover", () => {
  const COUNTS = { CRITICAL: 1, WARNING: 2, SUGGESTION: 0 };

  it("does not load findings until the popover is opened, then loads them for this PR", () => {
    renderRow(pr({ id: "p1", findings_by_severity: COUNTS }));
    expect(usePrReviews).toHaveBeenLastCalledWith(null);
    fireEvent.click(screen.getByRole("button", { name: /Show 3 findings/ }));
    expect(usePrReviews).toHaveBeenLastCalledWith("p1");
    expect(screen.getByRole("dialog")).toHaveAccessibleName("3 findings in this pull request");
  });

  it("lists the findings of ALL review runs in severity order (summary reviews excluded)", () => {
    usePrReviews.mockReturnValue({
      data: [
        rev("review", [f("w1", "WARNING"), f("c1", "CRITICAL")]),
        rev("review", [f("w2", "WARNING", { dismissed_at: "2026-12-14T10:00:00Z" })]),
        rev("summary", [f("x1", "CRITICAL")]),
      ],
      isLoading: false,
      isError: false,
    });
    renderRow(pr({ findings_by_severity: COUNTS }));
    fireEvent.click(screen.getByRole("button", { name: /Show 3 findings/ }));
    const ids = Array.from(screen.getByRole("dialog").querySelectorAll("[data-popover-finding]")).map((e) =>
      e.getAttribute("data-popover-finding"),
    );
    expect(ids).toEqual(["c1", "w1", "w2"]);
  });

  it("shows a loading state, then an error state when the list can't be loaded", () => {
    usePrReviews.mockReturnValue({ data: undefined, isLoading: true, isError: false });
    const { unmount } = renderRow(pr({ findings_by_severity: COUNTS }));
    fireEvent.click(screen.getByRole("button", { name: /Show 3 findings/ }));
    expect(within(screen.getByRole("dialog")).getByText("Loading findings…")).toBeInTheDocument();
    unmount();

    usePrReviews.mockReturnValue({ data: undefined, isLoading: false, isError: true });
    renderRow(pr({ findings_by_severity: COUNTS }));
    fireEvent.click(screen.getByRole("button", { name: /Show 3 findings/ }));
    expect(within(screen.getByRole("dialog")).getByText("Couldn’t load findings")).toBeInTheDocument();
  });

  it("clicking inside the popover does not navigate to the PR; Esc closes it", () => {
    usePrReviews.mockReturnValue({
      data: [rev("review", [f("c1", "CRITICAL")])],
      isLoading: false,
      isError: false,
    });
    renderRow(pr({ findings_by_severity: { CRITICAL: 1, WARNING: 0, SUGGESTION: 0 } }));
    fireEvent.click(screen.getByRole("button", { name: /Show 1 findings/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByText("T-c1"));
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
