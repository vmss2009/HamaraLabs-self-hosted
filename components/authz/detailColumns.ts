import type { AppAbility, AppSubject } from "@/lib/authz/types";

type DetailColumnLike = { field?: string; fields?: readonly { field: string }[] };

// Applies a report's "column.<field>" permissions to its detail drawer, so a column
// that is turned off can't still be read by opening the row. Entries without a
// field, and the fields in `alwaysInclude`, are always kept.
export function filterDetailColumns<T extends DetailColumnLike>(
  ability: AppAbility,
  subject: AppSubject,
  columns: T[],
  alwaysInclude: string[] = ["index"],
): T[] {
  return columns.filter((col) => {
    const fields = col.fields ? col.fields.map((f) => f.field) : col.field ? [col.field] : [];
    if (!fields.length) return true;
    return fields.some((f) => alwaysInclude.includes(f) || ability.can("view", subject, `column.${f}`));
  });
}
