import type { AppAbility, AppSubject } from "@/lib/authz/types";

type DetailColumnLike = { field?: string; fields?: readonly { field: string }[] };

type Options = {
  // Fields that are always shown (default: the row number).
  alwaysInclude?: string[];
  // Drawer field -> grid column field, for drawer fields named differently from their
  // column (e.g. "school.name" -> "school").
  keys?: Record<string, string>;
};

// Applies a report's "column.<field>" permissions to its detail drawer, so a column
// that is turned off can't still be read by opening the row. Entries without a
// field, and the fields in `alwaysInclude`, are always kept.
export function filterDetailColumns<T extends DetailColumnLike>(
  ability: AppAbility,
  subject: AppSubject,
  columns: T[],
  { alwaysInclude = ["index"], keys = {} }: Options = {},
): T[] {
  return columns.filter((col) => {
    const fields = col.fields ? col.fields.map((f) => f.field) : col.field ? [col.field] : [];
    if (!fields.length) return true;
    return fields.some(
      (f) => alwaysInclude.includes(f) || ability.can("view", subject, `column.${keys[f] ?? f}`),
    );
  });
}
