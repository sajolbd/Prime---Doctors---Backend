/**
 * Mongo doc (document or lean) -> website contract. `_id` becomes `id` and
 * Date objects become ISO strings, so the frontend keeps plain JSON shapes.
 */
export function serialize<T = Record<string, unknown>>(doc: unknown): T | null {
  if (!doc) return null;
  if (typeof doc !== 'object') return doc as T;

  const raw = typeof (doc as { toObject?: () => object }).toObject === 'function'
    ? (doc as { toObject: () => object }).toObject()
    : (doc as object);
  const { _id, __v, ...rest } = raw as Record<string, unknown>;
  return { id: _id != null ? String(_id) : undefined, ...(rest as object) } as T;
}

export function serializeList<T = Record<string, unknown>>(docs: unknown[]): T[] {
  return docs.filter(Boolean).map((d) => serialize<T>(d) as T);
}
