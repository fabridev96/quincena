// Plutus data as Mesh decodes it from CBOR, and how to read it safely. A UTxO
// can hold any data, so every reader throws when the shape is not the expected
// one.

export type PlutusJson = {
  constructor?: number | bigint;
  fields?: PlutusJson[];
  list?: PlutusJson[];
  bytes?: string;
  int?: number | bigint;
};

type Value = PlutusJson | undefined;

function required<T>(value: T | undefined, expected: string): T {
  if (value === undefined) throw new Error(`Expected Plutus ${expected}`);
  return value;
}

/**
 * The constructor index of a record, or null for any other value. Every JS
 * object inherits a `constructor` property, so check its type, not its
 * presence.
 */
export function constructorOf(value: Value): number | null {
  const index: unknown = value?.constructor;
  return typeof index === "number" || typeof index === "bigint" ? Number(index) : null;
}

/** The fields of a record with this constructor and this number of fields. */
export function fieldsOf(
  value: Value,
  constructor: number,
  size: number,
): PlutusJson[] {
  const fields = constructorOf(value) === constructor ? value?.fields : undefined;
  return required(fields?.length === size ? fields : undefined, "record");
}

export function listOf(value: Value): PlutusJson[] {
  return required(value?.list, "list");
}

export function bytesOf(value: Value): string {
  return required(value?.bytes, "bytes");
}

export function integerOf(value: Value): bigint {
  return BigInt(required(value?.int, "integer"));
}

export function booleanOf(value: Value): boolean {
  const index = constructorOf(value);
  return required(index === 0 || index === 1 ? index : undefined, "boolean") === 1;
}
