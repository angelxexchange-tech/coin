'use client';
import { useCallback, useEffect, useState } from 'react';
import { readJson, serverMessage, networkMessage, REQUEST_TIMEOUT_MS } from '@/lib/apiMessages';

// A request that is still in flight has to be abortable (the URL changed) and must not hang
// forever (the server never answered). Older browsers without AbortSignal.any keep the
// abort behaviour and lose only the timeout.
function cancelSignal(controller, timeout = REQUEST_TIMEOUT_MS) {
  return typeof AbortSignal.any === 'function'
    ? AbortSignal.any([controller.signal, AbortSignal.timeout(timeout)])
    : controller.signal;
}

// GET a JSON endpoint. Keeps the previous data while a new URL loads, so lists don't flash.
export function useFetch(url) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!url) return undefined;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true }));
    fetch(url, { signal: cancelSignal(controller), cache: 'no-store' })
      .then(async (res) => {
        const data = await readJson(res);
        // A timed-out or proxied error has no JSON body to explain itself, so say the status
        if (!res.ok) throw new Error(serverMessage(res, data, 'Failed to load'));
        setState({ data, loading: false, error: null });
      })
      .catch((err) => {
        // An abort is this effect being replaced, not a failure worth showing
        if (err.name === 'AbortError') return;
        setState((s) => ({ ...s, loading: false, error: err.name === 'TimeoutError' ? networkMessage(err) : err.message }));
      });
    return () => controller.abort();
  }, [url, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  return { ...state, reload };
}

// POST/DELETE with a JSON body. Resolves to the response body; throws Error(message) on failure.
export async function sendJson(url, { method = 'POST', body } = {}) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    // The action may still have been carried out, so never report it as a plain failure
    throw new Error(`${networkMessage(err)} Reload to see whether it went through.`);
  }
  const data = await readJson(res);
  if (!res.ok) throw new Error(serverMessage(res, data, 'The action did not go through'));
  return data;
}
