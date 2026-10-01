import type { StateMachine } from '@travel-os/domain-kernel';
import { stateMachines, type MachineName } from './generated/state-machines.js';

export * from './generated/state-machines.js';
export * from './generated/actions.js';
export * from './generated/permissions.js';
export * from './generated/events.js';
export * from './generated/queries.js';

export const CONTRACTS_VERSION = 1;

/** A state machine from contracts, typed for domain-kernel's assertTransition. */
export function machine(name: MachineName): StateMachine {
  return stateMachines[name] as unknown as StateMachine;
}
