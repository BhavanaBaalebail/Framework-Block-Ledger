/**
 * useDashboard Hook
 * Manages dashboard metrics and health data
 */

import { useState, useMemo } from "react";
import { dashboardMetrics, healthRows, severityData } from "../data/dashboardData";

export function useDashboard() {
  const [metrics] = useState(dashboardMetrics);
  const [health] = useState(healthRows);
  const [severity] = useState(severityData);

  const stats = useMemo(() => {
    const healthyCount = health.filter((row) => row.dot === "#00e676").length;
    const warningCount = health.filter((row) => row.dot === "#ff8c00").length;
    const criticalCount = health.filter((row) => row.dot === "#ff4444").length;

    return {
      totalComponents: health.length,
      healthyCount,
      warningCount,
      criticalCount,
    };
  }, [health]);

  return {
    metrics,
    health,
    severity,
    stats,
  };
}
