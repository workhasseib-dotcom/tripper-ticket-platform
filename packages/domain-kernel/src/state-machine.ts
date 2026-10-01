/** Commanded state machines (23-STATE-MACHINES.md; data in contracts/common/state-machines.v1.yaml). */
export interface StateMachine {
  readonly kind: 'commanded' | 'derived' | 'reported';
  readonly values: readonly string[];
  readonly final?: readonly string[];
  readonly transitions?: readonly (readonly [string, string])[];
}

export class InvalidTransitionError extends Error {
  readonly code = 'invalid_transition';
  constructor(
    readonly machine: string,
    readonly from: string,
    readonly to: string,
  ) {
    super(`${machine}: ${from} → ${to} is not an allowed transition`);
    this.name = 'InvalidTransitionError';
  }
}

/** Refuses any edge not listed for a commanded machine; derived statuses are never written by commands. */
export function assertTransition(name: string, machine: StateMachine, from: string, to: string): void {
  if (machine.kind !== 'commanded') throw new InvalidTransitionError(name, from, to);
  const ok = (machine.transitions ?? []).some(([f, t]) => f === from && t === to);
  if (!ok) throw new InvalidTransitionError(name, from, to);
}
