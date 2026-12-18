import { useCallback, useEffect, useState } from 'react';

/** Runs an async loader whenever deps change; ignores stale responses. */
export function useAsync(loader, deps, enabled = true) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) { setState({ data: null, loading: false, error: null }); return; }
    let active = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    loader()
      .then((data) => active && setState({ data, loading: false, error: null }))
      .catch((e) => active && setState({ data: null, loading: false, error: e.message }));
    return () => { active = false; };
  }, [...deps, enabled, attempt]); // eslint-disable-line
  return { ...state, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}
