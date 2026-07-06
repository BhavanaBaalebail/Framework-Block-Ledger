/**
 * Linux Hardware Metrics Service
 * Fetches live inventory + metrics from the Linux telemetry server
 * (same backend consumed by LinuxDashboard/index.html on port 8000)
 */

const LINUX_SERVER =
  import.meta.env.VITE_LINUX_SERVER || "http://10.16.210.12:5000";

const REFRESH_MS = 5000;

const COLORS = {
  healthy: "#00e676",
  warning: "#FF9800",
  critical: "#B71C1C",
  unknown: "#95A7C7",
  white: "#ffffff",
};

export { LINUX_SERVER, REFRESH_MS };

export async function fetchInventory() {
  const res = await fetch(`${LINUX_SERVER}/inventory`);
  if (!res.ok) throw new Error(`Inventory HTTP ${res.status}`);
  return res.json();
}

export async function fetchMetrics() {
  const res = await fetch(`${LINUX_SERVER}/metrics`);
  if (!res.ok) throw new Error(`Metrics HTTP ${res.status}`);
  return res.json();
}

export async function fetchLinuxTelemetry() {
  const [inventory, metrics] = await Promise.all([
    fetchInventory(),
    fetchMetrics(),
  ]);
  return { inventory, metrics };
}

function formatUptime(seconds) {
  if (seconds == null) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
}

function healthRow(name, level, status) {
  const dot =
    level === "critical"
      ? COLORS.critical
      : level === "warning"
        ? COLORS.warning
        : level === "unknown"
          ? COLORS.unknown
          : COLORS.healthy;
  const statusColor =
    level === "healthy" || level === "unknown" ? COLORS.white : dot;
  return { name, dot, status, statusColor, level };
}

