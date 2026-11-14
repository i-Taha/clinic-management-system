import request from 'supertest';
import type { Harness } from './test-harness';

export interface ApiResponse {
  status: number;
  body: { success: boolean; data: unknown; error: { code: string; message: string; fieldErrors?: Record<string, string[]> } | null };
}

/** One API call as the given role (no role = no session). */
export async function Call(
  harness: Harness,
  method: 'get' | 'post' | 'patch' | 'delete',
  path: string,
  role?: string,
  body?: object,
): Promise<ApiResponse> {
  const test = request(harness.app)[method](`/api/v1${path}`);
  if (role) test.set('x-test-role', role);
  const response = await (body ? test.send(body) : test);
  return { status: response.status, body: response.body as ApiResponse['body'] };
}

/** Starts a walk-in visit for patient-1 with the first doctor and returns its id. */
export async function StartWalkIn(harness: Harness, role = 'doctor'): Promise<string> {
  const response = await Call(harness, 'post', '/visits', role, { patientId: 'patient-1', doctorId: 'staff-doctor' });
  if (response.status !== 201) throw new Error(`start failed: ${response.status}`);
  return DataOf<{ id: string }>(response).id;
}

/** The `data` of a response typed by the caller. */
export function DataOf<T>(response: ApiResponse): T {
  return response.body.data as T;
}
