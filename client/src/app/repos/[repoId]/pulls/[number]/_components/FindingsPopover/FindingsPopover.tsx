/* FindingsPopover — severity icon+count badges (accordion header, Timeline, PR
   list); clicking them opens a popover listing the findings.
   `findings` is the list; `counts` optionally overrides the trigger badges when
   the list is not loaded yet (PR list: counts come with the row, the list is
   fetched lazily after `onOpenChange(true)`).
   The popover is portalled to <body> with `position: fixed` because the
   accordion root has `overflow: hidden` (it would clip an absolute popover). */
"use client";

import React from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Icon, SEV } from "@devdigest/ui";
import { SeverityBadges } from "@/components/SeverityBadges";
import type { FindingRecord, Severity } from "@devdigest/shared";
import { countBySeverity, visibleFindings } from "../FindingsPanel/helpers";
import { lineLabel } from "../FindingCard/helpers";
import { computePosition, type PopoverPosition } from "./helpers";
import { s } from "./styles";

const EMPTY: FindingRecord[] = [];

export function FindingsPopover({
  findings,
  counts: countsProp,
  title,
  loading = false,
  failed = false,
  onOpenChange,
}: {
  findings?: FindingRecord[];
  counts?: Record<Severity, number>;
  /** Popover heading; defaults to "N findings in this run". */
  title?: string;
  /** The list is still being fetched (shown while `findings` is empty). */
  loading?: boolean;
  failed?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations("prReview");
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<PopoverPosition | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    onOpenChange?.(open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Same counting as the FindingsPanel counters, over ALL findings
  // (dismissed included, no confidence filter), unless counts are given.
  const list = findings ?? EMPTY;
  const counts = React.useMemo(() => countsProp ?? countBySeverity(list, false), [countsProp, list]);
  const total = counts.CRITICAL + counts.WARNING + counts.SUGGESTION;
  const sorted = React.useMemo(() => visibleFindings(list, false), [list]);
  const heading = title ?? t("accordion.popoverTitle", { count: total });

  const reposition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    setPos(computePosition(el.getBoundingClientRect(), { width: window.innerWidth, height: window.innerHeight }));
  }, []);

  React.useLayoutEffect(() => {
    if (open) reposition();
  }, [open, reposition]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, reposition]);

  if (total === 0) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("accordion.showFindings", { count: total })}
        // The header is a clickable/keyboard-toggling row: don't toggle the accordion.
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        style={s.trigger(open)}
      >
        <SeverityBadges counts={counts} />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={heading}
            style={s.popover(pos)}
            // React events bubble through the portal to the host row (accordion
            // header / PR row), whose onClick would toggle or navigate.
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <div style={s.title}>{heading}</div>
            {sorted.length === 0 && (
              <div style={s.status}>{failed ? t("accordion.loadError") : loading ? t("accordion.loading") : null}</div>
            )}
            {sorted.map((f) => {
              const SevIcon = Icon[SEV[f.severity].icon];
              const dismissed = !!f.dismissed_at;
              return (
                <div key={f.id} style={s.row(dismissed)} data-popover-finding={f.id}>
                  <div style={s.rowHead}>
                    <SevIcon size={14} style={{ color: SEV[f.severity].c, flexShrink: 0 }} />
                    <span style={s.rowTitle(dismissed)} title={f.title}>
                      {f.title}
                    </span>
                  </div>
                  <div style={s.rowMeta}>
                    <span className="mono" style={s.file}>
                      {f.file}:{lineLabel(f)}
                    </span>
                    <span>{t("accordion.confidence", { percent: Math.round(f.confidence * 100) })}</span>
                  </div>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
