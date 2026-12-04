const deadlockDetected = "40P01";
const uniqueViolation = "23505";

function pgField(error: Error, field: "code" | "constraint"): unknown {
  return field in error
    ? (error as unknown as Record<string, unknown>)[field]
    : undefined;
}

export function isDeadlock(error: Error): boolean {
  return pgField(error, "code") === deadlockDetected;
}

export function isUniqueViolation(error: Error, constraint: string): boolean {
  return (
    pgField(error, "code") === uniqueViolation &&
    pgField(error, "constraint") === constraint
  );
}
