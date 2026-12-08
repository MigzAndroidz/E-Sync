import { describe, expect, it } from 'vitest';
import {
  STUDENT_NUMBER_PATTERN,
  checkCanCancel,
  checkCanRegister,
  isNonEmptyString,
  registrationId
} from '../../src/registration-rules';

const event = { title: 'Web Design', capacity: 2, registeredCount: 1 };

describe('registration rules', () => {
  it('allows registration while seats remain', () => {
    expect(checkCanRegister(event, undefined)).toBeNull();
    expect(checkCanRegister({ title: 'New', capacity: 1 }, undefined)).toBeNull();
  });

  it('enforces capacity', () => {
    expect(checkCanRegister({ ...event, registeredCount: 2 }, undefined)?.code).toBe('resource-exhausted');
    expect(checkCanRegister({ ...event, registeredCount: 5 }, undefined)?.code).toBe('resource-exhausted');
    expect(checkCanRegister({ ...event, capacity: 0, registeredCount: 0 }, undefined)?.code).toBe('resource-exhausted');
  });

  it('rejects duplicates and missing events', () => {
    expect(checkCanRegister(event, { uid: 'u', eventId: 'e', status: 'Registered' })?.code).toBe('already-exists');
    expect(checkCanRegister(undefined, undefined)?.code).toBe('not-found');
  });

  it('locks cancellation after check-in', () => {
    expect(checkCanCancel(undefined)?.code).toBe('not-found');
    expect(checkCanCancel({ uid: 'u', eventId: 'e', status: 'Registered' })).toBeNull();
    expect(checkCanCancel({ uid: 'u', eventId: 'e', status: 'Checked-in' })?.code).toBe('failed-precondition');
  });

  it('uses deterministic registration ids (one per student per event)', () => {
    expect(registrationId('evt1', 'uid1')).toBe('evt1_uid1');
  });

  it('validates inputs', () => {
    expect(STUDENT_NUMBER_PATTERN.test('20-1234')).toBe(true);
    expect(STUDENT_NUMBER_PATTERN.test('2020-1234')).toBe(false);
    expect(isNonEmptyString('  ')).toBe(false);
    expect(isNonEmptyString('x'.repeat(201))).toBe(false);
    expect(isNonEmptyString('ok')).toBe(true);
  });
});
