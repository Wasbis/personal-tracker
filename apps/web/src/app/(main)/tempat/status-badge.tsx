import type { PLACE_STATUS } from "@/lib/db/schema";
import { PLACE_STATUS_LABELS, PLACE_STATUS_MARKS, PLACE_STATUS_TEXT_CLASS } from "@/lib/places/labels";

/** Status as mark + text + token color, so it never relies on color alone. */
export function StatusBadge({ status }: { status: (typeof PLACE_STATUS)[number] }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-current px-2.5 py-0.5 text-xs font-semibold ${PLACE_STATUS_TEXT_CLASS[status]}`}>
      <span aria-hidden>{PLACE_STATUS_MARKS[status]}</span>
      {PLACE_STATUS_LABELS[status]}
    </span>
  );
}
