import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { FindUnauthorizedRoutes } from '../../../shared/http';
import * as patients from '..';
import manifestJson from '../module.manifest.json';
import { PATIENT_EVENTS } from '../events/patient-events';
import { As, Register } from './helpers/api-helpers';
import { CreateTestKit, ROLE_PERMISSIONS, type TestKit } from './helpers/test-kit';

const ID = '6f1c2f4e-5a0e-4b1d-9a41-2f5f7c3a9b10';
type Method = 'get' | 'post' | 'patch';

/** Every PAT route with the permission the API specification requires. */
const ROUTES: Array<{ method: Method; path: string; permission: string }> = [
  { method: 'get', path: '/patients', permission: 'patients.read' },
  { method: 'post', path: '/patients/duplicate-check', permission: 'patients.create' },
  { method: 'post', path: '/patients', permission: 'patients.create' },
  { method: 'get', path: `/patients/${ID}`, permission: 'patients.read' },
  { method: 'patch', path: `/patients/${ID}`, permission: 'patients.update' },
  { method: 'post', path: `/patients/${ID}/deactivate`, permission: 'patients.deactivate' },
  { method: 'post', path: `/patients/${ID}/reactivate`, permission: 'patients.deactivate' },
  { method: 'get', path: `/patients/${ID}/history`, permission: 'patients.read_full' },
  { method: 'get', path: `/patients/${ID}/allergies`, permission: 'allergies.read' },
  { method: 'post', path: `/patients/${ID}/allergies`, permission: 'allergies.manage' },
  { method: 'patch', path: `/patients/${ID}/allergies/${ID}`, permission: 'allergies.manage' },
  { method: 'get', path: `/patients/${ID}/conditions`, permission: 'allergies.read' },
  { method: 'post', path: `/patients/${ID}/conditions`, permission: 'allergies.manage' },
  { method: 'patch', path: `/patients/${ID}/conditions/${ID}`, permission: 'allergies.manage' },
  { method: 'get', path: `/patients/${ID}/consents`, permission: 'consents.manage' },
  { method: 'post', path: `/patients/${ID}/consents`, permission: 'consents.manage' },
  { method: 'post', path: `/patients/${ID}/consents/${ID}/revoke`, permission: 'consents.manage' },
  { method: 'get', path: '/patients/privacy-notice', permission: 'consents.manage' },
];

let kit: TestKit;
beforeEach(() => {
  kit = CreateTestKit();
});

describe('RBAC (G-13)', () => {
  it('FindUnauthorizedRoutes is clean: every route declares Authorize()', () => {
    expect(FindUnauthorizedRoutes(kit.module.router)).toEqual([]);
  });

  it('the route table above covers every registered route', () => {
    const stack = (
      kit.module.router as unknown as { stack: Array<{ route?: { path: string; methods: object } }> }
    ).stack;
    const registered = stack
      .filter((layer) => layer.route)
      .flatMap((layer) =>
        Object.keys(layer.route?.methods ?? {}).map(
          (method) => `${method} ${layer.route?.path.replace(':id', ID).replace(':subId', ID)}`,
        ),
      );
    const covered = ROUTES.map((route) => `${route.method} ${route.path}`);
    expect(registered.sort()).toEqual(covered.sort());
  });

  it('every route answers 401 without a session', async () => {
    for (const route of ROUTES) {
      const response = await request(kit.app)[route.method](`/api/v1${route.path}`).send({});
      expect(response.status, `${route.method} ${route.path}`).toBe(401);
    }
  });

  it.each(Object.keys(ROLE_PERMISSIONS))(
    'role %s: 403 (and audited) exactly when the permission is missing',
    async (role) => {
      for (const route of ROUTES) {
        kit.audits.length = 0;
        const response = await As(kit, role)[route.method](route.path).send({});
        const allowed = ROLE_PERMISSIONS[role]?.includes(route.permission) === true;
        if (allowed) {
          expect(response.status, `${role} ${route.method} ${route.path}`).not.toBe(403);
        } else {
          expect(response.status, `${role} ${route.method} ${route.path}`).toBe(403);
          expect(kit.audits.some((entry) => entry.event.action === 'rbac.denied')).toBe(true);
        }
      }
    },
  );

  it('TC-PAT-012/023: pharmacist cannot edit; only admin may deactivate; billing cannot read clinical data (TC-PAT-027) (TC-PAT-035)', async () => {
    const { id } = await Register(kit);
    expect((await As(kit, 'pharmacist').patch(`/patients/${id}`).send({ city: 'X' })).status).toBe(403);
    expect(
      (await As(kit, 'receptionist').post(`/patients/${id}/deactivate`).send({ reason: 'not allowed' }))
        .status,
    ).toBe(403);
    expect((await As(kit, 'billing_clerk').get(`/patients/${id}/allergies`)).status).toBe(403);
    expect((await As(kit, 'billing_clerk').get(`/patients/${id}/history`)).status).toBe(403);
    expect((await As(kit, 'admin').get(`/patients/${id}/allergies`)).status).toBe(403);
  });
});

