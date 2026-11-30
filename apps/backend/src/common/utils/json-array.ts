/**
 * Safely reads a string array stored in a SQLite Prisma `Json` column
 * (formerly PostgreSQL `String[]`).
 */
export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

/**
 * Safely reads a number array stored in a SQLite Prisma `Json` column
 * (formerly PostgreSQL `Int[]`).
 */
export function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is number => typeof item === 'number' && Number.isFinite(item),
  );
}

