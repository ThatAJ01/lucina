/** Translates between camelCase records and snake_case rows. Nested JSON is left alone. */
type Row = Record<string, unknown>;

const toSnake = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (key: string) => key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** Filled in by the server; see stamp_row() in the migrations. */
const SERVER_ONLY = new Set(['created_by', 'synced_at']);

export function toRow(record: object): Row {
  const row: Row = {};
  for (const [key, value] of Object.entries(record)) {
    const column = toSnake(key);
    if (!SERVER_ONLY.has(column)) row[column] = value;
  }
  return row;
}

export function fromRow<T>(row: Row): T {
  const record: Row = {};
  for (const [column, value] of Object.entries(row)) {
    if (column !== 'synced_at') record[toCamel(column)] = value;
  }
  return record as T;
}
