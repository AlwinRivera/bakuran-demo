// The only file that talks to the backend.
// Set BASE_URL to go live; leave it empty to run on sample data (mock.js).
import * as mock from './mock.js';
export const BASE_URL = '';
export const isDemo = !BASE_URL;

async function request(method, path, body, role) {
  if (isDemo) return mock.handle(method, path, body, role);
  const res = await fetch(BASE_URL + path, {
    method, credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error?.message || 'Something went wrong. Please try again.');
  return data;
}
export const load = role => request('GET', '/bootstrap', null, role);
export const post = (path, body = {}, role) => request('POST', path, body, role);
export const patch = (path, body, role) => request('PATCH', path, body, role);
export const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
