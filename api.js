// The only file that talks to the backend. See API.md.
// Set BASE_URL to go live; leave it empty to run on sample data (mock.js).
import * as mock from './mock.js';
export const BASE_URL = '';
export const isDemo = !BASE_URL;

let village = '';
export const setVillage = id => { village = id; };
const inVillage = path => `/villages/${encodeURIComponent(village)}${path}`;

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
export const villages = role => request('GET', '/villages', null, role);
export const createVillage = (body, role) => request('POST', '/villages', body, role);
// Everything below acts on the chosen village.
export const load = role => request('GET', inVillage('/bootstrap'), null, role);
export const postTo = (id, path, body, role) => request('POST', `/villages/${encodeURIComponent(id)}${path}`, body, role);
export const post = (path, body = {}, role) => request('POST', inVillage(path), body, role);
export const patch = (path, body, role) => request('PATCH', inVillage(path), body, role);
export const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
