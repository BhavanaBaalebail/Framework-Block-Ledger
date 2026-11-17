/**
 * useDeviceAging — loads Device Aging summary (API or SQLite history fallback).
 */

import { useCallback, useEffect, useState } from "react";
import { loadDeviceAging } from "../services/deviceAgingApi";

export function useDeviceAging({ enabled = true, refreshMs = 15000 } = {}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const next = await loadDeviceAging();
      setData(next);
      setError(next?.error || null);
    } catch (err) {
      setError(err?.message || "Failed to load Device Aging");
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const id = setInterval(refresh, refreshMs);
    return () => clearInterval(id);
  }, [enabled, refresh, refreshMs]);

  return { loading, error, data, refresh };
}
