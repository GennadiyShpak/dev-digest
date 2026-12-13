/* PRRow — one clickable row in the PR list table. Ported from screen_dashboard.jsx. */
"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Icon, Avatar, Badge, CircularScore } from "@devdigest/ui";
import type { PrMeta } from "@/lib/types";
import { formatCost } from "@/lib/format-cost";
import { usePrReviews } from "@/lib/hooks/reviews";
import type { FindingRecord } from "@devdigest/shared";
import { FindingsPopover } from "../../[number]/_components/FindingsPopover";
import { SIZE_COLOR, STATUS_META } from "../../constants";
import { relativeTime, sizeOf } from "../../helpers";
import { s } from "../../styles";

type Counts = NonNullable<PrMeta["findings_by_severity"]>;

/** Severity badges + click-to-open findings popover. The list is fetched only
 *  once the popover is opened (the PR list itself carries just the counts). */
function FindingsCell({ prId, counts }: { prId?: string | null; counts: Counts }) {
  const t = useTranslations("prReview");
  const [requested, setRequested] = React.useState(false);
  const q = usePrReviews(requested ? prId : null);
  const findings = React.useMemo<FindingRecord[] | undefined>(
    // Totals count kind='review' runs only, so the list must match.
    () => q.data?.filter((r) => r.kind === "review").flatMap((r) => r.findings),
    [q.data],
  );
  const total = counts.CRITICAL + counts.WARNING + counts.SUGGESTION;
  return (
    <FindingsPopover
      counts={counts}
      findings={findings}
      title={t("accordion.popoverTitlePr", { count: total })}
      loading={q.isLoading}
      failed={q.isError}
      onOpenChange={(o) => {
        if (o) setRequested(true);
      }}
    />
  );
}

export function PRRow({ pr, repoId }: { pr: PrMeta; repoId: string }) {
  const t = useTranslations("prReview");
  const router = useRouter();
  const [h, setH] = React.useState(false);
  const st = STATUS_META[pr.status] ?? STATUS_META.needs_review!;
  const { size, lines } = sizeOf(pr);
  const reviewed = pr.score != null; // null score ⇒ PR has never been reviewed
  const fs = pr.findings_by_severity;
  // "—" when never reviewed (null) OR reviewed with nothing found (all zeros).
  const hasFindings = !!fs && fs.CRITICAL + fs.WARNING + fs.SUGGESTION > 0;
  return (
    <div
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
      onClick={() => router.push(`/repos/${repoId}/pulls/${pr.number}`)}
      style={s.row(h)}
    >
      <div style={s.rowTitleCell}>
        <Icon.GitPullRequest size={15} style={s.rowIcon(st.c)} />
        <div style={s.rowTitleWrap}>
          <div style={s.rowTitle(h)}>{pr.title}</div>
          <span className="mono" style={s.rowNumber}>
            #{pr.number}
          </span>
        </div>
      </div>
      <div style={s.authorCell}>
        <Avatar name={pr.author} size={18} />
        {pr.author}
      </div>
      <div>
        <Badge
          color={SIZE_COLOR[size]}
          bg="transparent"
          style={s.sizeBadgeBorder(SIZE_COLOR[size]!)}
        >
          {size} · {lines}
        </Badge>
      </div>
      <div style={s.scoreCell}>
        {reviewed ? (
          <CircularScore score={pr.score!} size={34} stroke={3} />
        ) : (
          <span style={s.muted}>—</span>
        )}
      </div>
      <div style={s.findingsCell} title={hasFindings ? t("list.findingsTooltip") : undefined} data-testid="pr-findings">
        {hasFindings ? <FindingsCell prId={pr.id} counts={fs!} /> : <span style={s.muted}>—</span>}
      </div>
      <div>
        <Badge dot color={st.c} bg="transparent">
          {t(`list.status.${st.labelKey}`)}
        </Badge>
      </div>
      <div className="mono" style={pr.cost_usd == null ? s.muted : s.costCell} data-testid="pr-cost">
        {formatCost(pr.cost_usd)}
      </div>
      <div style={s.updatedCell}>{relativeTime(pr.updated_at)}</div>
    </div>
  );
}