export function buildHealthRows(inventory, metrics) {
  const rows = [];
  const cpu = metrics?.cpu || {};
  const mem = metrics?.memory || {};
  const gpu = metrics?.gpu?.[0] || inventory?.gpu?.[0];
  const mounts = metrics?.disk?.mounts || [];
  const smart = metrics?.disk?.smart || {};
  const psus = metrics?.psu;
  const nics = metrics?.nic || [];
  const io = inventory?.io || {};
  const mgmt = inventory?.management || {};

  // CPU
  if (cpu.temperature_celsius >= 85 || cpu.usage_percent >= 90) {
    rows.push(
      healthRow(
        "CPU",
        "critical",
        cpu.temperature_celsius >= 85
          ? `Critical — ${cpu.temperature_celsius}°C`
          : `Critical — ${cpu.usage_percent}% usage`
      )
    );
  } else if (cpu.temperature_celsius >= 75 || cpu.usage_percent >= 70) {
    rows.push(
      healthRow(
        "CPU",
        "warning",
        cpu.temperature_celsius
          ? `Warning — ${cpu.temperature_celsius}°C, ${cpu.usage_percent}% usage`
          : `Warning — ${cpu.usage_percent}% usage`
      )
    );
  } else {
    rows.push(
      healthRow(
        "CPU",
        "healthy",
        cpu.temperature_celsius != null
          ? `Healthy — ${cpu.usage_percent}% usage, ${cpu.temperature_celsius}°C`
          : `Healthy — ${cpu.usage_percent ?? 0}% usage`
      )
    );
  }

  // GPU
if (!gpu) {
  rows.push(healthRow("GPU", "unknown", "No GPU detected"));
} else if (
  gpu.temperature_celsius >= 42 ||
  gpu.gpu_utilization_percent >= 95
) {
  rows.push(
    healthRow(
      "GPU",
      "critical",
      gpu.temperature_celsius >= 42
        ? `Critical — ${gpu.temperature_celsius}°C`
        : `Critical — ${gpu.gpu_utilization_percent}% utilization`
    )
  );
} else if (
  gpu.temperature_celsius >= 41 ||
  gpu.gpu_utilization_percent >= 80
) {
  rows.push(
    healthRow(
      "GPU",
      "warning",
      `Warning — ${gpu.temperature_celsius}°C, ${gpu.gpu_utilization_percent}% utilization`
    )
  );
} else {
  rows.push(
    healthRow(
      "GPU",
      "healthy",
      gpu.temperature_celsius != null
        ? `Healthy — ${gpu.gpu_utilization_percent}% utilization, ${gpu.temperature_celsius}°C`
        : `Healthy — ${gpu.gpu_utilization_percent ?? 0}% utilization`
    )
  );
}

// RAM
if (mem.usage_percent >= 90) {
  rows.push(
    healthRow(
      "RAM",
      "critical",
      `Critical — ${mem.usage_percent}% used`
    )
  );
} else if (mem.usage_percent >= 80) {
  rows.push(
    healthRow(
      "RAM",
      "warning",
      `Warning — ${mem.usage_percent}% used`
    )
  );
} else {
  rows.push(
    healthRow(
      "RAM",
      "healthy",
      `Healthy — ${mem.used_gb ?? "—"} / ${mem.total_gb ?? "—"} GB`
    )
  );
}

// DISK
const highMount = mounts.find((m) => m.usage_percent >= 90);
const warnMount = mounts.find((m) => m.usage_percent >= 80);

const smartIssues = Object.values(smart).filter(
  (s) => s.health && s.health !== "PASSED" && s.health !== "OK"
);

if (smartIssues.length > 0 || highMount) {
  rows.push(
    healthRow(
      "DISK",
      "critical",
      smartIssues.length > 0
        ? "Critical — SMART failure detected"
        : `Critical — ${highMount.mountpoint} ${highMount.usage_percent}% full`
    )
  );
} else if (warnMount) {
  rows.push(
    healthRow(
      "DISK",
      "warning",
      `Warning — ${warnMount.mountpoint} ${warnMount.usage_percent}% full`
    )
  );
} else {
  rows.push(
    healthRow(
      "DISK",
      "healthy",
      `${mounts.length} mount(s) monitored`
    )
  );
}

// PSU
if (!psus || psus.length === 0) {
  rows.push(
    healthRow("PSU", "unknown", "No PSU telemetry available")
  );
} else {
  const criticalPsu = psus.find((p) =>
    /failed|fault|absent/i.test(String(p.status))
  );

  const warningPsu = psus.find((p) =>
    /degraded|warning/i.test(String(p.status))
  );

  if (criticalPsu) {
    rows.push(
      healthRow(
        "PSU",
        "critical",
        `Critical — ${criticalPsu.status}`
      )
    );
  } else if (warningPsu) {
    rows.push(
      healthRow(
        "PSU",
        "warning",
        `Warning — ${warningPsu.status}`
      )
    );
  } else {
    rows.push(
      healthRow(
        "PSU",
        "healthy",
        `Healthy — ${psus.length} PSU(s)`
      )
    );
  }
}

  // NIC
  const downNics = nics.filter((n) => n.link_state !== "up");
  const errNics = nics.filter((n) => (n.rx_errors || 0) + (n.tx_errors || 0) > 0);
  if (downNics.length > 0) {
    rows.push(
      healthRow(
        "NIC",
        "critical",
        `Critical — ${downNics.map((n) => n.name).join(", ")} link down`
      )
    );
  } else if (errNics.length > 0) {
    rows.push(
      healthRow("NIC", "warning", `Warning — errors on ${errNics[0].name}`)
    );
  } else {
    rows.push(
      healthRow(
        "NIC",
        "healthy",
        nics.length > 0
          ? `Healthy — ${nics.length} interface(s) up`
          : "Healthy — no interfaces reported"
      )
    );
  }

  // IO Control
  const pciCount = io.pci?.length || 0;
  const usbCount = io.usb?.length || 0;
  rows.push(
    healthRow(
      "IO Control",
      pciCount > 0 ? "healthy" : "unknown",
      pciCount > 0
        ? `Healthy — ${pciCount} PCI, ${usbCount} USB device(s)`
        : "No PCI devices reported"
    )
  );

  // Management
  const hasMgmt =
    mgmt.bios_version ||
    mgmt.system_manufacturer ||
    mgmt.bmc_ip ||
    inventory?.system?.hostname;
  rows.push(
    healthRow(
      "Management",
      hasMgmt ? "healthy" : "unknown",
      hasMgmt
        ? `Healthy — ${inventory?.system?.hostname || "host online"}`
        : "Limited management data (needs dmidecode)"
    )
  );

  return rows;
}