describe('module manifest and contract', () => {
  it('exports the manifest and CreateModule; manifest matches the design', () => {
    expect(patients.manifest.code).toBe('PAT');
    expect(patients.manifest.apiPrefixes).toEqual(['/patients']);
    expect(patients.manifest.eventsEmitted).toEqual([...PATIENT_EVENTS]);
    expect(manifestJson.permissions).toEqual([
      'patients.read',
      'patients.read_full',
      'patients.create',
      'patients.update',
      'patients.deactivate',
      'allergies.read',
      'allergies.manage',
      'consents.manage',
    ]);
    const known = new Set(Object.values(ROLE_PERMISSIONS).flat());
    for (const permission of manifestJson.permissions) expect(known.has(permission)).toBe(true);
    for (const route of ROUTES) expect(manifestJson.permissions).toContain(route.permission);
  });

  it('public interface exports exactly the documented functions', () => {
    expect(Object.keys(patients).sort()).toEqual(
      [
        'CreateModule',
        'GetAllergies',
        'GetPatientDisplayName',
        'GetPatientSummary',
        'IsPatientActive',
        'PatientExists',
        'RegisterFutureAppointmentCheck',
        'manifest',
      ].sort(),
    );
  });

  it('returns a module with code PAT, a router and no provided ports', () => {
    expect(kit.module.code).toBe('PAT');
    expect(kit.module.router).toBeDefined();
    expect(kit.module.provides).toBeUndefined();
    expect(kit.module.subscriptions).toBeUndefined();
  });

  it('PatientExists / IsPatientActive reflect the stored record', async () => {
    const { id } = await Register(kit);
    expect(patients.PatientExists(id)).toBe(true);
    expect(patients.IsPatientActive(id)).toBe(true);
    await As(kit, 'admin').post(`/patients/${id}/deactivate`).send({ reason: 'moved away' });
    expect(patients.PatientExists(id)).toBe(true);
    expect(patients.IsPatientActive(id)).toBe(false);
    expect(patients.PatientExists(ID)).toBe(false);
    expect(patients.IsPatientActive(ID)).toBe(false);
  });

  it('GetPatientSummary returns a masked DTO per viewer permissions, null for unknown, and audits the read', async () => {
    const { id } = await Register(kit);
    const doctor = kit.Session('doctor');
    const billing = kit.Session('billing_clerk');
    const full = patients.GetPatientSummary(id, { userId: doctor.userId, permissions: doctor.permissions });
    const masked = patients.GetPatientSummary(id, {
      userId: billing.userId,
      permissions: billing.permissions,
    });
    expect(full).toMatchObject({ view: 'full', birthDate: '1990-05-17' });
    expect(masked).toMatchObject({ view: 'masked', phone: '***-***-0142' });
    expect(masked).not.toHaveProperty('birthDate');
    expect(
      patients.GetPatientSummary(ID, { userId: doctor.userId, permissions: doctor.permissions }),
    ).toBeNull();
    const reads = kit.audits.filter((entry) => entry.event.action === 'patient.read');
    expect(reads.at(-1)?.event.summary).toBe('view=masked;via=interface');
  });

  it('GetPatientDisplayName returns "Last, First" or null', async () => {
    const { id } = await Register(kit);
    const viewer = { userId: 'user-billing_clerk', permissions: ['patients.read'] };
    expect(patients.GetPatientDisplayName(id, viewer)).toBe('Anderson, Amelia');
    expect(patients.GetPatientDisplayName(ID, viewer)).toBeNull();
  });

  it('GetAllergies returns active entries only, without the NKA marker, and null for unknown patients', async () => {
    const { id } = await Register(kit);
    expect(patients.GetAllergies(id)).toEqual({ allergyStatus: 'unknown', allergies: [] });
    await As(kit, 'nurse').post(`/patients/${id}/allergies`).send({ noKnownAllergies: true });
    expect(patients.GetAllergies(id)).toEqual({ allergyStatus: 'none_known', allergies: [] });
    const created = await As(kit, 'nurse')
      .post(`/patients/${id}/allergies`)
      .send({ allergen: 'Sample A', severity: 'mild' });
    await As(kit, 'nurse').post(`/patients/${id}/allergies`).send({ allergen: 'Sample B' });
    await As(kit, 'nurse')
      .patch(`/patients/${id}/allergies/${created.body.data.id}`)
      .send({ status: 'resolved' });
    const result = patients.GetAllergies(id, { userId: 'user-pharmacist', permissions: ['allergies.read'] });
    expect(result?.allergyStatus).toBe('recorded');
    expect(result?.allergies.map((item) => item.allergen)).toEqual(['Sample B']);
    expect(patients.GetAllergies(ID)).toBeNull();
    expect(kit.audits.filter((entry) => entry.event.action === 'allergy.read').length).toBeGreaterThan(0);
  });

  it('Shutdown detaches the instance so later interface calls fail clearly', () => {
    kit.module.Shutdown?.();
    expect(() => patients.PatientExists(ID)).toThrow(/not initialized/);
  });
});
