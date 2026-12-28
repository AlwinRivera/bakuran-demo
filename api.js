// The only file that talks to the backend.
// Set BASE_URL to go live; leave it empty to run on sample data (mock.js).
import * as mock from './mock.js';
export const BASE_URL = '';
export const isDemo = !BASE_URL;

let village = '';
export const setVillage = id => { village = id; };
const inVillage = path => `/villages/${encodeURIComponent(village)}${path}`;

let expired = () => {};
export const onExpired = fn => { expired = fn; };
const problem = (message, status) => Object.assign(new Error(message), { status });

async function request(method, path, body, role) {
  if (isDemo) return mock.handle(method, path, body, role);
  let res;
  try {
    res = await fetch(BASE_URL + path, {
      method, credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(role && { 'X-Role': role }) },
      body: body && JSON.stringify(body),
    });
  } catch { throw problem('Cannot reach the server. Check your connection and try again.', 0); }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== '/me' && !path.startsWith('/auth/')) expired();
    throw problem(data?.error?.message || 'Something went wrong. Please try again.', res.status);
  }
  return data;
}
export const me = () => request('GET', '/me');
// Login paths are placeholders until the backend publishes its own.
export const login = (email, password) => request('POST', '/auth/login', { email, password });
export const forgotPassword = email => request('POST', '/auth/forgot-password', { email });
export const resetPassword = password => request('POST', '/auth/reset-password', { password });
export const logout = () => request('POST', '/auth/logout');
export const villages = role => request('GET', '/villages', null, role);
export const createVillage = (body, role) => request('POST', '/villages', body, role);
// Everything below acts on the chosen village.
export const load = role => request('GET', inVillage('/bootstrap'), null, role);
export const postTo = (id, path, body, role) => request('POST', `/villages/${encodeURIComponent(id)}${path}`, body, role);
export const post = (path, body = {}, role) => request('POST', inVillage(path), body, role);
export const patch = (path, body, role) => request('PATCH', inVillage(path), body, role);
export const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
