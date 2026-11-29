'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// List state that lives in the URL (?q=&status=&page=…), so filters survive a refresh,
// the back button works and a filtered view can be shared as a link.
//
//   defaults: the params this list understands and their default values (keep it a stable object)
//   toQuery:  maps params to the API query (defaults to all params except uiKeys)
//   uiKeys:   params that only affect the page (e.g. which drawer is open), not the data
export function useListQuery(endpoint, defaults, { toQuery, uiKeys = [] } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const params = useMemo(() => {
    const p = { ...defaults };
    for (const key of Object.keys(defaults)) {
      const value = searchParams.get(key);
      if (value !== null) p[key] = value;
    }
    return p;
  }, [searchParams, defaults]);

  const setParams = useCallback((patch, { resetPage = true } = {}) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value === '' || value == null || String(value) === String(defaults[key])) next.delete(key);
      else next.set(key, value);
    }
    // A new filter starts from the first page
    if (resetPage && !('page' in patch) && Object.keys(patch).some((k) => !uiKeys.includes(k))) next.delete('page');
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [searchParams, pathname, router, defaults, uiKeys]);

  const query = useMemo(() => {
    const source = toQuery ? toQuery(params) : Object.fromEntries(Object.entries(params).filter(([k]) => !uiKeys.includes(k)));
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(source)) if (value !== '' && value != null) qs.set(key, value);
    return qs.toString();
  }, [params, toQuery, uiKeys]);

  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true }));
    fetch(`${endpoint}?${query}`, { signal: controller.signal, cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load');
        setState({ data, loading: false, error: null });
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setState((s) => ({ ...s, loading: false, error: err.message }));
      });
    return () => controller.abort();
  }, [endpoint, query, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { params, setParams, ...state, reload, exportUrl: `${endpoint}?${query}${query ? '&' : ''}format=csv` };
}
