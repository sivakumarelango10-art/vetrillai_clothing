/* Field descriptors drive the admin editors: every section and settings
   panel is rendered from these, so non-technical admins never see JSON. */

export type Option = { value: string | number; label: string };

/** `when` hides a control that has no effect for the current values. */
type Base = { key: string; label: string; help?: string; when?: (value: Record<string, unknown>) => boolean };

export type Field =
  | { kind: "group"; label: string; fields: Field[]; collapsed?: boolean }
  | (Base & { kind: "text"; placeholder?: string; max?: number })
  | (Base & { kind: "textarea"; placeholder?: string; rows?: number; max?: number })
  | (Base & { kind: "image"; aspect?: string })
  | (Base & { kind: "video" })
  | (Base & { kind: "color"; allowEmpty?: boolean })
  | (Base & { kind: "select"; options: Option[] })
  | (Base & { kind: "segmented"; options: Option[] })
  | (Base & { kind: "range"; min: number; max: number; step?: number; unit?: string })
  | (Base & { kind: "number"; min?: number; max?: number; step?: number; unit?: string })
  | (Base & { kind: "toggle" })
  | (Base & { kind: "cta" })
  | (Base & { kind: "url"; placeholder?: string })
  | (Base & { kind: "datetime" })
  | (Base & { kind: "products" })
  | (Base & { kind: "collections" })
  | (Base & { kind: "categories" })
  | (Base & { kind: "stringList"; itemLabel: string; max?: number })
  | (Base & { kind: "list"; itemLabel: string; titleKey?: string; max?: number; fields: Field[]; create: () => Record<string, unknown> });

/** Read a dotted path ("primaryCta.label") from an object. */
export function getPath(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

/** Immutable set of a dotted path. */
export function setPath<T>(obj: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split(".");
  const source = (obj ?? {}) as Record<string, unknown>;
  const copy: Record<string, unknown> = Array.isArray(source) ? ([...(source as unknown[])] as unknown as Record<string, unknown>) : { ...source };
  copy[head] = rest.length ? setPath(source[head], rest.join("."), value) : value;
  return copy as T;
}