export function buildDashboardMetrics(inventory, metrics, healthRows) {
  const hostname = inventory?.system?.hostname || "unknown host";
  const cpu = metrics?.cpu || {};
  const mem = metrics?.memory || {};
  const uptimeSeconds = metrics?.system?.uptime_seconds;

  const criticalCount = healthRows.filter((r) => r.level === "critical").length;
  const warningCount = healthRows.filter((r) => r.level === "warning").length;
  const healthyCount = healthRows.filter((r) => r.level === "healthy").length;
  const total = healthRows.length;

  return [
    {
      value: String(criticalCount + warningCount),
      valueColor: criticalCount + warningCount > 0 ? COLORS.critical : COLORS.healthy,
      label: "Active Alerts",
      subtitle:
        criticalCount + warningCount > 0
          ? `${criticalCount} Critical, ${warningCount} Warning`
          : "All components nominal",
      accent: criticalCount + warningCount > 0 ? COLORS.critical : COLORS.healthy,
    },
    {
      value: `${healthyCount} / ${total}`,
      valueColor: COLORS.healthy,
      label: "Components OK",
      subtitle: "Healthy Systems",
      accent: COLORS.healthy,
    },
    {
      value: cpu.usage_percent != null ? `${cpu.usage_percent}%` : "—",
      valueColor: "#4d9fff",
      label: "CPU Usage",
      subtitle: inventory?.cpu?.model || hostname,
      accent: "#4d9fff",
    },
    {
      value: mem.usage_percent != null ? `${mem.usage_percent}%` : "—",
      valueColor: "#bb86fc",
      label: "Memory Usage",
      subtitle:
        mem.used_gb != null
          ? `${mem.used_gb} / ${mem.total_gb} GB · Uptime ${formatUptime(uptimeSeconds)}`
          : `Uptime ${formatUptime(uptimeSeconds)}`,
      accent: "#bb86fc",
    },
  ];
}

export function buildSeverityData(healthRows) {
  const critical = healthRows.filter((r) => r.level === "critical").length;
  const warning = healthRows.filter((r) => r.level === "warning").length;
  const healthy = healthRows.filter((r) => r.level === "healthy").length;
  const unknown = healthRows.filter((r) => r.level === "unknown").length;

  return [
    { name: "Critical", value: critical, color: COLORS.critical },
    { name: "Warning", value: warning, color: COLORS.warning },
    { name: "Healthy", value: healthy, color: "#00c853" },
    { name: "Unknown", value: unknown, color: COLORS.unknown },
  ];
}

export function buildHealthStats(healthRows) {
  const healthyCount = healthRows.filter((r) => r.level === "healthy").length;
  const warningCount = healthRows.filter((r) => r.level === "warning").length;
  const criticalCount = healthRows.filter((r) => r.level === "critical").length;
  const unknownCount = healthRows.filter((r) => r.level === "unknown").length;
  const total = healthRows.length;

  const pct = (n) => (total > 0 ? (n / total) * 100 : 0);

  return {
    total,
    healthyCount,
    warningCount,
    criticalCount,
    unknownCount,
    healthyPct: pct(healthyCount),
    warningPct: pct(warningCount),
    criticalPct: pct(criticalCount + unknownCount),
  };
}
