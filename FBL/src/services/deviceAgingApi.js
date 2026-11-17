/**
 * Device Aging API — prefers /api/aging; falls back to SQLite telemetry history.
 * Does not invent telemetry values.
 */

import { LINUX_SERVER } from "./linuxMetricsService";
import { fetchPredictiveTelemetryHistory } from "./predictiveMaintenanceApi";
import { buildAgingFromSamples } from "./deviceAgingFromHistory";

export async function loadDeviceAging() {
  try {
    const res = await fetch(`${LINUX_SERVER}/api/aging`, {
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.enabled !== false) {
        return { ...data, source: data.source || "api" };
      }
    }
  } catch {
    /* fall through to history */
  }

  try {
    const { samples } = await fetchPredictiveTelemetryHistory({ hours: 6 });
    const built = buildAgingFromSamples(samples || []);
    return {
      ...built,
      source: "telemetry_history",
      api_note:
        "/api/aging unavailable — showing aging computed from real SQLite telemetry history.",
    };
  } catch (err) {
    throw new Error(err?.message || "Failed to load Device Aging");
  }
}

export function agingStatusTone(status) {
  if (status === "CRITICAL" || status === "HIGH") return "critical";
  if (status === "ELEVATED" || status === "MODERATE") return "warning";
  if (status === "LOW") return "healthy";
  return "info";
}

export function formatHours(value) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const h = Number(value);
  if (h < 1 / 60) return `${Math.round(h * 3600)} s`;
  if (h < 1) return `${(h * 60).toFixed(1)} min`;
  return `${h.toFixed(2)} h`;
}

export function formatExposure(value) {
  if (value == null) return "N/A";
  return `${value}/100`;
}
