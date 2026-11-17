/**
 * Component-wise Device Aging for Predictive Health.
 * Each of CPU / GPU / RAM / Disk / NIC has its own aging profile.
 * Uses real FBL exposure only — never fabricates values.
 */

import { StatusBadge } from "../ui/HardwareModule";
import { agingStatusTone } from "../../services/deviceAgingApi";

const COMPONENT_ORDER = [
  { key: "cpu", label: "CPU" },
  { key: "gpu", label: "GPU" },
  { key: "ram", label: "RAM" },
  { key: "disk", label: "Disk" },
  { key: "nic", label: "NIC" },
];

function Metric({ label, value }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-[#64748b]">{label}</div>
      <div className="mt-0.5 font-mono-metrics text-xs text-[#e2e8f0]">{value}</div>
    </div>
  );
}

function formatAgingHours(value) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  return `${Number(value).toFixed(2)} h`;
}

function Shell({ children }) {
  return (
    <div
      className="rounded-md border px-3 py-2"
      style={{
        borderColor: "rgba(34, 211, 238, 0.14)",
        background: "rgba(8, 12, 18, 0.85)",
      }}
    >
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#38bdf8]">
        Aging Profile
      </div>
      {children}
    </div>
  );
}

function ComponentAgingCard({ name, view }) {
  if (!view) {
    return (
      <div
        className="rounded-lg border px-3 py-2"
        style={{
          borderColor: "rgba(34, 211, 238, 0.1)",
          background: "rgba(8, 12, 18, 0.55)",
        }}
      >
        <div className="text-xs font-medium text-[#cbd5e1]">{name}</div>
        <p className="mt-1 text-[11px] text-[#64748b]">No telemetry for this component</p>
      </div>
    );
  }

  const insufficient = !view.sufficient_history;
  const thermalHours =
    view.thermal_available && view.thermal_hours != null
      ? formatAgingHours(view.thermal_hours)
      : "N/A";
  const workloadHours = view.workload_available
    ? formatAgingHours(view.workload_hours)
    : "N/A";

  return (
    <div
      className="rounded-lg border px-3 py-2"
      style={{
        borderColor: "rgba(34, 211, 238, 0.12)",
        background: "rgba(8, 12, 18, 0.6)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-medium text-[#f1f5f9]">{name}</div>
        {view.status ? (
          <StatusBadge
            status={agingStatusTone(view.status)}
            label={view.status}
            showDot={false}
          />
        ) : (
          <StatusBadge status="info" label="Insufficient data" showDot={false} />
        )}
      </div>

      <p className="mt-0.5 text-[10px] text-[#64748b]">
        Observation: {view.observation_period || "—"}
        {view.operating_source === "smart_power_on" ? " · SMART power-on" : ""}
      </p>

      {insufficient ? (
        <p className="mt-2 text-[11px] text-[#94a3b8]">
          Insufficient telemetry history for {name} aging score.
        </p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Metric label="Operating Hours" value={formatAgingHours(view.operating_hours)} />
            <Metric label="Workload Hours" value={workloadHours} />
            <Metric label="Thermal Stress Hours" value={thermalHours} />
          </div>
          <div className="mt-2 text-xs text-[#e2e8f0]">
            Aging Score:{" "}
            <span className="font-mono-metrics">
              {view.aging_score != null ? `${view.aging_score}/100` : "—"}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export function DeviceAgingSection({
  aging,
  loading = false,
  error = null,
}) {
  if (loading && !aging) {
    return (
      <Shell>
        <p className="mt-2 text-xs text-[#64748b]">Loading component aging…</p>
      </Shell>
    );
  }

  if (error && !aging) {
    return (
      <Shell>
        <p className="mt-2 text-xs text-[#f87171]">{error}</p>
      </Shell>
    );
  }

  if (!aging) {
    return (
      <Shell>
        <p className="mt-2 text-xs text-[#64748b]">
          Waiting for telemetry… component aging appears once FBL history is available.
        </p>
      </Shell>
    );
  }

  if (aging.enabled === false) {
    return (
      <Shell>
        <p className="mt-2 text-xs text-[#64748b]">
          {aging.message || "Device Aging is disabled."}
        </p>
      </Shell>
    );
  }

  const device = aging.device || {};
  const components = aging.components || {};

  return (
    <div
      className="rounded-md border px-3 py-2"
      style={{
        borderColor: "rgba(34, 211, 238, 0.14)",
        background: "rgba(8, 12, 18, 0.85)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#38bdf8]">
          Aging Profile
        </div>
        {device.status ? (
          <StatusBadge
            status={agingStatusTone(device.status)}
            label={`Device ${device.status}`}
            showDot={false}
          />
        ) : (
          <StatusBadge status="info" label="Insufficient data" showDot={false} />
        )}
      </div>

      <p className="mt-1 text-[10px] text-[#64748b]">
        Per-component aging from real telemetry · Observation{" "}
        {device.observation_period || "—"}
        {aging.source === "telemetry_history" ? " · from SQLite history" : ""}
      </p>

      {aging.api_note ? (
        <p className="mt-1 text-[10px] text-[#94a3b8]">{aging.api_note}</p>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {COMPONENT_ORDER.map(({ key, label }) => (
          <ComponentAgingCard key={key} name={label} view={components[key]} />
        ))}
      </div>

      {device.sufficient_history ? (
        <div
          className="mt-3 rounded-lg border px-3 py-2"
          style={{
            borderColor: "rgba(34, 211, 238, 0.1)",
            background: "rgba(8, 12, 18, 0.45)",
          }}
        >
          <div className="text-[10px] uppercase tracking-wide text-[#64748b]">
            Device summary
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#cbd5e1]">
            <span>Op {formatAgingHours(device.operating_hours)}</span>
            <span>
              WL{" "}
              {device.workload_available ? formatAgingHours(device.workload_hours) : "N/A"}
            </span>
            <span>
              Th{" "}
              {device.thermal_available ? formatAgingHours(device.thermal_hours) : "N/A"}
            </span>
            <span className="font-mono-metrics text-[#f1f5f9]">
              Score{" "}
              {device.aging_score != null ? `${device.aging_score}/100` : "—"}
            </span>
          </div>
        </div>
      ) : null}

      {aging.disclaimer ? (
        <p className="mt-2 text-[10px] leading-relaxed text-[#64748b]">{aging.disclaimer}</p>
      ) : null}
    </div>
  );
}
