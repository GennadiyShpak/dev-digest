import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { SEV } from "@devdigest/ui";
import messages from "../../../messages/en/prReview.json";
import { SeverityBadges } from "./SeverityBadges";

afterEach(cleanup);

function renderBadges(counts: { CRITICAL: number; WARNING: number; SUGGESTION: number }) {
  return render(
    <NextIntlClientProvider locale="en" messages={{ prReview: messages }}>
      <div data-testid="host">
        <SeverityBadges counts={counts} />
      </div>
    </NextIntlClientProvider>,
  );
}

describe("SeverityBadges", () => {
  it("renders a badge with its count for each severity that has findings, in severity order", () => {
    renderBadges({ CRITICAL: 1, WARNING: 4, SUGGESTION: 2 });
    const order = ["Critical", "Warning", "Suggestion"].map((l) => screen.getByTitle(l));
    expect(order.map((e) => e.textContent)).toEqual(["1", "4", "2"]);
    expect(order[0]!.compareDocumentPosition(order[1]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(order[1]!.compareDocumentPosition(order[2]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("omits severities with zero findings", () => {
    renderBadges({ CRITICAL: 0, WARNING: 3, SUGGESTION: 0 });
    expect(screen.getByTitle("Warning")).toHaveTextContent("3");
    expect(screen.queryByTitle("Critical")).toBeNull();
    expect(screen.queryByTitle("Suggestion")).toBeNull();
  });

  it("uses the SEV color for each badge", () => {
    renderBadges({ CRITICAL: 1, WARNING: 1, SUGGESTION: 1 });
    expect(screen.getByTitle("Critical").style.color).toBe(SEV.CRITICAL.c);
    expect(screen.getByTitle("Warning").style.color).toBe(SEV.WARNING.c);
    expect(screen.getByTitle("Suggestion").style.color).toBe(SEV.SUGGESTION.c);
  });

  it("renders nothing when every count is zero", () => {
    renderBadges({ CRITICAL: 0, WARNING: 0, SUGGESTION: 0 });
    expect(screen.getByTestId("host")).toBeEmptyDOMElement();
  });
});
