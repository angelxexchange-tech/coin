// Turning a failed request into something a user can act on.
//
// A failed call does not always carry a JSON body: a platform timeout or a proxy error
// returns an HTML page, res.json() throws, and the page can only report a blank
// "Something went wrong". These helpers read the body defensively and keep the status,
// so the message says what actually happened.

export const REQUEST_TIMEOUT_MS = 30000;

export async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

// The request never reached the server, or the answer never came back
export function networkMessage(err) {
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return 'The server took too long to respond. Please try again.';
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'You appear to be offline. Check your connection and try again.';
  }
  return 'Could not reach the server. Please try again.';
}

// The server answered, but not with success.
// Routes are not consistent about the field: the bank-card and select-bank routes put the
// reason in `message`, everything else in `error`. Both are read so neither is lost.
export function serverMessage(res, data, fallback) {
  if (data?.error) return data.error;
  if (data?.message) return data.message;
  if (res.status === 502 || res.status === 503 || res.status === 504) {
    return 'The server is busy right now. Please try again in a moment.';
  }
  return `${fallback} (error ${res.status})`;
}

// One request with a JSON body, a timeout and a safe parse.
// Always resolves: { ok, status, data, error }. `error` is set unless ok.
// `status` is 0 when the server never answered, which the caller may want to treat as
// "this may still have gone through" rather than as a plain failure.
export async function requestJson(url, { method = 'POST', body, token, fallback = 'Request failed', timeout = REQUEST_TIMEOUT_MS } = {}) {
  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeout),
    });
    const data = await readJson(res);
    return res.ok
      ? { ok: true, status: res.status, data }
      : { ok: false, status: res.status, data, error: serverMessage(res, data, fallback) };
  } catch (err) {
    console.error(`${method} ${url} failed:`, err);
    return { ok: false, status: 0, data: {}, error: networkMessage(err) };
  }
}

export const postJson = (url, body, options = {}) => requestJson(url, { ...options, method: 'POST', body });

export const deleteJson = (url, body, options = {}) => requestJson(url, { ...options, method: 'DELETE', body });

// A GET that returns data or a message, for lists a page cannot render without
export const getJson = (url, options = {}) => requestJson(url, { ...options, method: 'GET' });
