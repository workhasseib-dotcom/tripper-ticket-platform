import { assertTransition, InvalidTransitionError } from '@travel-os/domain-kernel';
import { describe, expect, it } from 'vitest';
import {
  actions,
  events,
  machine,
  permissions,
  queries,
  stateMachines,
  type MachineName,
} from '../src/index.js';

const SPECIAL_PERMISSIONS = new Set(['@target', '@requester', 'none', 'system']);

describe('generated contracts', () => {
  it('loads every contract set', () => {
    expect(Object.keys(actions).length).toBeGreaterThan(150);
    expect(Object.keys(events).length).toBeGreaterThan(150);
    expect(Object.keys(stateMachines).length).toBeGreaterThan(30);
    expect(Object.keys(queries).length).toBeGreaterThan(50);
  });

  it('every action names a known permission and emits only catalogued events', () => {
    for (const [name, a] of Object.entries(actions) as [
      string,
      { permission?: string; emits?: readonly string[] },
    ][]) {
      if (a.permission !== undefined && !SPECIAL_PERMISSIONS.has(a.permission)) {
        expect(permissions, name).toHaveProperty([a.permission]);
      }
      for (const e of a.emits ?? []) expect(events, `${name} emits ${e}`).toHaveProperty([e]);
    }
  });

  it('commanded machines only use their own values', () => {
    for (const name of Object.keys(stateMachines) as MachineName[]) {
      const m = machine(name);
      for (const [from, to] of m.transitions ?? []) {
        expect(m.values, name).toContain(from);
        expect(m.values, name).toContain(to);
      }
    }
  });

  it('feeds domain-kernel transition guards', () => {
    expect(() => assertTransition('tenant', machine('tenant'), 'PROVISIONING', 'ACTIVE')).not.toThrow();
    expect(() => assertTransition('tenant', machine('tenant'), 'CLOSED', 'ACTIVE')).toThrow(
      InvalidTransitionError,
    );
  });
});
