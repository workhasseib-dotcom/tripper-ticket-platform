import { describe, expect, it } from 'vitest';
import { InvalidTransitionError, assertTransition, type StateMachine } from '../src/index.js';

const job: StateMachine = {
  kind: 'commanded',
  values: ['PENDING', 'ASSIGNED', 'DONE'],
  final: ['DONE'],
  transitions: [
    ['PENDING', 'ASSIGNED'],
    ['ASSIGNED', 'DONE'],
  ],
};

describe('assertTransition', () => {
  it('allows listed edges only', () => {
    expect(() => assertTransition('job', job, 'PENDING', 'ASSIGNED')).not.toThrow();
    expect(() => assertTransition('job', job, 'PENDING', 'DONE')).toThrow(InvalidTransitionError);
    expect(() => assertTransition('job', job, 'DONE', 'PENDING')).toThrow(InvalidTransitionError);
  });

  it('never lets a command write a derived status', () => {
    const derived: StateMachine = { kind: 'derived', values: ['A', 'B'] };
    expect(() => assertTransition('payment_status', derived, 'A', 'B')).toThrow(InvalidTransitionError);
  });
});
