import { MIN_ROOM_BELOW, POPOVER_GAP, POPOVER_MAX_HEIGHT, POPOVER_WIDTH, VIEWPORT_MARGIN } from "./constants";

export interface PopoverPosition {
  left: number;
  width: number;
  maxHeight: number;
  /** Exactly one of top/bottom is set (fixed positioning). */
  top?: number;
  bottom?: number;
}

/**
 * Place a `position: fixed` popover next to its trigger rect: below by default,
 * flipped above when there is little room below and more above. Clamped to the
 * viewport so it is never cut off.
 */
export function computePosition(
  rect: Pick<DOMRect, "top" | "bottom" | "left">,
  viewport: { width: number; height: number },
): PopoverPosition {
  const width = Math.min(POPOVER_WIDTH, viewport.width - VIEWPORT_MARGIN * 2);
  const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, viewport.width - width - VIEWPORT_MARGIN));
  const roomBelow = viewport.height - rect.bottom - POPOVER_GAP - VIEWPORT_MARGIN;
  const roomAbove = rect.top - POPOVER_GAP - VIEWPORT_MARGIN;

  if (roomBelow < MIN_ROOM_BELOW && roomAbove > roomBelow) {
    return {
      left,
      width,
      bottom: viewport.height - rect.top + POPOVER_GAP,
      maxHeight: Math.max(120, Math.min(POPOVER_MAX_HEIGHT, roomAbove)),
    };
  }
  return {
    left,
    width,
    top: rect.bottom + POPOVER_GAP,
    maxHeight: Math.max(120, Math.min(POPOVER_MAX_HEIGHT, roomBelow)),
  };
}
