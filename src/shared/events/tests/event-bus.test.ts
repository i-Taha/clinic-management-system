import { describe, expect, it, vi } from 'vitest';
import { CaptureLogs, ConfigureLogging } from '../../logger';
import { EventBus } from '..';

ConfigureLogging({ level: 'error', toConsole: false });
CaptureLogs([]);

describe('EventBus', () => {
  it('delivers typed payloads to all subscribers', () => {
    const bus = new EventBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.Subscribe('PatientRegistered', 'RPT', a);
    bus.Subscribe('PatientRegistered', 'APT', b);
    const result = bus.Publish('PatientRegistered', { patientId: 'p1' });
    expect(result).toEqual({ delivered: 2, failed: 0 });
    expect(a).toHaveBeenCalledWith({ patientId: 'p1' });
    expect(b).toHaveBeenCalledWith({ patientId: 'p1' });
  });

  it('isolates a failing subscriber: others still run and the publisher does not throw', () => {
    const bus = new EventBus();
    const good = vi.fn();
    bus.Subscribe('VisitCompleted', 'BAD', () => {
      throw new Error('boom');
    });
    bus.Subscribe('VisitCompleted', 'GOOD', good);
    const result = bus.Publish('VisitCompleted', { visitId: 'v1', patientId: 'p1', appointmentId: null });
    expect(result).toEqual({ delivered: 1, failed: 1 });
    expect(good).toHaveBeenCalledOnce();
    expect(bus.GetFailureCounts()['VisitCompleted:BAD']).toBe(1);
  });

  it('counts rejected async handlers without unhandled rejections', async () => {
    const bus = new EventBus();
    bus.Subscribe('NoteSigned', 'ASYNC', async () => {
      throw new Error('async boom');
    });
    bus.Publish('NoteSigned', { noteId: 'n1', visitId: 'v1' });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(bus.GetFailureCounts()['NoteSigned:ASYNC']).toBe(1);
  });

  it('supports unsubscribe', () => {
    const bus = new EventBus();
    const handler = vi.fn();
    const unsubscribe = bus.Subscribe('UserLoggedIn', 'X', handler);
    unsubscribe();
    bus.Publish('UserLoggedIn', { userId: 'u1' });
    expect(handler).not.toHaveBeenCalled();
  });
});
