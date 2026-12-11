import type { VestingDatum } from "@contracts-library/meshjs";

/** Where a deposit is in its life. */
export type Phase =
  | "upcoming" // The period has not started.
  | "working" // The contractor earns money.
  | "ended" // All is earned, and only the contractor can take it.
  | "recoverable"; // The client can take what is left.

type Schedule = Pick<VestingDatum, "startTime" | "endTime" | "recoveryTime">;

/** The phase of a deposit at `now` (POSIX ms). */
export function phaseOf(schedule: Schedule, now: number): Phase {
  if (now < schedule.startTime) return "upcoming";
  if (now < schedule.endTime) return "working";
  if (now < schedule.recoveryTime) return "ended";
  return "recoverable";
}

/** The part that a wallet has in a deposit. One wallet can have both. */
export type Roles = { contractor: boolean; client: boolean };

/** The roles of the wallet that has these payment key hashes. */
export function rolesOf(
  { beneficiary, locker }: Pick<VestingDatum, "beneficiary" | "locker">,
  keys: ReadonlySet<string>,
): Roles {
  return {
    contractor: beneficiary.kind === "key" && keys.has(beneficiary.hash),
    client: locker.kind === "key" && keys.has(locker.hash),
  };
}
