
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { provider, isDemo, dataMode } from '../api';
import { loadSettings } from '../hooks/useSettings.js';
import { toInputDate } from '../utils/timeCalculator.js';
import { levelFromScore } from '../utils/routeRanking.js';
import { DEMO_HISTORY } from '../data/mockRoutes.js';

const RouteContext = createContext(null);
export const useRoutes = () => useContext(RouteContext);

const KEY = `weatherroute.history.${dataMode}`;

const readHistory = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
};

export function defaultRequest() {
  const t = new Date(Date.now() + 86400000);

  return {
    origin: 'Chicago, IL',
    destination: 'Denver, CO',
    departure: `${toInputDate(t)}T08:00`,
    ...loadSettings(),
  };
}

export function RouteProvider({ children }) {
  const [plan, setPlan] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(readHistory);

  const latest = useRef(0);

  const runPlan = useCallback(async (request, { record = true } = {}) => {
    const run = ++latest.current;

    setLoading(true);
    setError(null);

    try {
      let routes;
      let checkpoints;
      let recommendation;

      if (isDemo) {
        routes = await provider.planRoutes(request);

        if (!routes.length) {
          throw new Error('No routes were found for this trip.');
        }

        const [lists, result] = await Promise.all([
          Promise.all(
            routes.map((r) =>
              provider.getCheckpoints(r.id, request.intervalMi)
            )
          ),
          provider.recommend(routes),
        ]);

        checkpoints = Object.fromEntries(
          routes.map((r, i) => [r.id, lists[i]])
        );

        recommendation = result;
      } else {
        const result = await provider.planRoutes(request);

        routes = result.routes;
        checkpoints = result.checkpoints;
        recommendation = result.recommendation;

        if (!routes.length) {
          throw new Error('No routes were found for this trip.');
        }
      }

      if (run !== latest.current) return;

      setPlan({
        request,
        routes,
        checkpoints,
        recommendation,
      });

      setSelectedId(
        recommendation?.routeId ?? routes[0].id
      );

      if (record) {
        const best =
          routes.find((r) => r.id === recommendation?.routeId) ??
          routes[0];

        const item = {
          id: `p${Date.now()}`,
          origin: request.origin,
          destination: request.destination,
          distanceMi: best.distanceMi,
          durationMin: best.durationMin,
          miles: best.miles,
          risk: levelFromScore(best.averageScore),
          date: new Date().toISOString(),
        };

        setSaved((prev) => {
          const next = [item, ...prev].slice(0, 30);

          try {
            localStorage.setItem(KEY, JSON.stringify(next));
          } catch {
            // Storage unavailable
          }

          return next;
        });
      }
    } catch (e) {
      if (run === latest.current) {
        setError(e.message);
      }
    } finally {
      if (run === latest.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isDemo) {
      runPlan(defaultRequest(), { record: false });
    }
  }, [runPlan]);

  const clearPlan = useCallback(() => {
    latest.current++;
    setPlan(null);
    setSelectedId(null);
    setError(null);
    setLoading(false);
  }, []);

  const history = isDemo ? [...saved, ...DEMO_HISTORY] : saved;

  return (
    <RouteContext.Provider
      value={{
        plan,
        selectedId,
        setSelectedId,
        loading,
        error,
        runPlan,
        clearPlan,
        history,
      }}
    >
      {children}
    </RouteContext.Provider>
  );
}
