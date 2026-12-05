import { createClient } from '@supabase/supabase-js';

const accessName = '__Host-gridacre-access';
const refreshName = '__Host-gridacre-refresh';
const editorSessionSeconds = 8 * 3600;
export const cookieSecurity = '; Path=/; HttpOnly; Secure; SameSite=Lax';

export function readCookie(request, name) {
  return request.headers.get('cookie')?.split(';').map(part => part.trim())
    .find(part => part.startsWith(name + '='))?.slice(name.length + 1);
}

function supabaseFetch(input, init) {
  const timeout = AbortSignal.timeout(8000);
  const callerSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
  const signal = callerSignal ? AbortSignal.any([callerSignal, timeout]) : timeout;
  return fetch(input, { ...init, signal });
}

export function createSessionClient(url, key, access) {
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: supabaseFetch, headers: access ? { Authorization: 'Bearer ' + access } : undefined }
  });
}

export function sessionCookies(session) {
  return [
    accessName + '=' + session.access_token + '; Max-Age=' + session.expires_in + cookieSecurity,
    refreshName + '=' + session.refresh_token + '; Max-Age=' + editorSessionSeconds + cookieSecurity
  ];
}

export function expiredCookies() {
  return [accessName, refreshName].map(name => name + '=; Max-Age=0' + cookieSecurity);
}

export function ownerUser(user, ownerEmail) {
  return Boolean(user?.email_confirmed_at && user.email?.toLowerCase() === ownerEmail);
}

export async function currentEditor(request, auth, ownerEmail) {
  const access = readCookie(request, accessName);
  if (access) {
    const { data } = await auth.getUser(access);
    if (ownerUser(data.user, ownerEmail)) return { authorized: true, access, cookies: [] };
    if (data.user) return { authorized: false, cookies: [] };
  }
  const refresh = readCookie(request, refreshName);
  if (!refresh) return { authorized: false, cookies: [] };
  const { data } = await auth.refreshSession({ refresh_token: refresh });
  if (!data.session || !ownerUser(data.user, ownerEmail)) return { authorized: false, cookies: [] };
  return { authorized: true, access: data.session.access_token, cookies: sessionCookies(data.session) };
}
