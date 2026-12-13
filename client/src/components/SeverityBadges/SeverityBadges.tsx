/* SeverityBadges — icon + count per severity, in SEV colors. Presentational:
   takes ready-made counts. Only severities with a count > 0 are rendered, and
   nothing at all when every count is 0 (callers decide what to show instead). */
"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { Icon, SEV } from "@devdigest/ui";
import type { Severity } from "@devdigest/shared";
import { s } from "./styles";

/** Display order. */
const LEVELS: readonly Severity[] = ["CRITICAL", "WARNING", "SUGGESTION"];

export function SeverityBadges({ counts }: { counts: Record<Severity, number> }) {
  const t = useTranslations("prReview");
  const present = LEVELS.filter((sev) => counts[sev] > 0);
  if (present.length === 0) return null;
  return (
    <span style={s.group}>
      {present.map((sev) => {
        const SevIcon = Icon[SEV[sev].icon];
        return (
          <span key={sev} style={s.badge(sev)} title={t(`panel.severity.${sev}`)}>
            <SevIcon size={13} />
            {counts[sev]}
          </span>
        );
      })}
    </span>
  );
}

export default SeverityBadges;
