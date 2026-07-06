/**
 * useDashboard Hook
 * Loads live hardware telemetry from the Linux metrics server
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  dashboardMetrics,
  healthRows,
  severityData,
} from "../data/dashboardData";
import {
  fetchLinuxTelemetry,
  buildHealthRows,
  buildDashboardMetrics,
  buildSeverityData,
  buildHealthStats,
  REFRESH_MS,
} from "../services/linuxMetricsService";

export function useDashboard() {
  const [metrics, setMetrics] = useState(dashboardMetrics);
  const [health, setHealth] = useState(healthRows);
  const [severity, setSeverity] = useState(severityData);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [hostname, setHostname] = useState(null);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const { inventory, metrics: liveMetrics } = await fetchLinuxTelemetry();

      console.log("Inventory:", inventory);
      console.log("Metrics:", liveMetrics);

      const rows = buildHealthRows(inventory, liveMetrics);
      setHealth(rows);
      setMetrics(buildDashboardMetrics(inventory, liveMetrics, rows));
      setSeverity(buildSeverityData(rows));
      setHostname(inventory?.system?.hostname || null);
      setLastUpdated(new Date());
      setConnected(true);
      setError(null);
    } catch (err) {
      console.error("Linux telemetry fetch failed", err);
      setConnected(false);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const stats = useMemo(() => buildHealthStats(health), [health]);

  return {
    metrics,
    health,
    severity,
    stats,
    connected,
    loading,
    lastUpdated,
    hostname,
    error,
  };
}
