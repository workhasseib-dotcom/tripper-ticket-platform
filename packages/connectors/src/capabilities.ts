/**
 * Partner technical capability (P14-J J.1/J.2). A capability says what a partner's API CAN do; it never says what
 * Travel Hub MAY do commercially — that is the partner policy (`policy.ts`). Every adapter advertises every
 * capability as SUPPORTED, UNSUPPORTED or UNKNOWN; the gateway never emulates an operation the partner does not
 * support, and UNKNOWN is treated as not available.
 */

export const CAPABILITIES = [
  'BOOKING_PUSH',
  'BOOKING_PULL',
  'ORDER_LIST',
  'WEBHOOKS',
  'POLLING',
  'CREATE_BOOKING',
  'GET_BOOKING',
  'AMEND',
  'CANCEL',
  'CONFIRM',
  'DECLINE',
  'PRICE_READ',
  'PRICE_PUSH',
  'AVAILABILITY_READ',
  'AVAILABILITY_PUSH',
  'MEETING_INSTRUCTIONS',
  'DRIVER_UPDATE',
  'VEHICLE_UPDATE',
  'HISTORICAL_EXPORT',
  'RECONCILIATION_EXPORT',
] as const;

export type Capability = (typeof CAPABILITIES)[number];
export type CapabilitySupport = 'SUPPORTED' | 'UNSUPPORTED' | 'UNKNOWN';
export type CapabilityMap = Readonly<Record<Capability, CapabilitySupport>>;

/** Builds a complete map; anything not declared is UNKNOWN (never assumed SUPPORTED). */
export function capabilityMap(declared: Partial<Record<Capability, CapabilitySupport>>): CapabilityMap {
  return Object.freeze(
    Object.fromEntries(CAPABILITIES.map((c) => [c, declared[c] ?? 'UNKNOWN'])) as Record<
      Capability,
      CapabilitySupport
    >,
  );
}

export const supported = (map: CapabilityMap, ...caps: readonly Capability[]): boolean =>
  caps.every((c) => map[c] === 'SUPPORTED');
